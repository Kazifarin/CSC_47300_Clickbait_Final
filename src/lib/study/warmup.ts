/**
 * Warm-up and teach-back (F5.2). Two prerequisite questions before the
 * integration-by-parts lesson (the product rule and u-substitution, the two
 * prerequisites in skills.json), and a one-sentence teach-back before the
 * Test. Both can be skipped. Neither is scored.
 */
export interface WarmUpQuestion {
  id: string;
  prerequisite: string;
  promptLatex: string;
  prompt: string;
  choices: string[];
  answer: number;
  /** Shown after a wrong answer. */
  refresher: string;
}

export const IBP_WARMUP: WarmUpQuestion[] = [
  {
    id: "product-rule",
    prerequisite: "derivatives",
    prompt: "What is the derivative?",
    promptLatex: "\\frac{d}{dx}\\left(x e^{2x}\\right)",
    choices: ["e^{2x}+2xe^{2x}", "2xe^{2x}", "e^{2x}", "2e^{2x}"],
    answer: 0,
    refresher: "Product rule: (uv)' = u'v + uv'. Integration by parts is this rule run backwards.",
  },
  {
    id: "u-sub",
    prerequisite: "u-substitution",
    prompt: "Which substitution finishes this integral in one step?",
    promptLatex: "\\int 2x\\cos(x^{2})\\,dx",
    choices: ["w = x^{2}", "w = 2x", "w = \\cos(x^{2})", "None: it needs integration by parts"],
    answer: 0,
    refresher: "When the derivative of an inner function sits outside it (2x next to x²), substitute w for the inner function.",
  },
];

export function scoreWarmUp(answers: Record<string, number | undefined>): { correct: number; total: number; missed: WarmUpQuestion[] } {
  const missed = IBP_WARMUP.filter((q) => answers[q.id] !== q.answer);
  return { correct: IBP_WARMUP.length - missed.length, total: IBP_WARMUP.length, missed };
}

/** What a teach-back sentence mentions, for a short reply. Not scored and never shown as right or wrong. */
const IDEAS = [
  { id: "product-rule", label: "it comes from the product rule", pattern: /product rule|\(uv\)'|derivative of (a )?product/i },
  { id: "choose", label: "choosing u to differentiate and dv to integrate", pattern: /\bu\b.*\bdv\b|\bdv\b.*\bu\b|choose|pick/i },
  { id: "formula", label: "uv minus the integral of v du", pattern: /uv\s*(-|−|minus)|minus (the )?integral|v\s*du/i },
  { id: "easier", label: "the new integral should be easier", pattern: /easier|simpler/i },
];

export function teachBackReply(sentence: string): { covered: string[]; missing: string[] } {
  const covered = IDEAS.filter((i) => i.pattern.test(sentence)).map((i) => i.label);
  const missing = IDEAS.filter((i) => !i.pattern.test(sentence)).map((i) => i.label);
  return { covered, missing };
}
