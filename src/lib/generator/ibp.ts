import { closeEnough, derivativeOf, evalAt, integrateNumerically, numericallyEqual, parseLatex, seededRandom } from "@/lib/checker/calculus/numeric";

/**
 * Builds new integration-by-parts problems from templates with a known
 * closed-form answer, then verifies each one with the checker (the answer's
 * derivative must equal the integrand) before it is ever shown (P2.2).
 * Templates: c·xⁿe^{ax}, c·xⁿsin(ax), c·xⁿcos(ax), xⁿ ln x, ln x, and a
 * definite ∫ₐᵇ x eˣ dx. Seeded, so a session's problems are repeatable.
 * In Test mode the answer never goes to the browser before submission:
 * send toPublic(problem) instead.
 */
export interface GeneratedProblem {
  id: string;
  skillIds: string[];
  latex: string;
  /** The integrand alone, for the checker's context. */
  integrandLatex: string;
  answerLatex: string;
  mode: "practice" | "test";
  template: TemplateName;
  definite?: { lower: number; upper: number };
}

export type PublicProblem = Omit<GeneratedProblem, "answerLatex">;

export type TemplateName = "x^n e^ax" | "x^n sin" | "x^n cos" | "x^n ln x" | "ln x" | "definite";

const IBP_SKILLS = ["choose-u-dv", "find-du-v", "apply-sign", "finish-integral", "constant-or-bounds"];

// ---------- LaTeX helpers for exact rational coefficients ----------

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** A term: num/den times `body` (body "" means the number itself). */
type Term = [num: number, den: number, body: string];

function coefficient(num: number, den: number, hasBody: boolean): string {
  const g = gcd(num, den) || 1;
  let p = num / g;
  let q = den / g;
  if (q < 0) {
    p = -p;
    q = -q;
  }
  const a = Math.abs(p);
  if (q === 1) return a === 1 && hasBody ? "" : String(a);
  return `\\frac{${a}}{${q}}`;
}

/** Joins terms with the right signs: [1,2,"x e^{2x}"], [-1,4,"e^{2x}"] → "\frac{1}{2}x e^{2x}-\frac{1}{4}e^{2x}". */
export function sumLatex(terms: Term[]): string {
  return terms
    .filter(([num]) => num !== 0)
    .map(([num, den, body], i) => {
      const negative = num * den < 0;
      const sign = negative ? "-" : i === 0 ? "" : "+";
      return `${sign}${coefficient(num, den, body !== "")}${body}`;
    })
    .join("");
}

const power = (n: number) => (n === 1 ? "x" : `x^{${n}}`);
const scaled = (a: number) => (a === 1 ? "x" : a === -1 ? "-x" : `${a}x`);
const expTerm = (a: number) => `e^{${scaled(a)}}`;
const trig = (fn: "sin" | "cos", a: number) => (a === 1 ? `\\${fn} x` : `\\${fn}(${a}x)`);
const times = (c: number, body: string) => (c === 1 ? body : `${c}${body}`);

// ---------- Templates: integrand and exact answer ----------

function expTemplate(c: number, n: 1 | 2, a: number) {
  const e = expTerm(a);
  const integrand = times(c, `${power(n)}${e}`);
  const answer =
    n === 1
      ? sumLatex([[c, a, `x${e}`], [-c, a * a, e]])
      : sumLatex([[c, a, `x^{2}${e}`], [-2 * c, a * a, `x${e}`], [2 * c, a * a * a, e]]);
  return { integrand, answer };
}

function sinTemplate(c: number, n: 1 | 2, a: number) {
  const integrand = times(c, `${power(n)}${trig("sin", a)}`);
  const answer =
    n === 1
      ? sumLatex([[-c, a, `x${trig("cos", a)}`], [c, a * a, trig("sin", a)]])
      : sumLatex([[-c, a, `x^{2}${trig("cos", a)}`], [2 * c, a * a, `x${trig("sin", a)}`], [2 * c, a * a * a, trig("cos", a)]]);
  return { integrand, answer };
}

function cosTemplate(c: number, n: 1 | 2, a: number) {
  const integrand = times(c, `${power(n)}${trig("cos", a)}`);
  const answer =
    n === 1
      ? sumLatex([[c, a, `x${trig("sin", a)}`], [c, a * a, trig("cos", a)]])
      : sumLatex([[c, a, `x^{2}${trig("sin", a)}`], [2 * c, a * a, `x${trig("cos", a)}`], [-2 * c, a * a * a, trig("sin", a)]]);
  return { integrand, answer };
}

function lnPowerTemplate(c: number, n: 1 | 2 | 3) {
  // ∫ c·xⁿ ln x dx = c·xⁿ⁺¹ ln x / (n+1) − c·xⁿ⁺¹ / (n+1)²
  const m = n + 1;
  return {
    integrand: times(c, `${power(n)}\\ln x`),
    answer: sumLatex([[c, m, `x^{${m}}\\ln x`], [-c, m * m, `x^{${m}}`]]),
  };
}

const DEFINITE_BOUNDS: [number, number][] = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 3]];

function definiteTemplate(lower: number, upper: number) {
  // ∫ₐᵇ x eˣ dx = [(x − 1)eˣ]ₐᵇ = (b − 1)eᵇ − (a − 1)eᵃ, with e⁰ = 1
  const at = (x: number, sign: 1 | -1): Term => (x === 0 ? [sign * -1, 1, ""] : [sign * (x - 1), 1, x === 1 ? "e" : `e^{${x}}`]);
  return { integrand: "x e^{x}", answer: sumLatex([at(upper, 1), at(lower, -1)]) || "0" };
}

// ---------- Generator ----------

type Candidate = Omit<GeneratedProblem, "id" | "mode">;

/**
 * Narrows the numbers a template may use, to set a problem's difficulty
 * (Test levels). Each list replaces the default pool; leaving one out keeps
 * the default, and the same random draws are made either way, so a seed gives
 * the same problems it always did when no limits are set.
 */
export interface ProblemLimits {
  /** Leading coefficient c. */
  c?: readonly number[];
  /** Power of x for the e^{ax}, sin and cos templates (2 means two rounds of parts). */
  n?: readonly (1 | 2)[];
  /** Inner coefficient a in e^{ax}, sin(ax), cos(ax). */
  a?: readonly number[];
  /** Power of x in xⁿ ln x. */
  lnPower?: readonly (1 | 2 | 3)[];
  /** Bounds for the definite template. */
  bounds?: readonly [number, number][];
}

function candidate(rand: () => number, template?: TemplateName, limits: ProblemLimits = {}): Candidate {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const name = template ?? pick<TemplateName>(["x^n e^ax", "x^n e^ax", "x^n sin", "x^n cos", "x^n ln x", "ln x", "definite"]);
  const c = pick(limits.c ?? [1, 1, 1, 2, 3]);
  const n = pick(limits.n ?? ([1, 1, 2] as const));
  switch (name) {
    case "x^n e^ax": {
      const t = expTemplate(c, n, pick(limits.a ?? [1, 2, 3, 4, -1, -2, -3, -4]));
      return { template: name, skillIds: IBP_SKILLS, latex: `\\int ${t.integrand}\\,dx`, integrandLatex: t.integrand, answerLatex: `${t.answer}+C` };
    }
    case "x^n sin": {
      const t = sinTemplate(c, n, pick(limits.a ?? [1, 2, 3, 4]));
      return { template: name, skillIds: IBP_SKILLS, latex: `\\int ${t.integrand}\\,dx`, integrandLatex: t.integrand, answerLatex: `${t.answer}+C` };
    }
    case "x^n cos": {
      const t = cosTemplate(c, n, pick(limits.a ?? [1, 2, 3, 4]));
      return { template: name, skillIds: IBP_SKILLS, latex: `\\int ${t.integrand}\\,dx`, integrandLatex: t.integrand, answerLatex: `${t.answer}+C` };
    }
    case "x^n ln x": {
      const t = lnPowerTemplate(c, pick(limits.lnPower ?? ([1, 2, 3] as const)));
      return { template: name, skillIds: IBP_SKILLS, latex: `\\int ${t.integrand}\\,dx`, integrandLatex: t.integrand, answerLatex: `${t.answer}+C` };
    }
    case "ln x":
      return { template: name, skillIds: IBP_SKILLS, latex: "\\int \\ln x\\,dx", integrandLatex: "\\ln x", answerLatex: "x\\ln x-x+C" };
    case "definite": {
      const [lower, upper] = pick(limits.bounds ?? DEFINITE_BOUNDS);
      const t = definiteTemplate(lower, upper);
      return {
        template: name,
        skillIds: IBP_SKILLS,
        latex: `\\int_{${lower}}^{${upper}} x e^{x}\\,dx`,
        integrandLatex: t.integrand,
        answerLatex: t.answer,
        definite: { lower, upper },
      };
    }
  }
}

/**
 * The answer is right if its derivative is the integrand. A definite answer
 * must match Simpson's rule on the integrand, independent of the template.
 */
export function verifyProblem(p: Pick<GeneratedProblem, "integrandLatex" | "answerLatex" | "definite">): boolean {
  if (p.definite) {
    const answer = parseLatex(p.answerLatex);
    const f = parseLatex(p.integrandLatex);
    if (!answer || !f) return false;
    const value = evalAt(answer, {});
    const expected = integrateNumerically(f, p.definite.lower, p.definite.upper);
    return value !== undefined && expected !== undefined && closeEnough(value, expected);
  }
  const derivative = derivativeOf(p.answerLatex.replace(/\+C$/, ""));
  return derivative !== "unsupported" && numericallyEqual(derivative, p.integrandLatex) === true;
}

export function toPublic(problem: GeneratedProblem): PublicProblem {
  const { answerLatex: _answer, ...rest } = problem;
  return rest;
}

/**
 * One generator per session: never repeats a problem, and only returns
 * problems whose answer verified.
 */
export class ProblemGenerator {
  private readonly rand: () => number;
  private readonly seen = new Set<string>();
  private count = 0;

  constructor(readonly seed: number) {
    this.rand = seededRandom(seed);
  }

  next(options: { mode?: "practice" | "test"; skillId?: string; template?: TemplateName; limits?: ProblemLimits } = {}): GeneratedProblem {
    for (let attempt = 0; attempt < 200; attempt++) {
      const c = candidate(this.rand, options.template, options.limits);
      if (options.skillId && !c.skillIds.includes(options.skillId)) continue;
      if (this.seen.has(c.latex)) continue;
      if (!verifyProblem(c)) continue;
      this.seen.add(c.latex);
      this.count++;
      return { ...c, id: `ibp-${this.seed}-${this.count}`, mode: options.mode ?? "practice" };
    }
    throw new Error("ProblemGenerator: no new problem found");
  }
}
