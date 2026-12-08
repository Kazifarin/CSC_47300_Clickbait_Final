import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as whoAmI, POST as auth } from "@/app/api/auth/route";
import { GET as loadUser, PUT as saveUser } from "@/app/api/users/[username]/route";
import { NextRequest } from "next/server";
import { resetRateLimits } from "@/lib/server/rate-limit";
import { proxy } from "@/proxy";
import { getProfile, logIn, saveItem, signUp, whoIs } from "@/lib/server/users";

// Every test run uses its own temporary users file, never data/users.json.
const dir = mkdtempSync(join(tmpdir(), "cc-users-"));
process.env.USERS_FILE = join(dir, "users.json");
afterAll(() => rmSync(dir, { recursive: true, force: true }));
beforeEach(() => resetRateLimits());

const BASE = "http://localhost:3000";
const post = (body: object, cookie = "") =>
  auth(new Request(`${BASE}/api/auth`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body) }));
const cookieOf = (r: Response) => (r.headers.get("set-cookie") ?? "").match(/cc_login=([^;]*)/)?.[0] ?? "";
const ctx = (username: string) => ({ params: Promise.resolve({ username }) }) as RouteContext<"/api/users/[username]">;

describe("accounts (users.json)", () => {
  it("signs up, refuses a taken name, and logs in only with the right password", async () => {
    const made = await signUp("Rin", "secret123");
    expect(made.ok).toBe(true);
    expect(await signUp("rin", "another1")).toEqual({ ok: false, error: "taken" });
    expect(await logIn("rin", "wrong-pass")).toEqual({ ok: false, error: "wrong_login" });
    const back = await logIn("RIN", "secret123");
    expect(back.ok && back.username).toBe("Rin");
    if (back.ok) expect(await whoIs(back.token)).toBe("Rin");
  });

  it("checks usernames and passwords", async () => {
    expect(await signUp("ab", "secret123")).toEqual({ ok: false, error: "bad_username" });
    expect(await signUp("has space", "secret123")).toEqual({ ok: false, error: "bad_username" });
    expect(await signUp("okname", "123")).toEqual({ ok: false, error: "bad_password" });
  });

  it("never stores the password itself", async () => {
    await signUp("hashcheck", "my-plain-password");
    expect(readFileSync(process.env.USERS_FILE!, "utf8")).not.toContain("my-plain-password");
  });

  it("saves and deletes items in the user's data", async () => {
    await signUp("saver", "secret123");
    expect(await saveItem("saver", "attempts:integration-by-parts", { count: 1 })).toEqual({ ok: true });
    expect((await getProfile("saver"))?.data["attempts:integration-by-parts"]).toEqual({ count: 1 });
    await saveItem("saver", "attempts:integration-by-parts", null);
    expect((await getProfile("saver"))?.data).toEqual({});
    expect(await saveItem("saver", "bad key!", 1)).toEqual({ ok: false, error: "bad_key" });
  });

  it("keeps every change when many saves arrive at once", async () => {
    await signUp("busy", "secret123");
    await Promise.all(Array.from({ length: 20 }, (_, i) => saveItem("busy", `warmup:t${i}`, { correct: i, total: 20 })));
    expect(Object.keys((await getProfile("busy"))!.data)).toHaveLength(20);
  });
});

describe("/api/auth and /api/users/[username]", () => {
  it("sign up sets a login cookie; who-am-I reads it; log out clears it", async () => {
    const r = await post({ action: "signup", username: "maya", password: "secret123" });
    expect(r.status).toBe(200);
    const cookie = cookieOf(r);
    expect(cookie).toMatch(/^cc_login=[0-9a-f]{64}$/);
    expect(r.headers.get("set-cookie")).toContain("HttpOnly");

    const me = await whoAmI(new Request(`${BASE}/api/auth`, { headers: { cookie } }));
    expect(await me.json()).toEqual({ username: "maya" });

    const out = await post({ action: "logout" }, cookie);
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
    const after = await whoAmI(new Request(`${BASE}/api/auth`, { headers: { cookie } }));
    expect(await after.json()).toEqual({ username: null });
  });

  it("shows a clear message for a wrong password", async () => {
    await post({ action: "signup", username: "lee", password: "secret123" });
    const r = await post({ action: "login", username: "lee", password: "nope-nope" });
    expect(r.status).toBe(401);
    expect((await r.json()).message).toBe("Wrong username or password.");
  });

  it("saves and loads only your own data", async () => {
    const cookie = cookieOf(await post({ action: "signup", username: "owner", password: "secret123" }));
    const other = cookieOf(await post({ action: "signup", username: "someone", password: "secret123" }));

    const put = (who: string, c: string, body: object) =>
      saveUser(new Request(`${BASE}/api/users/${who}`, { method: "PUT", headers: { "content-type": "application/json", cookie: c }, body: JSON.stringify(body) }), ctx(who));
    const get = (who: string, c: string) => loadUser(new Request(`${BASE}/api/users/${who}`, { headers: { cookie: c } }), ctx(who));

    expect((await put("owner", cookie, { key: "teachback:integration-by-parts", value: "uv minus the integral of v du" })).status).toBe(200);
    const mine = await get("owner", cookie);
    expect(mine.status).toBe(200);
    const body = await mine.json();
    expect(body.data["teachback:integration-by-parts"]).toBe("uv minus the integral of v du");
    expect(body.passwordHash).toBeUndefined();

    expect((await get("owner", other)).status).toBe(403);
    expect((await put("owner", other, { key: "x", value: 1 })).status).toBe(403);
    expect((await get("owner", "")).status).toBe(401);
  });
});

describe("login comes first (src/proxy.ts)", () => {
  const visit = (path: string, cookie = "") => proxy(new NextRequest(`${BASE}${path}`, { headers: { cookie } }));

  it("sends logged-out visitors to /login and remembers where they were going", async () => {
    const home = await visit("/");
    expect(home.status).toBe(307);
    expect(home.headers.get("location")).toBe(`${BASE}/login`);
    const test = await visit("/courses/calc2/integration-by-parts/test");
    expect(test.headers.get("location")).toBe(`${BASE}/login?next=%2Fcourses%2Fcalc2%2Fintegration-by-parts%2Ftest`);
    expect((await visit("/", "cc_login=made-up-token")).status).toBe(307);
  });

  it("lets logged-in users through", async () => {
    const cookie = cookieOf(await post({ action: "signup", username: "visitor", password: "secret123" }));
    const r = await visit("/dashboard", cookie);
    expect(r.headers.get("location")).toBeNull();
    expect(r.headers.get("x-middleware-next")).toBe("1");
  });
});
