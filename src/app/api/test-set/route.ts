import { randomInt } from "node:crypto";
import { buildTestSet, DEFAULT_TEST_LEVEL, isTestLevel, publicTestSet } from "@/lib/scoring/ibp-test";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/test-set  { level?: "easy" | "medium" | "hard" }  →  { seed, level, set }
 * A fresh integration-by-parts Test (F3.2) at the chosen level (Medium when
 * none is given). Answers stay on the server; the seed and level come back
 * with the submission to /api/evaluate, which rebuilds the set.
 */
async function handle(request: Request) {
  const body: unknown = await request.json().catch(() => ({}));
  const requested = (body as { level?: unknown } | null)?.level ?? DEFAULT_TEST_LEVEL;
  if (!isTestLevel(requested)) return Response.json({ error: "bad_level" }, { status: 400 });

  const seed = randomInt(1, 2 ** 31 - 1);
  return Response.json({ seed, level: requested, set: publicTestSet(buildTestSet(seed, requested)) });
}

export const POST = withRateLimit(LIMITS.testSet, handle);
