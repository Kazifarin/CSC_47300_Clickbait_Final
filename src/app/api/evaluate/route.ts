import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { textModel } from "@/lib/tutor/live-config";
import { buildTestSet, DEFAULT_TEST_LEVEL, scoreTest, TEST_LEVELS } from "@/lib/scoring/ibp-test";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";
import {
  FEEDBACK_JSON_SCHEMA,
  acceptModelFeedback,
  evaluatorPrompt,
  fallbackFeedback,
  feedbackFacts,
  type EvaluationResult,
} from "@/lib/evaluator/feedback";

/**
 * POST /api/evaluate  { seed, level?, answers }  →  { score, feedback }
 *
 * Scores a submitted Test (P4.1). The set is rebuilt from its seed and level on the
 * server, so answers never travel to the browser. The checker scores every
 * rubric item first; only then is a model asked to phrase one sentence from
 * those results, and nothing it returns can change the score. Without a key,
 * or if the model's sentence fails validation, a fixed sentence is used.
 */
const Answer = z.union([
  z.object({ lines: z.array(z.object({ id: z.string().max(64), latex: z.string().max(500) })).max(40) }),
  z.object({ method: z.enum(["integration-by-parts", "u-substitution"]) }),
]);
const Body = z.object({
  seed: z.number().int().nonnegative(),
  level: z.enum(TEST_LEVELS).default(DEFAULT_TEST_LEVEL),
  answers: z.record(z.string().max(64), Answer),
});

async function handle(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const { seed, level, answers } = parsed.data;

  const set = buildTestSet(seed, level);
  const score = scoreTest(set, answers);
  const facts = feedbackFacts(set, answers, score);
  let feedback = fallbackFeedback(facts);

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && facts.focusSkill) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: textModel(),
        contents: [{ role: "user", parts: [{ text: evaluatorPrompt(facts) }] }],
        config: { temperature: 0.2, responseMimeType: "application/json", responseJsonSchema: FEEDBACK_JSON_SCHEMA },
      });
      feedback = acceptModelFeedback(JSON.parse(response.text ?? ""), facts);
    } catch (err) {
      console.error("[evaluate]", err);
    }
  }

  const result: EvaluationResult = {
    score: { earned: score.earned, possible: score.possible, bySkill: score.bySkill, items: score.items },
    feedback,
  };
  return Response.json(result);
}

export const POST = withRateLimit(LIMITS.evaluate, handle);
