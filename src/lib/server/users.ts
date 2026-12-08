import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

/**
 * User accounts, kept simple: every user lives in ONE JSON file on the
 * server (data/users.json). No database and no outside service.
 *
 *   {
 *     "users":  { "rin": { username, passwordHash, createdAt, lastLoginAt, data: { ... } } },
 *     "logins": { "<random token>": { username, expiresAt } }
 *   }
 *
 * - The password itself is never saved, only a salted scrypt hash of it.
 * - Logging in creates a random token. The browser keeps it in a cookie, and
 *   the server looks it up in "logins" to know who is asking.
 * - "data" holds the user's saved progress (Test results, map edits, uploaded
 *   course maps, warm-ups), one entry per key, e.g. "attempts:integration-by-parts".
 *
 * The file is in .gitignore, so passwords never go to GitHub.
 * Server-side only.
 */

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export const LOGIN_COOKIE = "cc_login";
const LOGIN_DAYS = 30;
const HASH_LENGTH = 64;

/** 3 to 20 letters, numbers or underscores. */
export const USERNAME_RULE = /^[A-Za-z0-9_]{3,20}$/;
export const PASSWORD_MIN = 6;
const PASSWORD_MAX = 100;

/** Keys look like "attempts:integration-by-parts" or "course:my-course". */
const KEY_RULE = /^[\w.:-]{1,120}$/;
const MAX_ITEM_CHARS = 200_000;
const MAX_USER_CHARS = 2_000_000;

export interface UserRecord {
  username: string;
  /** "salt:hash", both hex. */
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
  data: Record<string, unknown>;
}

interface UsersFile {
  users: Record<string, UserRecord>;
  logins: Record<string, { username: string; expiresAt: string }>;
}

/**
 * Where the file lives. Tests point USERS_FILE at a temporary file.
 * The turbopackIgnore comment tells the build not to bundle this folder: it's
 * data written while the app runs, not code.
 */
function usersFilePath(): string {
  return process.env.USERS_FILE ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "users.json");
}

async function readFile(): Promise<UsersFile> {
  try {
    const parsed = JSON.parse(await fs.readFile(usersFilePath(), "utf8")) as Partial<UsersFile>;
    return { users: parsed.users ?? {}, logins: parsed.logins ?? {} };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { users: {}, logins: {} };
    throw err;
  }
}

async function writeFile(db: UsersFile): Promise<void> {
  const file = usersFilePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Write a temporary file, then rename it, so a crash never leaves half a file.
  const temp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(db, null, 2));
  await fs.rename(temp, file);
}

/**
 * Changes go one at a time (a queue), so two requests that arrive together
 * can't overwrite each other's changes.
 */
let queue: Promise<unknown> = Promise.resolve();
function change<T>(update: (db: UsersFile) => T): Promise<T> {
  const run = queue.then(async () => {
    const db = await readFile();
    const result = update(db);
    await writeFile(db);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Usernames are matched without caring about capitals: "Rin" and "rin" are the same user. */
const idOf = (username: string) => username.toLowerCase();

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, HASH_LENGTH);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

function newLogin(db: UsersFile, username: string): string {
  const now = Date.now();
  for (const [token, login] of Object.entries(db.logins)) {
    if (Date.parse(login.expiresAt) <= now) delete db.logins[token];
  }
  const token = randomBytes(32).toString("hex");
  db.logins[token] = { username: idOf(username), expiresAt: new Date(now + LOGIN_DAYS * 86_400_000).toISOString() };
  return token;
}

export type AuthResult = { ok: true; username: string; token: string } | { ok: false; error: "bad_username" | "bad_password" | "taken" | "wrong_login" };

export async function signUp(username: string, password: string): Promise<AuthResult> {
  if (!USERNAME_RULE.test(username)) return { ok: false, error: "bad_username" };
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return { ok: false, error: "bad_password" };
  const passwordHash = await hashPassword(password);
  return change((db): AuthResult => {
    if (db.users[idOf(username)]) return { ok: false, error: "taken" };
    const now = new Date().toISOString();
    db.users[idOf(username)] = { username, passwordHash, createdAt: now, lastLoginAt: now, data: {} };
    return { ok: true, username, token: newLogin(db, username) };
  });
}

export async function logIn(username: string, password: string): Promise<AuthResult> {
  const user = (await readFile()).users[idOf(username)];
  if (!user || !(await passwordMatches(password, user.passwordHash))) return { ok: false, error: "wrong_login" };
  return change((db): AuthResult => {
    const current = db.users[idOf(username)];
    if (!current) return { ok: false, error: "wrong_login" };
    current.lastLoginAt = new Date().toISOString();
    return { ok: true, username: current.username, token: newLogin(db, current.username) };
  });
}

export function logOut(token: string): Promise<void> {
  return change((db) => {
    delete db.logins[token];
  });
}

/** Who owns this login token? Returns the username, or null if the token is unknown or expired. */
export async function whoIs(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const db = await readFile();
  const login = db.logins[token];
  if (!login || Date.parse(login.expiresAt) <= Date.now()) return null;
  return db.users[login.username]?.username ?? null;
}

/** The user's profile and saved data. The password hash is left out. */
export async function getProfile(username: string): Promise<Omit<UserRecord, "passwordHash"> | null> {
  const user = (await readFile()).users[idOf(username)];
  if (!user) return null;
  const { passwordHash: _hidden, ...profile } = user;
  return profile;
}

export type SaveResult = { ok: true } | { ok: false; error: "bad_key" | "too_big" | "no_user" };

/** Saves one item of the user's data. A null value deletes the item. */
export function saveItem(username: string, key: string, value: unknown): Promise<SaveResult> {
  if (!KEY_RULE.test(key)) return Promise.resolve({ ok: false, error: "bad_key" });
  if (value !== null && JSON.stringify(value).length > MAX_ITEM_CHARS) return Promise.resolve({ ok: false, error: "too_big" });
  return change((db): SaveResult => {
    const user = db.users[idOf(username)];
    if (!user) return { ok: false, error: "no_user" };
    const before = user.data[key];
    if (value === null) delete user.data[key];
    else user.data[key] = value;
    if (JSON.stringify(user.data).length > MAX_USER_CHARS) {
      if (before === undefined) delete user.data[key];
      else user.data[key] = before;
      return { ok: false, error: "too_big" };
    }
    return { ok: true };
  });
}

/** Reads the login token from the request's cookies. */
export function loginToken(request: Request): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === LOGIN_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** The Set-Cookie value that keeps the user logged in (or logs them out when token is null). */
export function loginCookie(request: Request, token: string | null): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return token
    ? `${LOGIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${LOGIN_DAYS * 86_400}${secure}`
    : `${LOGIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
