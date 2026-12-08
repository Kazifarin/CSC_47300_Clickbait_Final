import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { hit, limitRequest, LIMITS, resetRateLimits, SESSION_COOKIE, withRateLimit } from "@/lib/server/rate-limit";
import { requestedLanguage } from "@/lib/tutor/classifier";
import { createTutorController } from "@/lib/tutor/controller";
import { vettedHint } from "@/lib/tutor/hints";

function setup(opts: { intent?: string; subject?: "calculus" | "algorithms" } = {}) {
  let clock = 0;
  const bus = createBus("s", () => clock);
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const reply = vi.fn(async (_turn: string) => "A short reply.");
  const controller = createTutorController({
    bus,
    problem: { id: "p", latex: "Write heapsort(a).", forbidden: ["2*i+1"] },
    language: () => "en",
    subject: opts.subject,
    now: () => clock,
    classify: async () => ({ intent: (opts.intent ?? "question_to_tutor") as never, confidence: 0.9, turnEnded: true, source: "model" }),
    reply,
  });
  return {
    bus,
    controller,
    reply,
    log,
    advance: (ms: number) => (clock += ms),
    ofType: (t: SessionEvent["type"]) => log.filter((e) => e.type === t),
  };
}

function request(cookie?: string, ip = "1.2.3.4") {
  const headers: Record<string, string> = { "x-forwarded-for": ip };
  if (cookie) headers.cookie = `${SESSION_COOKIE}=${cookie}`;
  return new Request("http://localhost/api/x", { method: "POST", headers });
}

describe("rate limits (R5.2)", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit in a window, then resets", () => {
    for (let i = 0; i < 3; i++) expect(hit("k", 3, 1000, 0).ok).toBe(true);
    expect(hit("k", 3, 1000, 500)).toEqual({ ok: false, retryAfterSeconds: 1 });
    expect(hit("k", 3, 1000, 1001).ok).toBe(true);
  });

  it("sets a session cookie on the first request", () => {
    const result = limitRequest(request(), LIMITS.tutor);
    expect("headers" in result && result.headers.get("set-cookie")).toMatch(new RegExp(`^${SESSION_COOKIE}=[\\w-]+; Path=/; HttpOnly`));
  });

  it("returns 429 with Retry-After once a browser session uses up its tutor turns", async () => {
    const limit = LIMITS.tutor;
    for (let i = 0; i < limit.perSession; i++) expect("headers" in limitRequest(request("session-aaaa"), limit)).toBe(true);
    const blocked = limitRequest(request("session-aaaa"), limit);
    expect("response" in blocked).toBe(true);
    if ("response" in blocked) {
      expect(blocked.response.status).toBe(429);
      expect(Number(blocked.response.headers.get("retry-after"))).toBeGreaterThan(0);
    }
    // Another browser on another network is unaffected.
    expect("headers" in limitRequest(request("session-bbbb", "5.6.7.8"), limit)).toBe(true);
  });

  it("also limits by IP, so dropping the cookie doesn't get around it", () => {
    const limit = { name: "t", perSession: 100, perIp: 2, windowMs: 60_000 };
    expect("headers" in limitRequest(request(), limit)).toBe(true);
    expect("headers" in limitRequest(request(), limit)).toBe(true);
    expect("response" in limitRequest(request(), limit)).toBe(true);
  });

  it("wraps a route handler and passes the cookie through", async () => {
    const handler = withRateLimit({ name: "w", perSession: 1, perIp: 10, windowMs: 60_000 }, async () => Response.json({ ok: true }));
    const first = await handler(request());
    expect(first.status).toBe(200);
    expect(first.headers.get("set-cookie")).toContain(SESSION_COOKIE);
    const cookie = first.headers.get("set-cookie")!.split(";")[0].split("=")[1];
    expect((await handler(request(cookie))).status).toBe(429);
  });
});

describe("language switching (R5.1)", () => {
  it("reads the language a student asks for", () => {
    expect(requestedLanguage("can we do this in Spanish?")).toBe("es");
    expect(requestedLanguage("switch to French please")).toBe("fr");
    expect(requestedLanguage("en español por favor")).toBe("es");
    expect(requestedLanguage("back to English")).toBe("en");
    expect(requestedLanguage("why pick u = x?")).toBeUndefined();
  });

  it("keeps the pad's lines across a language switch", async () => {
    const { bus, controller, reply } = setup();
    bus.emit("line_committed", { lineId: "l1", row: 1, latex: "u = x", revision: 0, confirmed: true });
    bus.emit("language_changed", { from: "en", to: "fr", source: "menu" });
    bus.emit("transcript_final", { text: "pourquoi u = x ?", source: "chat" });
    await controller.idle();
    expect(reply.mock.calls[0][0]).toContain("confirmed lines: 1) u = x");
    expect(reply.mock.calls[0][0]).toContain("language: Français");
  });

  it("integration-by-parts hints have Spanish drafts", () => {
    expect(vettedHint("ibp_sign", 1, "es")).not.toBe(vettedHint("ibp_sign", 1, "en"));
  });
});
