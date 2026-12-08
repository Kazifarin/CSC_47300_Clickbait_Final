import { describe, expect, it } from "vitest";
import fixture from "../fixtures/test-sheets.json";
import { contextForProblem } from "@/lib/checker/calculus/ibp";
import { buildTestSet, publicTestSet, scoreTest, TEST_LEVEL_INFO, type Method, type QuestionAnswer, type TestQuestion, type TestSet } from "@/lib/scoring/ibp-test";
import { verifyProblem } from "@/lib/generator/ibp";
import type { GeneratedProblem } from "@/lib/generator/ibp";

/** The fixed questions of the hand-marked sheets, as a TestSet. */
function fixtureSet(): TestSet {
  const questions: TestQuestion[] = fixture.questions.map((q) => {
    if (q.kind === "which-method") {
      return { id: q.id, kind: "which-method", latex: q.latex, integrandLatex: q.integrandLatex!, choices: ["integration-by-parts", "u-substitution"], answer: "u-substitution", answerLatex: "" };
    }
    const problem: GeneratedProblem = {
      id: q.id,
      skillIds: [],
      latex: q.latex,
      integrandLatex: contextForProblem(q.latex).integrandLatex,
      answerLatex: "",
      mode: "test",
      template: q.definite ? "definite" : "x^n e^ax",
      definite: q.definite,
    };
    return { id: q.id, kind: "ibp", role: q.role as "basic", problem };
  });
  return { id: "fixture", seed: 0, level: "medium", questions };
}

function answersFor(sheet: (typeof fixture.sheets)[number]): Record<string, QuestionAnswer> {
  const out: Record<string, QuestionAnswer> = {};
  for (const [qid, a] of Object.entries(sheet.answers)) {
    out[qid] = typeof a === "string" ? { method: a as Method } : { lines: a.map((latex, i) => ({ id: `${qid}-L${i + 1}`, latex })) };
  }
  return out;
}

describe("Test scoring (P3.2)", () => {
  it.each(fixture.sheets.map((s) => [s.name, s] as const))("hand-marked sheet %s scores the same", (_name, sheet) => {
    const score = scoreTest(fixtureSet(), answersFor(sheet));
    const expected = sheet.expected as Record<string, Record<string, number> | number>;
    for (const item of score.items) {
      const marks = expected[item.questionId] as Record<string, number>;
      expect(item.earned, `${item.questionId} ${item.skillId}: ${item.evidence}`).toBe(marks[item.skillId]);
    }
    expect(score.earned).toBe(expected.total);
    expect(score.possible).toBe(19);
  });

  it("every earned point cites a checker result", () => {
    const score = scoreTest(fixtureSet(), answersFor(fixture.sheets[1]));
    for (const item of score.items.filter((i) => i.earned > 0)) expect(item.evidence).toMatch(/line|chose/);
  });

  it("names the weakest skill", () => {
    expect(scoreTest(fixtureSet(), answersFor(fixture.sheets[1])).weakestSkill).toBe("constant-or-bounds");
    expect(scoreTest(fixtureSet(), answersFor(fixture.sheets[0])).weakestSkill).toBeUndefined();
  });

  it("builds a fresh 4-question set with a which-method question, repeatable from a seed", () => {
    const set = buildTestSet(11);
    expect(set.questions.map((q) => (q.kind === "ibp" ? q.role : q.kind))).toEqual(["basic", "two-rounds", "definite", "which-method"]);
    const twoRounds = set.questions[1];
    expect(twoRounds.kind === "ibp" && twoRounds.problem.integrandLatex).toContain("x^{2}");
    expect(buildTestSet(11)).toEqual(set);
    expect(buildTestSet(12).questions[0]).not.toEqual(set.questions[0]);
  });

  it("the public set carries no answers", () => {
    const text = JSON.stringify(publicTestSet(buildTestSet(5)));
    expect(text).not.toContain("answer");
  });
});

describe("Test levels", () => {
  const shape = (set: TestSet) => set.questions.map((q) => (q.kind === "ibp" ? q.role : q.kind));
  const ibp = (set: TestSet) => set.questions.flatMap((q) => (q.kind === "ibp" ? [q.problem] : []));

  it("Medium is the original Test, and the default", () => {
    expect(buildTestSet(11, "medium")).toEqual(buildTestSet(11));
    expect(buildTestSet(11).level).toBe("medium");
    expect(buildTestSet(11).id).toBe("test-11");
  });

  it("Easy: one round each, leading coefficient 1, ln x on its own", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const set = buildTestSet(seed, "easy");
      expect(shape(set)).toEqual(["basic", "basic", "ln", "which-method"]);
      for (const p of ibp(set)) {
        expect(verifyProblem(p), p.latex).toBe(true);
        expect(p.integrandLatex, p.latex).not.toMatch(/x\^\{\d\}|^\d/);
      }
      const wm = set.questions[3];
      expect(wm.kind === "which-method" && wm.answer).toBe("u-substitution");
    }
  });

  it("Hard: five questions, two rounds with larger coefficients, and either method can be right", () => {
    const answers = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const set = buildTestSet(seed, "hard");
      expect(shape(set)).toEqual(["two-rounds", "two-rounds", "ln", "definite", "which-method"]);
      expect(set.questions).toHaveLength(TEST_LEVEL_INFO.hard.questions);
      const [exp, trig, ln, definite] = ibp(set);
      for (const p of [exp, trig, ln, definite]) expect(verifyProblem(p), p.latex).toBe(true);
      expect(exp.integrandLatex).toMatch(/^[23]x\^\{2\}/);
      expect(trig.integrandLatex).toContain("x^{2}");
      expect(trig.integrandLatex).toMatch(/\((?:2|3|4)x\)/);
      expect(ln.integrandLatex).toMatch(/^[23]x\^\{[23]\}\\ln x$/);
      expect(definite.definite!.upper).toBeGreaterThanOrEqual(2);
      const wm = set.questions[4];
      if (wm.kind === "which-method") answers.add(wm.answer);
    }
    expect(answers).toEqual(new Set(["u-substitution", "integration-by-parts"]));
  });

  it("each level is repeatable from its seed, and levels differ", () => {
    for (const level of ["easy", "hard"] as const) expect(buildTestSet(7, level)).toEqual(buildTestSet(7, level));
    expect(buildTestSet(7, "easy").id).not.toBe(buildTestSet(7, "hard").id);
  });

  it("a which-method answer of integration by parts is marked right", () => {
    let seed = 1;
    while (true) {
      const q = buildTestSet(seed, "hard").questions[4];
      if (q.kind === "which-method" && q.answer === "integration-by-parts") break;
      seed++;
    }
    const set = buildTestSet(seed, "hard");
    const id = set.questions[4].id;
    const right = scoreTest(set, { [id]: { method: "integration-by-parts" } }).items.find((i) => i.questionId === id)!;
    const wrong = scoreTest(set, { [id]: { method: "u-substitution" } }).items.find((i) => i.questionId === id)!;
    expect([right.earned, wrong.earned]).toEqual([1, 0]);
  });

  it("possible points: Easy 19, Medium 19, Hard 25", () => {
    expect(scoreTest(buildTestSet(3, "easy"), {}).possible).toBe(19);
    expect(scoreTest(buildTestSet(3, "medium"), {}).possible).toBe(19);
    expect(scoreTest(buildTestSet(3, "hard"), {}).possible).toBe(25);
  });

  it("the public set carries the level and no answers at every level", () => {
    for (const level of ["easy", "hard"] as const) {
      const pub = publicTestSet(buildTestSet(9, level));
      expect(pub.level).toBe(level);
      expect(JSON.stringify(pub)).not.toContain("answer");
    }
  });
});
