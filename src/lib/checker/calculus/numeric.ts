import { ComputeEngine, type Expression } from "@cortex-js/compute-engine";

/**
 * Numeric equivalence (P1.2): compare two expressions at random points in a
 * safe domain, within a tolerance. Used instead of symbolic integration: the
 * checker only ever differentiates and evaluates.
 *
 * Checked against Compute Engine 0.173: parse LaTeX, differentiate with
 * ["D", expr, "x"], substitute a value and evaluate with .N().
 */
export const SAMPLE_POINTS = 8;
export const MIN_VALID_POINTS = 5;
export const TOLERANCE = 1e-6;
export const DOMAIN: [number, number] = [-2, 3];

const ce = new ComputeEngine();

export type Expr = Expression;

/** Rewrites common student and recognizer notation into what Compute Engine parses. */
export function normalizeLatex(latex: string): string {
  return latex
    .replace(/\\left|\\right|\\big|\\Big|\\bigg|\\Bigg/g, "")
    .replace(/\\[dt]frac/g, "\\frac")
    .replace(/\\mathrm\{\s*d\s*\}/g, "d")
    .replace(/\\operatorname\{(ln|log|sin|cos|tan|exp)\}/g, "\\$1")
    .replace(/\\(?:,|;|:|!|quad|qquad)|\\ |~/g, " ")
    .replace(/\\cdot|\\times/g, " \\cdot ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parses LaTeX, or returns undefined if Compute Engine reports a parse error. */
export function parseLatex(latex: string): Expr | undefined {
  const source = normalizeLatex(latex);
  if (!source) return undefined;
  const expr = ce.parse(source);
  if (!expr.isValid || JSON.stringify(expr.json).includes('"Error"')) return undefined;
  return expr;
}

const KNOWN_CONSTANTS = new Set(["ExponentialE", "Pi", "ImaginaryUnit"]);

/** Symbols in an expression other than the allowed variables and known constants (e.g. a stray "y"). */
export function unknownSymbols(expr: Expr, allowed: string[]): string[] {
  const found = new Set<string>();
  const walk = (node: unknown) => {
    if (typeof node === "string") {
      if (!allowed.includes(node) && !KNOWN_CONSTANTS.has(node)) found.add(node);
    } else if (Array.isArray(node)) {
      node.slice(1).forEach(walk); // node[0] is the function name
    }
  };
  walk(expr.json);
  return [...found];
}

export function box(json: unknown): Expr {
  return ce.box(json as Parameters<typeof ce.box>[0]);
}

/** Symbolic derivative with respect to `variable`. */
export function differentiate(expr: Expr, variable = "x"): Expr {
  return ce.box(["D", expr.json, variable]).evaluate();
}

/** Real value at a point, or undefined where the expression is undefined, infinite or complex. */
export function evalAt(expr: Expr, values: Record<string, number>): number | undefined {
  const n = expr.subs(values).N();
  const re = n.re;
  const im = n.im;
  if (typeof re !== "number" || !Number.isFinite(re)) return undefined;
  if (typeof im === "number" && Math.abs(im) > 1e-9) return undefined;
  return re;
}

/** Repeatable pseudo-random numbers (mulberry32), so a check gives the same answer every time. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample points; only positive ones when a log or root appears. */
export function samplePoints(latexes: string[], count = SAMPLE_POINTS, seed = 7): number[] {
  const positiveOnly = latexes.some((l) => /\\ln|\\log|\\sqrt|\^\{?\s*\\?(?:frac\{1\}\{2\}|0?\.5|1\/2)/.test(l));
  const [lo, hi] = positiveOnly ? [0.2, 3] : DOMAIN;
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => lo + (hi - lo) * random());
}

export function closeEnough(a: number, b: number, tolerance = TOLERANCE): boolean {
  return Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));
}

/**
 * True if two parsed expressions agree at enough sample points. Points where
 * either side is undefined are skipped; with fewer than MIN_VALID_POINTS left,
 * the answer is "unsupported" rather than a guess.
 */
export function exprsEqual(a: Expr, b: Expr, variable = "x", points?: number[]): boolean | "unsupported" {
  const xs = points ?? samplePoints([a.latex, b.latex]);
  let valid = 0;
  for (const x of xs) {
    const va = evalAt(a, { [variable]: x });
    const vb = evalAt(b, { [variable]: x });
    if (va === undefined || vb === undefined) continue;
    valid++;
    if (!closeEnough(va, vb)) return false;
  }
  return valid >= MIN_VALID_POINTS ? true : "unsupported";
}

export function numericallyEqual(aLatex: string, bLatex: string, variable = "x"): boolean | "unsupported" {
  const a = parseLatex(aLatex);
  const b = parseLatex(bLatex);
  if (!a || !b) return "unsupported";
  return exprsEqual(a, b, variable, samplePoints([aLatex, bLatex]));
}

export function derivativeOf(latex: string, variable = "x"): string | "unsupported" {
  const expr = parseLatex(latex);
  if (!expr) return "unsupported";
  return differentiate(expr, variable).latex;
}

/** Composite Simpson's rule, for checking the value of a definite integral (never used to find an antiderivative). */
export function integrateNumerically(f: Expr, lower: number, upper: number, variable = "x", intervals = 400): number | undefined {
  const n = intervals % 2 === 0 ? intervals : intervals + 1;
  const h = (upper - lower) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const y = evalAt(f, { [variable]: lower + i * h });
    if (y === undefined) return undefined;
    sum += y * (i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2);
  }
  return (sum * h) / 3;
}
