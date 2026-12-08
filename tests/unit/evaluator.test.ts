import { afterEach, describe, expect, it, vi } from "vitest";
import { acceptModelFeedback, beatForSkill, fallbackFeedback, feedbackFacts, lineMistakes } from "@/lib/evaluator/feedback";
import { buildTestSet, scoreTest, type QuestionAnswer, type TestSet } from "@/lib/scoring/ibp-test";
import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import { IBP_RUBRIC_SKILLS } from "@/lib/scoring/ibp-test";

/** A seed whose first question is ∫ x e^{2x} dx, so the sample lines below fit it. */
const SEED = (() => {
  for (let s = 1; s < 2000; s++) {
    const first = buildTestSet(s).questions[0];
    if (first.kind === "ibp" && first.problem.integrandLatex === "xe^{2x}") return s;
  }
  throw new Error("no seed with x e^{2x} first");
})();
const set: TestSet = buildTestSet(SEED);
const q = (i: number) => set.questions[i];
const basic = q(0);
if (basic.kind !== "ibp") throw new Error("q1 should be ibp");
const correct = basic.problem.answerLatex;

/** Five sample attempts, each missing one known skill. */
const attempts: { name: string; missed: string; answers: Record<string, QuestionAnswer> }[] = [
  {
    name: "drops + C everywhere",
    missed: "constant-or-bounds",
    answers: { [q(0).id]: { lines: [{ id: "a1", latex: `= ${correct.replace(/\+C$/, "")}` }] }, [q(3).id]: { method: "u-substitution" } },
  },
  {
    name: "chooses integration by parts for a substitution",
    missed: "choose-method",
    answers: { [q(0).id]: { lines: [{ id: "b1", latex: `= ${correct}` }] }, [q(3).id]: { method: "integration-by-parts" } },
  },
  {
    name: "wrong sign in the assembled formula",
    missed: "apply-sign",
    answers: {
      [q(0).id]: { lines: [{ id: "c1", latex: "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx" }] },
      [q(3).id]: { method: "u-substitution" },
    },
  },
  {
    name: "blank Test",
    missed: "choose-method",
    answers: {},
  },
  {
    name: "perfect basic, everything else blank but method right",
    missed: "choose-u-dv",
    answers: { [q(0).id]: { lines: [{ id: "e1", latex: `= ${correct}` }] }, [q(3).id]: { method: "u-substitution" } },
  },
];

describe("evaluator (P4.1)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("every rubric skill maps to a lesson beat", () => {
    const beats = new Set(lesson.beats.map((b) => b.id));
    for (const s of IBP_RUBRIC_SKILLS) expect(beats, s).toContain(beatForSkill(s));
  });

  it.each(attempts.map((a) => [a.name, a] as const))("%s: the sentence names the missed skill", (_n, a) => {
    const score = scoreTest(set, a.answers);
    const facts = feedbackFacts(set, a.answers, score);
    const fb = fallbackFeedback(facts);
    expect(facts.focusSkill).toBe(score.weakestSkill);
    // The sample was designed so that its missed skill is among the most-lost ones.
    const lost = (s: string) => score.bySkill[s].possible - score.bySkill[s].earned;
    expect(lost(a.missed)).toBe(lost(facts.focusSkill!));
    expect(fb.skillId).toBe(facts.focusSkill);
    expect(fb.beatId).toBe(beatForSkill(facts.focusSkill!));
    expect(fb.sentence.split(/[.!?](\s|$)/).filter((s) => s.trim()).length).toBe(1);
  });

  it("points at the student's wrong line", () => {
    const a = attempts[2].answers;
    expect(lineMistakes(set, a)).toEqual([expect.objectContaining({ lineId: "c1", reasonCode: "ibp_sign", skillId: "apply-sign" })]);
  });

  it("a model reply cannot change the score or add lines or skills", () => {
    const a = attempts[2].answers;
    const facts = feedbackFacts(set, a);
    const good = { sentence: "Your setup was right, but keep the minus sign in front of the integral on line c1.", skillId: facts.focusSkill, lineIds: [] };
    expect(acceptModelFeedback(good, facts).source).toBe("model");
    const bad = [
      { ...good, sentence: "You scored 18 points, great job." },
      { ...good, skillId: "find-du-v" },
      { ...good, lineIds: ["z9"] },
      { ...good, sentence: "Fix the sign. Then add + C." },
      { ...good, sentence: "Use \\int v\\,du here." },
      "not json",
    ];
    for (const b of bad) expect(acceptModelFeedback(b, facts).source, JSON.stringify(b)).toBe("fallback");
  });

  it("/api/evaluate scores on the server and falls back without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const { POST } = await import("@/app/api/evaluate/route");
    const a = attempts[2].answers;
    const res = await POST(new Request("http://localhost/api/evaluate", { method: "POST", body: JSON.stringify({ seed: SEED, answers: a }) }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.score.earned).toBe(scoreTest(set, a).earned);
    expect(body.feedback.source).toBe("fallback");
    expect(JSON.stringify(body)).not.toContain(correct);

    const badReq = await POST(new Request("http://localhost/api/evaluate", { method: "POST", body: JSON.stringify({ seed: -1 }) }));
    expect(badReq.status).toBe(400);
  });
});
