import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as evaluate } from "@/app/api/evaluate/route";
import { POST as newTestSet } from "@/app/api/test-set/route";
import { ProblemGenerator } from "@/lib/generator/ibp";
import { buildTestSet } from "@/lib/scoring/ibp-test";
import { resultLinks } from "@/lib/study/result-links";
import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import type { EvaluationResult } from "@/lib/evaluator/feedback";

const SEED = (() => {
  for (let s = 1; s < 2000; s++) {
    const first = buildTestSet(s).questions[0];
    if (first.kind === "ibp" && first.problem.integrandLatex === "xe^{2x}") return s;
  }
  throw new Error("no seed");
})();

describe("Test flow and result (F3.2, F4.1)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("a fresh set has 4 questions and no answers", async () => {
    const body = await (await newTestSet(new Request("http://x/api/test-set", { method: "POST" }))).json();
    expect(body.set.questions).toHaveLength(4);
    expect(JSON.stringify(body)).not.toMatch(/answerLatex|"answer"/);
  });

  it("serves and marks a set at the chosen level; rejects an unknown level", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const post = (body: unknown) => newTestSet(new Request("http://x/api/test-set", { method: "POST", body: JSON.stringify(body) }));
    const hard = await (await post({ level: "hard" })).json();
    expect(hard.level).toBe("hard");
    expect(hard.set.questions).toHaveLength(5);
    expect(JSON.stringify(hard)).not.toMatch(/answerLatex|"answer"/);
    expect((await post({ level: "impossible" })).status).toBe(400);

    const res = await evaluate(new Request("http://x/api/evaluate", { method: "POST", body: JSON.stringify({ seed: hard.seed, level: "hard", answers: {} }) }));
    expect((await res.json()).score.possible).toBe(25);
  });

  it("a planted sign error: Replay opens the assembly beat, Try one problem asks for that skill", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const set = buildTestSet(SEED);
    // Everything right except the sign on question 1: correct setup, then + instead of minus.
    const answers: Record<string, unknown> = {};
    for (const q of set.questions) {
      if (q.kind === "which-method") answers[q.id] = { method: q.answer };
      else if (q !== set.questions[0]) answers[q.id] = { lines: [{ id: `${q.id}-f`, latex: `= ${q.problem.answerLatex}` }] };
    }
    answers[set.questions[0].id] = {
      lines: [
        { id: "l1", latex: "u = x,\\ dv = e^{2x}\\,dx" },
        { id: "l2", latex: "du = dx,\\ v = \\tfrac12 e^{2x}" },
        { id: "l3", latex: "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx" },
      ],
    };
    const res = await evaluate(new Request("http://x/api/evaluate", { method: "POST", body: JSON.stringify({ seed: SEED, answers }) }));
    const result = (await res.json()) as EvaluationResult;
    expect(result.feedback).toMatchObject({ skillId: "apply-sign", lineIds: ["l3"] });
    expect(result.score.possible - result.score.earned).toBeLessThanOrEqual(3);
    const links = resultLinks(result);
    const beat = (lesson as { replay: Record<string, string> }).replay["apply-sign"];
    expect(links.replay).toBe(`/courses/calc2/integration-by-parts/watch#beat-${beat}`);
    expect(lesson.beats.map((b) => b.id)).toContain(beat);
    expect(links.tryOne).toBe("/courses/calc2/integration-by-parts/practice?skill=apply-sign");
    // The practice page can make a problem for that skill.
    expect(new ProblemGenerator(1).next({ skillId: "apply-sign" }).skillIds).toContain("apply-sign");
  });
});
