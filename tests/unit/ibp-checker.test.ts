import { describe, expect, it } from "vitest";
import fixtures from "../fixtures/ibp-lines.json";
import { applyLine, checkIbpLine, classifyLine, contextForProblem, parseAssignments } from "@/lib/checker/calculus/ibp";
import { derivativeOf, numericallyEqual } from "@/lib/checker/calculus/numeric";
import { IBP_REASON_CODES } from "@/lib/checker/calculus/reason-codes";

type Case = { line: string; expect: string; reasonCode?: string; context?: Record<string, string>; problem?: string; note?: string };
const cases = fixtures.cases as Case[];

describe("numeric equivalence (P1.2)", () => {
  it.each([
    ["\\tfrac12 x e^{2x}", "\\frac{x e^{2x}}{2}", true],
    ["x e^{2x}", "-x e^{2x}", false],
    ["\\ln x", "\\ln(x)", true],
    ["\\ln(x^2)", "2\\ln x", true],
    ["\\sin^2 x + \\cos^2 x", "1", true],
    ["\\sin(2x)", "2\\sin x\\cos x", true],
    ["\\cos x", "\\sin x", false],
    ["e^{x}e^{x}", "e^{2x}", true],
    ["\\frac{1}{x}", "x^{-1}", true],
    ["x^2", "x^2 + 10^{-3}", false],
  ])("%s vs %s", (a, b, equal) => {
    expect(numericallyEqual(a, b)).toBe(equal);
  });

  it("differentiates an antiderivative back to the integrand", () => {
    expect(numericallyEqual(derivativeOf("\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}") as string, "x e^{2x}")).toBe(true);
    expect(numericallyEqual(derivativeOf("x\\ln x - x") as string, "\\ln x")).toBe(true);
  });

  it("says unsupported instead of guessing", () => {
    expect(numericallyEqual("x + y", "x")).toBe("unsupported");
    expect(numericallyEqual("\\sqrt{-1-x^2}", "1")).toBe("unsupported");
  });
});

describe("line grammar (P1.1)", () => {
  it("classifies lines", () => {
    expect(classifyLine("u = x,\\ dv = e^{2x}\\,dx")).toBe("assignment");
    expect(classifyLine("= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx")).toBe("continuation");
    expect(classifyLine("= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C")).toBe("final");
    expect(classifyLine("\\int x e^{2x}\\,dx = \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx")).toBe("continuation");
    expect(classifyLine("  ")).toBe("scratch");
  });

  it("splits several assignments on one line", () => {
    expect(parseAssignments("u = x,\\ dv = e^{2x}\\,dx")).toEqual([
      { name: "u", value: "x" },
      { name: "dv", value: "e^{2x} dx" },
    ]);
    expect(parseAssignments("du = dx \\quad v = \\tfrac12 e^{2x}").map((a) => a.name)).toEqual(["du", "v"]);
  });

  it("carries u, dv, du and v to later lines", () => {
    let ctx = contextForProblem("\\int x e^{2x}\\,dx");
    ctx = applyLine(ctx, "u = x,\\ dv = e^{2x}\\,dx");
    ctx = applyLine(ctx, "du = dx,\\ v = \\tfrac12 e^{2x}");
    expect(ctx).toMatchObject({ integrandLatex: "x e^{2x}", u: "x", dv: "e^{2x}", du: "1", v: "\\frac12 e^{2x}" });
  });

  it("reads bounds from a definite problem", () => {
    expect(contextForProblem("\\int_{0}^{1} x e^{x}\\,dx")).toMatchObject({ integrandLatex: "x e^{x}", definite: { lower: "0", upper: "1" } });
  });
});

describe("integration-by-parts checker (P2.1)", () => {
  it("has 20+ fixtures, including every reason code", () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
    const codes = new Set(cases.map((c) => c.reasonCode).filter(Boolean));
    for (const code of Object.keys(IBP_REASON_CODES)) expect(codes, code).toContain(code);
  });

  it.each(cases.map((c) => [c.line, c] as const))("%s", (_line, c) => {
    const ctx = { ...contextForProblem(c.problem ?? fixtures.problem), ...c.context };
    const r = checkIbpLine(ctx, c.line);
    expect(r.status).toBe(c.expect);
    if (c.reasonCode) expect(r.reasonCode).toBe(c.reasonCode);
  });

  it("checks a whole worked solution line by line", () => {
    const lines = [
      "u = x,\\ dv = e^{2x}\\,dx",
      "du = dx,\\ v = \\tfrac12 e^{2x}",
      "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx",
      "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C",
    ];
    let ctx = contextForProblem("\\int x e^{2x}\\,dx");
    for (const line of lines) {
      expect(checkIbpLine(ctx, line).status).toBe("verified");
      ctx = applyLine(ctx, line);
    }
  });

  it("handles a second round of integration by parts", () => {
    const ctx = contextForProblem("\\int x^2 e^{x}\\,dx");
    expect(checkIbpLine(ctx, "= x^2 e^{x} - 2\\int x e^{x}\\,dx").status).toBe("verified");
    expect(checkIbpLine(ctx, "= x^2 e^{x} - 2x e^{x} + 2e^{x} + C").status).toBe("verified");
  });

  it("attaches the skill for each reason code", () => {
    const ctx = contextForProblem("\\int x e^{2x}\\,dx");
    expect(checkIbpLine(ctx, "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx")).toMatchObject({ reasonCode: "ibp_sign", skillId: "apply-sign" });
  });
});
