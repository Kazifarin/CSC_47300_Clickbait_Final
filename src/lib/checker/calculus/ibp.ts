import mistakes from "@/content/calc2/integration-by-parts/mistakes.json";
import type { CheckResult } from "../types";
import {
  box,
  closeEnough,
  differentiate,
  evalAt,
  exprsEqual,
  integrateNumerically,
  normalizeLatex,
  parseLatex,
  samplePoints,
  unknownSymbols,
  type Expr,
} from "./numeric";
import type { IbpReasonCode } from "./reason-codes";

/**
 * Integration-by-parts step checker (P2.1). Only differentiates, never integrates:
 *   u * dv-integrand == f        -> ibp_u_dv_product
 *   du == u'                     -> ibp_du
 *   v' == dv-integrand           -> ibp_v
 *   (uv)' - v*u' == f            -> ibp_assembly / ibp_sign
 *   F' == f                      -> ibp_final_antiderivative
 *   "+ C" present (indefinite)   -> ibp_missing_constant (rubric item)
 * A line it can't parse gets unsupported_form; it never guesses.
 * Accepted notation is in ./README.md.
 */
export interface IbpContext {
  integrandLatex: string;
  variable: string;
  u?: string;
  dv?: string;
  du?: string;
  v?: string;
  /** The integral still left on the latest "=" line, so a second round's u and dv can split it. */
  remainingIntegrand?: string;
  definite?: { lower: string; upper: string };
}

export type IbpLineKind = "assignment" | "continuation" | "final" | "scratch";

const SKILL_FOR_REASON = new Map(mistakes.mistakes.map((m) => [m.reasonCode, m.skillId]));
const ASSIGN_START = /(?:^|[\s,;])(du|dv|u|v)\s*=/g;

/** Drops a restated integral on the left ("\int x e^{2x} dx = ...") and normalizes spacing. */
function prepare(latex: string): string {
  let s = normalizeLatex(latex);
  if (/^\\int/.test(s) && s.includes("=")) s = s.slice(s.indexOf("=")).trim();
  return s;
}

export function classifyLine(latex: string): IbpLineKind {
  const s = prepare(latex);
  if (!s) return "scratch";
  if (/^(du|dv|u|v)\s*=/.test(s)) return "assignment";
  const body = s.replace(/^=\s*/, "");
  if (!body) return "scratch";
  return body.includes("\\int") ? "continuation" : "final";
}

/** The integrand and bounds of a problem like "\int_{0}^{1} x e^{x}\,dx". */
export function contextForProblem(problemLatex: string, variable = "x"): IbpContext {
  const s = normalizeLatex(problemLatex);
  const bounds = s.match(/^\\int_\{?([^}^\s]+)\}?\^\{?([^}\s]+)\}?\s*/);
  const body = s.replace(/^\\int(_\{?[^}^\s]+\}?\^\{?[^}\s]+\}?)?\s*/, "");
  return {
    integrandLatex: stripDifferential(body, variable),
    variable,
    definite: bounds ? { lower: bounds[1], upper: bounds[2] } : undefined,
  };
}

function stripDifferential(expr: string, variable: string): string {
  const stripped = expr.replace(new RegExp(`\\s*d\\s*${variable}\\s*$`), "").trim();
  return stripped === "" ? "1" : stripped;
}

/** Splits "u = x, dv = e^{2x} dx" into its assignments. */
export function parseAssignments(latex: string): { name: "u" | "v" | "du" | "dv"; value: string }[] {
  const s = prepare(latex);
  const starts = [...s.matchAll(ASSIGN_START)];
  return starts.map((m, i) => {
    const valueStart = (m.index ?? 0) + m[0].length;
    const valueEnd = i + 1 < starts.length ? (starts[i + 1].index ?? s.length) : s.length;
    const value = s.slice(valueStart, valueEnd).replace(/[,;\s]+$/, "").trim();
    return { name: m[1] as "u" | "v" | "du" | "dv", value };
  });
}

/** Splits "E \int B dx F" into the outside (with Q for the integral) and B; undefined if there's no dx. */
function splitIntegral(body: string, variable: string): { outside: string; integrand: string } | undefined {
  const start = body.indexOf("\\int");
  if (start < 0) return undefined;
  const rest = body.slice(start + 4);
  const dx = rest.match(new RegExp(`d\\s*${variable}(?![a-zA-Z])`));
  if (!dx || dx.index === undefined) return undefined;
  return {
    outside: `${body.slice(0, start)} Q ${rest.slice(dx.index + dx[0].length)}`,
    integrand: rest.slice(0, dx.index).trim() || "1",
  };
}

/** Merges a line's assignments (or its remaining integral) into the context, for checking the lines after it. */
export function applyLine(ctx: IbpContext, latex: string): IbpContext {
  const kind = classifyLine(latex);
  if (kind === "continuation") {
    const parts = splitIntegral(prepare(latex).replace(/^=\s*/, ""), ctx.variable);
    return parts ? { ...ctx, remainingIntegrand: parts.integrand } : ctx;
  }
  if (kind !== "assignment") return ctx;
  const next = { ...ctx };
  for (const a of parseAssignments(latex)) {
    if (!a.value) continue;
    next[a.name] = a.name === "u" || a.name === "v" ? a.value : stripDifferential(a.value, ctx.variable);
  }
  return next;
}

/** Parses a student expression; undefined if it doesn't parse or uses symbols other than the variable. */
function parseIn(ctx: IbpContext, latex: string, extra: string[] = []): Expr | undefined {
  const expr = parseLatex(latex);
  if (!expr || unknownSymbols(expr, [ctx.variable, ...extra]).length > 0) return undefined;
  return expr;
}

const result = (status: CheckResult["status"], reasonCode?: IbpReasonCode, skillId?: string): CheckResult => ({
  status,
  reasonCode,
  skillId: skillId ?? (reasonCode ? SKILL_FOR_REASON.get(reasonCode) : undefined),
});
const unsupported = () => result("unsupported", "unsupported_form");

type Verdict3 = boolean | "unsupported";

function sameAs(a: Expr, b: Expr, ctx: IbpContext, latexes: string[]): Verdict3 {
  return exprsEqual(a, b, ctx.variable, samplePoints(latexes));
}

function checkAssignment(ctx: IbpContext, latex: string): CheckResult {
  const parts = parseAssignments(latex);
  if (parts.length === 0) return unsupported();
  if (parts.some((p) => !p.value)) return result("incomplete");
  const next = applyLine(ctx, latex);
  const f = parseLatex(ctx.integrandLatex);
  if (!f) return unsupported();
  const names = new Set(parts.map((p) => p.name));

  // u times the dv integrand must give back the integrand, or the integral left from the last round.
  if ((names.has("u") || names.has("dv")) && next.u && next.dv) {
    const u = parseIn(ctx, next.u);
    const dv = parseIn(ctx, next.dv);
    if (!u || !dv) return unsupported();
    const product = box(["Multiply", u.json, dv.json]);
    const outcomes = [ctx.integrandLatex, ctx.remainingIntegrand]
      .filter((t): t is string => !!t)
      .map((t) => {
        const target = parseLatex(t);
        return target ? sameAs(product, target, ctx, [next.u!, next.dv!, t]) : ("unsupported" as const);
      });
    if (!outcomes.includes(true)) {
      if (outcomes.every((o) => o === "unsupported")) return unsupported();
      return result("needs-revision", "ibp_u_dv_product");
    }
  }
  // du must be u' dx.
  if (names.has("du") && next.u && next.du) {
    const u = parseIn(ctx, next.u);
    const du = parseIn(ctx, next.du);
    if (!u || !du) return unsupported();
    const same = sameAs(du, differentiate(u, ctx.variable), ctx, [next.u, next.du]);
    if (same === "unsupported") return unsupported();
    if (!same) return result("needs-revision", "ibp_du");
  }
  // v must be an antiderivative of the dv part.
  if (names.has("v") && next.v && next.dv) {
    const v = parseIn(ctx, next.v);
    const dv = parseIn(ctx, next.dv);
    if (!v || !dv) return unsupported();
    const same = sameAs(differentiate(v, ctx.variable), dv, ctx, [next.v, next.dv]);
    if (same === "unsupported") return unsupported();
    if (!same) return result("needs-revision", "ibp_v");
  }
  const skill = names.has("du") || names.has("v") ? "find-du-v" : "choose-u-dv";
  return result("verified", undefined, skill);
}

/** Splits off "+ C". */
function takeConstant(s: string): { body: string; hasC: boolean } {
  const hasC = /\+\s*C\s*$|\+\s*C(?=\s*[+-])/.test(s);
  return { body: hasC ? s.replace(/\+\s*C(?=\s*$|\s*[+-])/, "").trim() : s, hasC };
}

/**
 * A line like "= uv - k \int B dx": replaces the integral with a symbol Q,
 * then its derivative is dE/dx + (dE/dQ) * B, because Q' = B.
 */
function checkContinuation(ctx: IbpContext, latex: string): CheckResult {
  const body = prepare(latex).replace(/^=\s*/, "");
  if (/\\int\s*_/.test(body) || /\]_|\|_/.test(body)) return unsupported(); // bounds inside a step: not checked yet
  const parts = splitIntegral(body, ctx.variable);
  if (!parts) return result("incomplete");
  const integrandLatex = parts.integrand;
  const { body: outside } = takeConstant(parts.outside);
  if (outside.includes("\\int")) return unsupported(); // more than one integral

  const E = parseIn(ctx, outside, ["Q"]);
  const B = parseIn(ctx, integrandLatex);
  const f = parseLatex(ctx.integrandLatex);
  if (!E || !B || !f) return unsupported();

  const x = ctx.variable;
  const dEdx = differentiate(E, x);
  const k = differentiate(E, "Q");
  const xs = samplePoints([outside, integrandLatex, ctx.integrandLatex]);

  // E must be linear in Q (a constant times the remaining integral).
  const probe = xs[0];
  const e0 = evalAt(E, { [x]: probe, Q: 0 });
  const e1 = evalAt(E, { [x]: probe, Q: 1 });
  const e2 = evalAt(E, { [x]: probe, Q: 2 });
  if (e0 === undefined || e1 === undefined || e2 === undefined || !closeEnough(e2 - e1, e1 - e0)) return unsupported();

  let valid = 0;
  let matches = true;
  let flippedMatches = true;
  for (const xv of xs) {
    const a = evalAt(dEdx, { [x]: xv, Q: 0 });
    const kv = evalAt(k, { [x]: xv, Q: 0 });
    const b = evalAt(B, { [x]: xv });
    const target = evalAt(f, { [x]: xv });
    if (a === undefined || kv === undefined || b === undefined || target === undefined) continue;
    valid++;
    if (!closeEnough(a + kv * b, target)) matches = false;
    if (!closeEnough(a - kv * b, target)) flippedMatches = false;
  }
  if (valid < 5) return unsupported();
  if (matches) return result("verified", undefined, "apply-sign");
  if (flippedMatches) return result("needs-revision", "ibp_sign");
  return result("needs-revision", "ibp_assembly");
}

function checkFinal(ctx: IbpContext, latex: string): CheckResult {
  const { body, hasC } = takeConstant(prepare(latex).replace(/^=\s*/, ""));
  if (!body) return result("incomplete");
  if (/\]_|\|_/.test(body)) return unsupported();
  const F = parseIn(ctx, body);
  const f = parseLatex(ctx.integrandLatex);
  if (!F || !f) return unsupported();
  const x = ctx.variable;

  // Definite integral: a number that should equal the integral's value.
  if (ctx.definite && !new RegExp(`(^|[^a-zA-Z\\\\])${x}([^a-zA-Z]|$)`).test(body)) {
    const lower = evalAt(parseLatex(ctx.definite.lower) ?? box(NaN), {});
    const upper = evalAt(parseLatex(ctx.definite.upper) ?? box(NaN), {});
    const value = evalAt(F, {});
    if (lower === undefined || upper === undefined || value === undefined) return unsupported();
    const expected = integrateNumerically(f, lower, upper, x);
    if (expected === undefined) return unsupported();
    return closeEnough(value, expected, 1e-6) ? result("verified", undefined, "constant-or-bounds") : result("needs-revision", "ibp_final_antiderivative");
  }

  const same = sameAs(differentiate(F, x), f, ctx, [body, ctx.integrandLatex]);
  if (same === "unsupported") return unsupported();
  if (!same) return result("needs-revision", "ibp_final_antiderivative");
  if (!ctx.definite && !hasC) return result("needs-revision", "ibp_missing_constant");
  return result("verified", undefined, "finish-integral");
}

export function checkIbpLine(ctx: IbpContext, lineLatex: string): CheckResult {
  try {
    switch (classifyLine(lineLatex)) {
      case "assignment":
        return checkAssignment(ctx, lineLatex);
      case "continuation":
        return checkContinuation(ctx, lineLatex);
      case "final":
        return checkFinal(ctx, lineLatex);
      default:
        return result("incomplete");
    }
  } catch {
    return unsupported();
  }
}
