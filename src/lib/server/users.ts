import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * User accounts: sign up, log in, log out, and each user's saved data.
 *
 * Where it's stored:
 * - Supabase (a Postgres database), when SUPABASE_URL and SUPABASE_SECRET_KEY
 *   are set in .env.local. Three tables, made by supabase/schema.sql:
 *     accounts     one row per user (username, password hash, dates)
 *     logins       one row per login token (who it belongs to, when it expires)
 *     saved_items  one row per saved item (username + key -> JSON value)
 * - Otherwise a local file, data/users.json, with the same information. The
 *   tests use this, and the app still runs without a Supabase project.
 *
 * - The password itself is never saved, only a salted scrypt hash of it.
 * - Logging in creates a random token. The browser keeps it in a cookie, and
 *   the server looks it up in "logins" to know who is asking.
 * - Saved items are the user's progress (Test results, map edits, uploaded
 *   course maps, warm-ups), one per key, e.g. "attempts:integration-by-parts".
 *
 * Server-side only: the Supabase secret key never reaches the browser.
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

export interface Account {
  username: string;
  /** "salt:hash", both hex. */
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface UserRecord extends Account {
  data: Record<string, unknown>;
}

export type SaveResult = { ok: true } | { ok: false; error: "bad_key" | "too_big" | "no_user" };

/**
 * Everything the account code needs from storage. Both the Supabase store and
 * the file store do these same steps. `id` is the lowercase username.
 */
interface Store {
  getAccount(id: string): Promise<Account | null>;
  /** false when the username is already taken. */
  createAccount(id: string, account: Account): Promise<boolean>;
  setLastLogin(id: string, at: string): Promise<void>;
  addLogin(token: string, id: string, expiresAt: string): Promise<void>;
  removeLogin(token: string): Promise<void>;
  findLogin(token: string): Promise<{ username: string; expiresAt: string } | null>;
  getData(id: string): Promise<Record<string, unknown>>;
  /** A null value deletes the item. */
  saveItem(id: string, key: string, value: unknown): Promise<SaveResult>;
}

/** Would the user's data still fit if `key` were set to `value`? */
function fits(data: Record<string, unknown>, key: string, value: unknown): boolean {
  const next = { ...data };
  if (value === null) delete next[key];
  else next[key] = value;
  return JSON.stringify(next).length <= MAX_USER_CHARS;
}

// ---------------------------------------------------------------------------
// Supabase store
// ---------------------------------------------------------------------------

let client: { key: string; db: SupabaseClient } | null = null;

/** The Supabase client, or null when Supabase isn't set up in .env.local. */
function supabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) return null;
  if (client?.key !== url + secret) {
    client = { key: url + secret, db: createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) };
  }
  return client.db;
}

/** Turns a Supabase error into a normal error with a readable message. */
function check(error: { message: string; code?: string } | null): void {
  if (error) throw new Error(`Supabase: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}

function supabaseStore(db: SupabaseClient): Store {
  const s: Store = {
    async getAccount(id) {
      const { data, error } = await db.from("accounts").select("display_name, password_hash, created_at, last_login_at").eq("username", id).maybeSingle();
      check(error);
      if (!data) return null;
      return { username: data.display_name, passwordHash: data.password_hash, createdAt: data.created_at, lastLoginAt: data.last_login_at };
    },
    async createAccount(id, a) {
      const { error } = await db
        .from("accounts")
        .insert({ username: id, display_name: a.username, password_hash: a.passwordHash, created_at: a.createdAt, last_login_at: a.lastLoginAt });
      if (error?.code === "23505") return false; // unique_violation: the username is taken
      check(error);
      return true;
    },
    async setLastLogin(id, at) {
      const { error } = await db.from("accounts").update({ last_login_at: at }).eq("username", id);
      check(error);
    },
    async addLogin(token, id, expiresAt) {
      const old = await db.from("logins").delete().lt("expires_at", new Date().toISOString());
      check(old.error);
      const { error } = await db.from("logins").insert({ token, username: id, expires_at: expiresAt });
      check(error);
    },
    async removeLogin(token) {
      const { error } = await db.from("logins").delete().eq("token", token);
      check(error);
    },
    async findLogin(token) {
      const { data, error } = await db.from("logins").select("username, expires_at").eq("token", token).maybeSingle();
      check(error);
      return data ? { username: data.username, expiresAt: data.expires_at } : null;
    },
    async getData(id) {
      const { data, error } = await db.from("saved_items").select("key, value").eq("username", id);
      check(error);
      return Object.fromEntries((data ?? []).map((row) => [row.key, row.value]));
    },
    async saveItem(id, key, value) {
      if (!(await s.getAccount(id))) return { ok: false, error: "no_user" };
      if (!fits(await s.getData(id), key, value)) return { ok: false, error: "too_big" };
      const { error } =
        value === null
          ? await db.from("saved_items").delete().eq("username", id).eq("key", key)
          : await db.from("saved_items").upsert({ username: id, key, value, updated_at: new Date().toISOString() }, { onConflict: "username,key" });
      check(error);
      return { ok: true };
    },
  };
  return s;
}

// ---------------------------------------------------------------------------
// File store (data/users.json), used when Supabase isn't set up
// ---------------------------------------------------------------------------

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

const fileStore: Store = {
  async getAccount(id) {
    const user = (await readFile()).users[id];
    if (!user) return null;
    const { data: _data, ...account } = user;
    return account;
  },
  createAccount(id, account) {
    return change((db) => {
      if (db.users[id]) return false;
      db.users[id] = { ...account, data: {} };
      return true;
    });
  },
  async setLastLogin(id, at) {
    await change((db) => {
      if (db.users[id]) db.users[id].lastLoginAt = at;
    });
  },
  async addLogin(token, id, expiresAt) {
    await change((db) => {
      const now = Date.now();
      for (const [t, login] of Object.entries(db.logins)) {
        if (Date.parse(login.expiresAt) <= now) delete db.logins[t];
      }
      db.logins[token] = { username: id, expiresAt };
    });
  },
  async removeLogin(token) {
    await change((db) => {
      delete db.logins[token];
    });
  },
  async findLogin(token) {
    return (await readFile()).logins[token] ?? null;
  },
  async getData(id) {
    return (await readFile()).users[id]?.data ?? {};
  },
  saveItem(id, key, value) {
    return change((db): SaveResult => {
      const user = db.users[id];
      if (!user) return { ok: false, error: "no_user" };
      if (!fits(user.data, key, value)) return { ok: false, error: "too_big" };
      if (value === null) delete user.data[key];
      else user.data[key] = value;
      return { ok: true };
    });
  },
};

/** Supabase when it's set up in .env.local, otherwise the local file. */
function store(): Store {
  const db = supabase();
  return db ? supabaseStore(db) : fileStore;
}

/** "supabase" or "file": where accounts are being saved right now. */
export function storageName(): "supabase" | "file" {
  return supabase() ? "supabase" : "file";
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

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

/** Makes a new login token for this user and saves it. */
async function newLogin(username: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await store().addLogin(token, idOf(username), new Date(Date.now() + LOGIN_DAYS * 86_400_000).toISOString());
  return token;
}

export type AuthResult = { ok: true; username: string; token: string } | { ok: false; error: "bad_username" | "bad_password" | "taken" | "wrong_login" };

export async function signUp(username: string, password: string): Promise<AuthResult> {
  if (!USERNAME_RULE.test(username)) return { ok: false, error: "bad_username" };
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return { ok: false, error: "bad_password" };
  const now = new Date().toISOString();
  const created = await store().createAccount(idOf(username), { username, passwordHash: await hashPassword(password), createdAt: now, lastLoginAt: now });
  if (!created) return { ok: false, error: "taken" };
  return { ok: true, username, token: await newLogin(username) };
}

export async function logIn(username: string, password: string): Promise<AuthResult> {
  const account = await store().getAccount(idOf(username));
  if (!account || !(await passwordMatches(password, account.passwordHash))) return { ok: false, error: "wrong_login" };
  await store().setLastLogin(idOf(username), new Date().toISOString());
  return { ok: true, username: account.username, token: await newLogin(account.username) };
}

export function logOut(token: string): Promise<void> {
  return store().removeLogin(token);
}

/** Who owns this login token? Returns the username, or null if the token is unknown or expired. */
export async function whoIs(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const login = await store().findLogin(token);
  if (!login || Date.parse(login.expiresAt) <= Date.now()) return null;
  return (await store().getAccount(login.username))?.username ?? null;
}

/** The user's profile and saved data. The password hash is left out. */
export async function getProfile(username: string): Promise<Omit<UserRecord, "passwordHash"> | null> {
  const account = await store().getAccount(idOf(username));
  if (!account) return null;
  const { passwordHash: _hidden, ...profile } = account;
  return { ...profile, data: await store().getData(idOf(username)) };
}

/** Saves one item of the user's data. A null value deletes the item. */
export function saveItem(username: string, key: string, value: unknown): Promise<SaveResult> {
  if (!KEY_RULE.test(key)) return Promise.resolve({ ok: false, error: "bad_key" });
  if (value !== null && JSON.stringify(value).length > MAX_ITEM_CHARS) return Promise.resolve({ ok: false, error: "too_big" });
  return store().saveItem(idOf(username), key, value);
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
