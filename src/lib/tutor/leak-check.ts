/**
 * After each spoken turn, compare the output transcript against the final
 * answer and the corrected line. Leaks are logged and counted in the eval.
 * The Live API streams audio as it is generated, so this runs after the fact.
 *
 * The transcript is spoken words ("one half x e to the two x") while the
 * forbidden forms are LaTeX or plain math (\frac{1}{2}xe^{2x}, 2*i+1), so both
 * are first reduced to one compact form. Term order still matters: "e to the
 * two x times x over two" is not caught unless that form is listed too.
 */

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", thirteen: "13", fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18",
  nineteen: "19", twenty: "20",
};

const DENOMINATORS: Record<string, string> = {
  half: "2", halves: "2", third: "3", quarter: "4", fourth: "4", fifth: "5", sixth: "6", seventh: "7", eighth: "8", ninth: "9", tenth: "10",
};

const NUM = Object.keys(NUMBER_WORDS).join("|");
const DEN = Object.keys(DENOMINATORS).join("|");

/** Reduces LaTeX, plain math and spoken math to one compact, comparable string. */
export function normalizeMath(input: string): string {
  let s = ` ${input.toLowerCase()} `;

  // LaTeX: fractions (including the \tfrac12 shorthand), spacing, operators, functions.
  s = s.replace(/\\[dt]?frac\s*(\d)\s*(\d)/g, "($1)/($2)");
  for (let i = 0; i < 5; i++) s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)");
  s = s.replace(/\\(left|right|displaystyle)\b/g, "").replace(/\\[,;:!]|\\quad|\\ /g, " ");
  s = s.replace(/\\(cdot|times)\b/g, "*").replace(/\\int\b/g, " integral ").replace(/\\([a-z]+)/g, " $1 ");
  s = s.replace(/[{[]/g, "(").replace(/[}\]]/g, ")");

  // Spoken: fractions first ("one half", "two thirds", "a quarter"), then numbers and operators.
  s = s.replace(new RegExp(`\\b(${NUM}|a|an)\\s+(${DEN})s?\\b`, "g"), (_, n: string, d: string) => ` ${n === "a" || n === "an" ? "1" : NUMBER_WORDS[n]}/${DENOMINATORS[d]} `);
  s = s.replace(new RegExp(`\\b(${NUM})\\b`, "g"), (w: string) => NUMBER_WORDS[w]);
  s = s
    .replace(/\b(integer|floor)\s+divided\s+by\b|\bdivided\s+by\b|\bover\b|\/\//g, "/")
    .replace(/\bplus\b/g, "+")
    .replace(/\bminus\b/g, "-")
    .replace(/\b(times|multiplied\s+by)\b/g, "*")
    .replace(/\braised\s+to(\s+the)?(\s+power(\s+of)?)?\b|\bto\s+the\s+power\s+of\b|\bto\s+the\b/g, "^")
    .replace(/\bsquared\b/g, "^2")
    .replace(/\bcubed\b/g, "^3")
    .replace(/\bnatural\s+log(arithm)?\b|\blog\b/g, "ln")
    .replace(/\bsine\b/g, "sin")
    .replace(/\bcosine\b/g, "cos")
    .replace(/\b(the|of|plus\s+c)\b/g, " ")
    .replace(/[−–]/g, "-");

  // Multiplication signs, grouping, spacing and "= ... + C" don't change what was said.
  return s.replace(/[*()=\s]/g, "").replace(/\+c$/, "");
}

/** True when the transcript contains any forbidden form, after normalizing both. */
export function leaksAnswer(transcript: string, forbidden: string[]): boolean {
  const t = normalizeMath(transcript);
  return forbidden.some((f) => {
    const n = normalizeMath(f);
    return n.length >= 3 && t.includes(n);
  });
}
