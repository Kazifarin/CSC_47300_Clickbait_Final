/**
 * In-memory rate limits for the routes that spend API quota (R5.2). Counted
 * per browser session (a cookie) and per IP address, in a fixed time window.
 * Memory only: limits reset when the server restarts, which is fine for a
 * single demo server. Server-side only.
 */

export const SESSION_COOKIE = "cc_sid";
const SESSION_MAX_AGE = 60 * 60 * 24;
const MAX_BUCKETS = 10_000;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** Counts one hit against a key. Returns how long to wait when the limit is reached. */
export function hit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: true } | { ok: false; retryAfterSeconds: number } {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count++;
  return { ok: true };
}

export function resetRateLimits() {
  buckets.clear();
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export interface RouteLimit {
  /** Name of the limit, e.g. "tutor". */
  name: string;
  perSession: number;
  /** Higher, so a class sharing one wifi address isn't blocked. */
  perIp: number;
  windowMs: number;
}

export const LIMITS = {
  tutor: { name: "tutor", perSession: 60, perIp: 300, windowMs: 10 * 60_000 },
  classify: { name: "classify", perSession: 120, perIp: 600, windowMs: 10 * 60_000 },
  /** Fetches the student's links and reads their files. */
  ingest: { name: "ingest", perSession: 10, perIp: 60, windowMs: 10 * 60_000 },
  /** One long-context model call per map. */
  map: { name: "map", perSession: 10, perIp: 60, windowMs: 10 * 60_000 },
  summary: { name: "summary", perSession: 30, perIp: 200, windowMs: 10 * 60_000 },
  /** A web search plus opening each result. */
  links: { name: "links", perSession: 20, perIp: 120, windowMs: 10 * 60_000 },
  testSet: { name: "test-set", perSession: 60, perIp: 600, windowMs: 10 * 60_000 },
  evaluate: { name: "evaluate", perSession: 30, perIp: 300, windowMs: 10 * 60_000 },
  /** Sign up, log in, log out: low, so nobody can guess passwords quickly. */
  auth: { name: "auth", perSession: 30, perIp: 200, windowMs: 10 * 60_000 },
  /** Loading and saving a logged-in user's progress. */
  userData: { name: "user-data", perSession: 600, perIp: 3000, windowMs: 10 * 60_000 },
} satisfies Record<string, RouteLimit>;

/**
 * Applies a route's limits. On success returns headers to add to the response
 * (they set the session cookie the first time). Over the limit returns a 429.
 */
export function limitRequest(request: Request, limit: RouteLimit, now = Date.now()): { headers: Headers } | { response: Response } {
  const headers = new Headers();
  let sessionId = readCookie(request, SESSION_COOKIE);
  if (!sessionId || !/^[\w-]{8,64}$/.test(sessionId)) {
    sessionId = crypto.randomUUID();
    headers.append("set-cookie", `${SESSION_COOKIE}=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}`);
  }
  for (const [key, max] of [
    [`${limit.name}:s:${sessionId}`, limit.perSession],
    [`${limit.name}:ip:${clientIp(request)}`, limit.perIp],
  ] as const) {
    const result = hit(key, max, limit.windowMs, now);
    if (!result.ok) {
      headers.set("retry-after", String(result.retryAfterSeconds));
      return { response: Response.json({ error: "rate_limited", retryAfterSeconds: result.retryAfterSeconds }, { status: 429, headers }) };
    }
  }
  return { headers };
}

/** Wraps a route handler with a limit: `export const POST = withRateLimit(LIMITS.tutor, async (request) => ...)`. */
export function withRateLimit(limit: RouteLimit, handler: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const limited = limitRequest(request, limit);
    if ("response" in limited) return limited.response;
    const response = await handler(request);
    limited.headers.forEach((value, key) => response.headers.append(key, value));
    return response;
  };
}
