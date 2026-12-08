import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";
import type { Line, Verdict } from "@/lib/contracts";
import type { GateDecision, SpeakPurpose } from "./gate";
import { isShowMarker } from "./hints";

/**
 * Builds the short text turn sent to the tutor model for one permitted reply
 * (the chat model now, the voice model from R3.1). The model gets the
 * checker's verdict and vetted hint text, never page images, drafts or every
 * stroke.
 */
/** One sentence of the topic summary with its source (F2.2), for grounded answers (R4.2). */
export interface GroundingSentence {
  sentence: string;
  sourceName: string;
  page?: number;
}

export interface TutorContext {
  problemLatex: string;
  confirmedLines: Pick<Line, "row" | "latex">[];
  target?: { line: Pick<Line, "row" | "latex">; verdict: Verdict };
  /** How to name the target in the instruction; defaults to "line N" (code problems: "the failing test"). */
  targetLabel?: string;
  vettedHint?: string;
  /** What the student just said or typed, for replies to a message. */
  studentSaid?: string;
  /** Course-material sentences for concept questions; the reply names its source. */
  grounding?: GroundingSentence[];
  language: LanguageId;
  decision: Extract<GateDecision, { action: "speak" }>;
}

const RULES = "Reply in two sentences or fewer. Ask at most one question. Never state the corrected line or the final answer.";

/** What the tutor should do for each reason it was allowed to speak. */
export function purposeInstruction(purpose: SpeakPurpose, ctx: Pick<TutorContext, "target" | "vettedHint" | "grounding" | "targetLabel">): string {
  const row = ctx.targetLabel ?? (ctx.target ? `line ${ctx.target.line.row}` : "the current line");
  const showStep = isShowMarker(ctx.vettedHint);
  const shown = `the corrected step for ${row} is now shown on the pad`;
  switch (purpose) {
    case "opening":
      return "Ask one short opening question to get the student started on the first step of this problem.";
    case "question_about_line":
      return showStep
        ? `Tell the student ${shown}, and ask them to compare it with theirs.`
        : `Ask one question about ${row}, based on the vetted hint.`;
    case "ask_to_finish_line":
      return `Ask the student to finish ${row} before it can be checked.`;
    case "answer_question":
      return ctx.grounding?.length
        ? "Answer the student's question briefly from the course materials above, and name the source (for example \"your notes, page 4\"). Don't solve the problem for them."
        : "Answer the student's question briefly, at the current hint level, without solving the problem for them.";
    case "next_hint":
      return showStep
        ? `Tell the student ${shown}.`
        : "Give the vetted hint in your own words.";
    case "decline_and_offer_hint":
      return "Kindly say you won't give the answer, and offer a hint instead.";
    case "offer_replay":
      return "Acknowledge it is hard, and offer to replay the lesson step for this skill.";
    case "redirect":
      return "Briefly bring the student back to the problem.";
    case "offer_help":
      return `Offer once to look at ${row}. Don't give a hint yet.`;
    case "recap":
      return "Give a one-sentence recap of the key idea, then offer another problem or the Test.";
  }
}

export function buildTutorTurn(ctx: TutorContext): string {
  const lines = ctx.confirmedLines.map((l) => `${l.row}) ${l.latex}`).join("  ");
  const language = LANGUAGES.find((l) => l.id === ctx.language)?.label ?? "English";
  const hint = ctx.vettedHint && !isShowMarker(ctx.vettedHint) ? ctx.vettedHint : undefined;
  const parts = [
    `problem: ${ctx.problemLatex}`,
    `confirmed lines: ${lines || "none"}`,
    ctx.target
      ? `target ${ctx.targetLabel ?? `line ${ctx.target.line.row}`}: ${ctx.target.line.latex} | verdict: ${ctx.target.verdict.status} | reason: ${ctx.target.verdict.reasonCode ?? "none"} | skill: ${ctx.target.verdict.skillId ?? "none"}`
      : "",
    `purpose: ${ctx.decision.purpose} | hint level: ${ctx.decision.hintLevel}`,
    hint ? `vetted hint: ${hint}` : "",
    ctx.studentSaid ? `student said: "${ctx.studentSaid}"` : "",
    ctx.grounding?.length
      ? ["course materials:", ...ctx.grounding.map((g) => `- ${g.sentence} [${g.sourceName}${g.page ? `, page ${g.page}` : ""}]`)].join("\n")
      : "",
    `language: ${language}`,
    `instruction: ${purposeInstruction(ctx.decision.purpose, ctx)} ${RULES}`,
  ];
  return parts.filter(Boolean).join("\n");
}

/**
 * Context for a voice session that had to reconnect (R3.1): the new session
 * starts with the problem, the confirmed lines and the latest result, so the
 * student doesn't have to repeat anything.
 */
export function buildReconnectSummary(ctx: {
  problemLatex: string;
  confirmedLines: Pick<Line, "row" | "latex">[];
  lastVerdict?: Verdict;
  hintLevel: number;
}): string {
  const lines = ctx.confirmedLines.map((l) => `${l.row}) ${l.latex}`).join("  ");
  const v = ctx.lastVerdict;
  return [
    "context only, do not reply: the voice connection dropped and was restored. Continue the same tutoring session.",
    `problem: ${ctx.problemLatex}`,
    `confirmed lines: ${lines || "none"}`,
    v ? `latest result: line ${v.lineId} ${v.status}${v.reasonCode ? ` (${v.reasonCode})` : ""}` : "latest result: none",
    `hint level so far: ${ctx.hintLevel}`,
  ].join("\n");
}
