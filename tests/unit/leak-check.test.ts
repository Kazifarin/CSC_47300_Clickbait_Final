import { describe, expect, it } from "vitest";
import { leaksAnswer, normalizeMath } from "@/lib/tutor/leak-check";

const IBP = ["\\frac{1}{2}xe^{2x}-\\frac{1}{4}e^{2x}"];

describe("leak check", () => {
  it("flags a transcript that contains the corrected line", () => {
    expect(leaksAnswer("Try writing 1/2 x e^{2x} - 1/4 e^{2x} + C", ["1/2 x e^{2x} - 1/4 e^{2x}"])).toBe(true);
  });

  it("passes a question that doesn't give the answer away", () => {
    expect(leaksAnswer("What sign goes in front of the integral?", ["1/2 x e^{2x} - 1/4 e^{2x}"])).toBe(false);
  });

  it("catches the answer said out loud against a LaTeX forbidden form", () => {
    expect(leaksAnswer("So it's one half x e to the two x minus one fourth e to the two x, plus C.", IBP)).toBe(true);
    expect(leaksAnswer("You get a half x times e to the power of 2x minus a quarter e to the 2x.", IBP)).toBe(true);
    expect(leaksAnswer("x e^(2x)/2 is close", IBP)).toBe(false);
  });

  it("matches \\tfrac shorthand, plain text and spoken forms to one another", () => {
    const forms = ["\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}", "1/2 x e^(2x) - 1/4 e^(2x)", "one half x e to the two x minus one quarter e to the two x"];
    const n = forms.map(normalizeMath);
    expect(new Set(n).size).toBe(1);
    expect(n[0]).toBe(normalizeMath(IBP[0]));
  });

  it("catches spoken code fixes", () => {
    const forbidden = ["2 * i + 1", "n // 2 - 1"];
    expect(leaksAnswer("The left child is at two times i plus one.", forbidden)).toBe(true);
    expect(leaksAnswer("Start the loop at n over two minus one.", forbidden)).toBe(true);
    expect(leaksAnswer("Which index holds the left child of node i?", forbidden)).toBe(false);
  });

  it("does not fire on short or unrelated text", () => {
    expect(leaksAnswer("x", ["x"])).toBe(false);
    expect(leaksAnswer("What is the derivative of x squared?", ["x \\sin x + \\cos x"])).toBe(false);
  });
});
