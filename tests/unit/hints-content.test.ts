import { describe, expect, it } from "vitest";
import en from "@/content/calc2/integration-by-parts/hints.en.json";
import { IBP_REASON_CODES } from "@/lib/checker/calculus/reason-codes";

const hints = en.hints as Record<string, string[]>;
// Anything that looks like problem-specific math: LaTeX commands, exponents, digits, fractions.
const MATH = /\\[a-z]+|\^|\{|\}|\d|\//;

describe("vetted integration-by-parts hints (P3.1)", () => {
  it.each(Object.keys(IBP_REASON_CODES))("%s has three levels", (code) => {
    expect(hints[code], code).toHaveLength(3);
    for (const h of hints[code]) expect(h.trim().length).toBeGreaterThan(0);
  });

  it("no level 1 or 2 hint contains math that could be the answer", () => {
    for (const [code, levels] of Object.entries(hints)) {
      for (const h of levels.slice(0, 2)) expect(h, `${code}: ${h}`).not.toMatch(MATH);
    }
  });

  it("has no hints for codes the checker doesn't emit", () => {
    for (const code of Object.keys(hints)) expect(Object.keys(IBP_REASON_CODES)).toContain(code);
  });
});
