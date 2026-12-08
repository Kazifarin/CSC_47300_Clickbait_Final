import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as tutor } from "@/app/api/tutor/route";
import { LIMITS, resetRateLimits } from "@/lib/server/rate-limit";

describe("every quota-spending route is rate limited", () => {
  afterEach(() => {
    resetRateLimits();
    vi.unstubAllEnvs();
  });

  it("a session over its limit gets 429 with Retry-After", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const req = () => new Request("http://x/api/tutor", { method: "POST", headers: { cookie: "cc_sid=student-session-1" } });
    // Without a key the route answers 503 at once; the limit still counts each call.
    for (let i = 0; i < LIMITS.tutor.perSession; i++) expect((await tutor(req())).status).toBe(503);
    const blocked = await tutor(req());
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("no route under src/app/api spends quota without a limit", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const routes: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (f === "route.ts") routes.push(p);
      }
    };
    walk("src/app/api");
    const unlimited = routes.filter((p) => {
      const s = readFileSync(p, "utf8");
      return !s.includes("not_implemented") && !s.includes("withRateLimit") && !s.includes("limitRequest");
    });
    expect(unlimited).toEqual([]);
  });
});
