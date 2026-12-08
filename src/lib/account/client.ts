/**
 * Browser side of accounts. Talks to the two backend routes:
 *   /api/auth               who is logged in; sign up, log in, log out
 *   /api/users/[username]   load and save the logged-in user's data
 *
 * The answers are remembered for the life of the page, so the app asks the
 * server once per page load, not once per item.
 */

type AuthReply = { username?: string | null; message?: string };

let currentUserRequest: Promise<string | null> | null = null;
let userDataRequest: Promise<Record<string, unknown>> | null = null;

/** The logged-in username, or null when nobody is logged in. */
export function currentUser(): Promise<string | null> {
  currentUserRequest ??= fetch("/api/auth", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<AuthReply>) : ({} as AuthReply)))
    .then((body) => body.username ?? null)
    .catch(() => null);
  return currentUserRequest;
}

/** Everything the user has saved, as { key: value }. */
function userData(username: string): Promise<Record<string, unknown>> {
  userDataRequest ??= fetch(`/api/users/${encodeURIComponent(username)}`, { cache: "no-store" }).then(async (r) => {
    if (!r.ok) throw new Error(`Couldn't load your saved progress (${r.status}).`);
    const body = (await r.json()) as { data?: Record<string, unknown> };
    return body.data ?? {};
  });
  userDataRequest.catch(() => {
    userDataRequest = null; // try again next time
  });
  return userDataRequest;
}

export async function loadItem<T>(username: string, key: string): Promise<T | undefined> {
  return (await userData(username))[key] as T | undefined;
}

export async function saveItem(username: string, key: string, value: unknown): Promise<void> {
  const data = await userData(username);
  if (value === null || value === undefined) delete data[key];
  else data[key] = value;
  const r = await fetch(`/api/users/${encodeURIComponent(username)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, value: value ?? null }),
  });
  if (!r.ok) throw new Error(`Couldn't save your progress (${r.status}).`);
}

/** Loads the full profile for the profile page: dates plus all saved data. */
export async function loadProfile(username: string): Promise<{ username: string; createdAt: string; lastLoginAt: string; data: Record<string, unknown>; storage?: "supabase" | "file" }> {
  const r = await fetch(`/api/users/${encodeURIComponent(username)}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`Couldn't load your profile (${r.status}).`);
  return r.json();
}

/** Fired after sign up, log in or log out, so the header and pages can update. */
export const ACCOUNT_CHANGED = "account-changed";

function forgetCache() {
  currentUserRequest = null;
  userDataRequest = null;
  window.dispatchEvent(new Event(ACCOUNT_CHANGED));
}

async function sendAuth(body: object): Promise<{ ok: true; username: string | null } | { ok: false; message: string }> {
  try {
    const r = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const reply = (await r.json().catch(() => ({}))) as AuthReply;
    forgetCache();
    if (!r.ok) return { ok: false, message: reply.message ?? (r.status === 429 ? "Too many tries. Wait a few minutes." : "Something went wrong. Try again.") };
    return { ok: true, username: reply.username ?? null };
  } catch {
    return { ok: false, message: "Couldn't reach the server. Is it running?" };
  }
}

export const signUp = (username: string, password: string) => sendAuth({ action: "signup", username, password });
export const logIn = (username: string, password: string) => sendAuth({ action: "login", username, password });
export const logOut = () => sendAuth({ action: "logout" });
