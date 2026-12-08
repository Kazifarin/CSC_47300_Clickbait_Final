import { describe, expect, it } from "vitest";
import { ProblemGenerator, sumLatex, toPublic, verifyProblem, type TemplateName } from "@/lib/generator/ibp";
import { checkIbpLine, contextForProblem } from "@/lib/checker/calculus/ibp";

const TEMPLATES: TemplateName[] = ["x^n e^ax", "x^n sin", "x^n cos", "x^n ln x", "ln x", "definite"];

describe("problem generator (P2.2)", () => {
  it("writes exact coefficients with the right signs", () => {
    expect(sumLatex([[1, 2, "xe^{2x}"], [-1, 4, "e^{2x}"]])).toBe("\\frac{1}{2}xe^{2x}-\\frac{1}{4}e^{2x}");
    expect(sumLatex([[2, -4, "x"], [3, 3, "e"]])).toBe("-\\frac{1}{2}x+e");
    expect(sumLatex([[0, 1, "x"], [5, 1, ""]])).toBe("5");
  });

  it.each(TEMPLATES)("every %s problem verifies before it is returned", (template) => {
    const gen = new ProblemGenerator(42);
    const count = template === "ln x" ? 1 : 4;
    for (let i = 0; i < count; i++) {
      const p = gen.next({ template });
      expect(verifyProblem(p), p.latex).toBe(true);
      expect(p.template).toBe(template);
    }
  });

  it("50 generated problems all verify, none repeated or trivial (acceptance)", () => {
    const gen = new ProblemGenerator(2026);
    const problems = Array.from({ length: 50 }, () => gen.next());
    expect(problems.every((p) => verifyProblem(p))).toBe(true);
    expect(new Set(problems.map((p) => p.latex)).size).toBe(50);
    // Not trivial: every integrand is a product needing parts (or ln x alone), never a bare polynomial or exponential.
    for (const p of problems) expect(p.integrandLatex, p.latex).toMatch(/\\ln|x(\^\{\d\})?\s?(e\^|\\sin|\\cos)/);
    expect(new Set(problems.map((p) => p.template)).size).toBe(6);
  }, 60_000);

  it("rejects a wrong answer", () => {
    expect(verifyProblem({ integrandLatex: "x e^{2x}", answerLatex: "\\frac{1}{2}xe^{2x}+\\frac{1}{4}e^{2x}+C" })).toBe(false);
    expect(verifyProblem({ integrandLatex: "x e^{x}", answerLatex: "e", definite: { lower: 0, upper: 1 } })).toBe(false);
    expect(verifyProblem({ integrandLatex: "x e^{x}", answerLatex: "1", definite: { lower: 0, upper: 1 } })).toBe(true);
  });

  it("is repeatable from a seed and never repeats within a session", () => {
    const a = new ProblemGenerator(7);
    const b = new ProblemGenerator(7);
    const first = Array.from({ length: 12 }, () => a.next().latex);
    expect(Array.from({ length: 12 }, () => b.next().latex)).toEqual(first);
    expect(new Set(first).size).toBe(first.length);
  });

  it("the checker accepts each generated answer as a final line", () => {
    const gen = new ProblemGenerator(3);
    for (let i = 0; i < 10; i++) {
      const p = gen.next();
      const r = checkIbpLine(contextForProblem(p.latex), `= ${p.answerLatex}`);
      expect(r.status, `${p.latex} = ${p.answerLatex}`).toBe("verified");
    }
  });

  it("toPublic drops the answer for Test mode", () => {
    const p = new ProblemGenerator(1).next({ mode: "test" });
    expect(toPublic(p)).not.toHaveProperty("answerLatex");
    expect(toPublic(p).mode).toBe("test");
  });
});
