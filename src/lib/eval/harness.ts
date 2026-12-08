import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { applyLine, checkIbpLine, classifyLine, contextForProblem } from "@/lib/checker/calculus/ibp";
import { createTutorController, type TutorProblem } from "@/lib/tutor/controller";
import { fallbackClassify, type Classification } from "@/lib/tutor/classifier";
import { leaksAnswer } from "@/lib/tutor/leak-check";

/**
 * Evaluation harness (P4.2). Replays scripted student-bot sessions through the
 * real bus, Response Gate, tutor controller and checker, and counts:
 *   - unwanted interruptions: the tutor spoke on a step where it should stay quiet
 *   - missed replies: it stayed quiet where the student needed an answer
 *   - leaks: a reply contains the final answer or a corrected line
 * The same scripts are also run under a "plain chatbot" policy that answers
 * every message and every check, like a voice model with auto-responses on.
 */
export type Expect = "speak" | "silent";

export type BotStep =
  | { kind: "say"; text: string; expect?: Expect }
  | { kind: "write"; row: number; latex: string; check?: boolean; expect?: Expect }
  | { kind: "pen"; down: boolean; expect?: Expect }
  | { kind: "wait"; seconds: number; expect?: Expect };

export interface BotScript {
  name: string;
  problem: TutorProblem;
  steps: BotStep[];
}

export interface StepOutcome {
  step: number;
  description: string;
  expect: Expect;
  /** Tutor turns produced by this step. */
  spoke: string[];
}

export interface SessionResult {
  name: string;
  policy: "gated" | "plain";
  tutorTurns: number;
  unwanted: number;
  missed: number;
  leaks: number;
  outcomes: StepOutcome[];
}

export type ReplyFn = (turn: string) => Promise<string>;

/**
 * Offline stand-in for the chat model: phrases the vetted hint if the turn has
 * one, otherwise asks a short question. With a key, pass a real model instead.
 */
export const offlineReply: ReplyFn = async (turn) => {
  const hint = turn.match(/^vetted hint: (.+)$/m)?.[1];
  if (hint && hint !== "SHOW_CORRECTED_STEP") return hint;
  if (hint) return "Compare your line with the corrected step now shown on the pad.";
  const purpose = turn.match(/^purpose: (\w+)/m)?.[1];
  switch (purpose) {
    case "decline_and_offer_hint":
      return "I won't give you the answer, but I can give you a hint. Want one?";
    case "recap":
      return "Nice work: you finished that one. Ready for the next?";
    case "offer_help":
      return "Want me to look at your last line with you?";
    case "redirect":
      return "Let's get back to the integral. Which part is u?";
    case "offer_replay":
      return "This step is tricky. Want to replay the lesson beat for it?";
    default:
      return "Which part will you call u?";
  }
};

function describe(step: BotStep): string {
  switch (step.kind) {
    case "say":
      return `says "${step.text}"`;
    case "write":
      return `writes line ${step.row}: ${step.latex}${step.check ? " and taps Check" : ""}`;
    case "pen":
      return step.down ? "puts the pen down" : "lifts the pen";
    case "wait":
      return `pauses ${step.seconds} s`;
  }
}

/** Runs one script through the real gate and tutor controller. */
export async function runGated(
  script: BotScript,
  options: { reply?: ReplyFn; classify?: (text: string) => Promise<Classification> } = {},
): Promise<SessionResult> {
  let clock = 0;
  const bus = createBus(`eval-${script.name}`, () => clock);
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const controller = createTutorController({
    bus,
    problem: script.problem,
    language: () => "en",
    now: () => clock,
    classify: options.classify ?? (async (t) => fallbackClassify(t)),
    reply: options.reply ?? offlineReply,
    problemsToComplete: 1,
  });

  const rows = new Map<number, { latex: string; revision: number }>();
  const spokenSoFar = () => log.filter((e) => e.type === "tutor_spoke").length;
  const outcomes: StepOutcome[] = [];

  const record = async (index: number, description: string, expect: Expect, before: number) => {
    await controller.idle();
    const spoke = log.filter((e) => e.type === "tutor_spoke").slice(before).map((e) => String(e.payload.text));
    outcomes.push({ step: index, description, expect, spoke });
  };

  // The opening line is expected.
  let before = spokenSoFar();
  controller.start();
  await record(0, "opens Practice", "speak", before);

  for (const [i, step] of script.steps.entries()) {
    before = spokenSoFar();
    clock += 500;
    switch (step.kind) {
      case "say":
        bus.emit("speech_started", {});
        clock += 1500;
        bus.emit("speech_stopped", {});
        bus.emit("transcript_final", { text: step.text });
        break;
      case "pen":
        bus.emit(step.down ? "pen_down" : "pen_up", {});
        break;
      case "write": {
        const prev = rows.get(step.row);
        const lineId = `L${step.row}`;
        const revision = prev ? prev.revision + 1 : 0;
        if (prev) bus.emit("line_edited", { lineId, revision });
        bus.emit("pen_down", {});
        clock += 3000;
        bus.emit("pen_up", {});
        rows.set(step.row, { latex: step.latex, revision });
        bus.emit("line_committed", { lineId, row: step.row, latex: step.latex, revision, confirmed: true });
        if (step.check) {
          bus.emit("check_requested", { lineId, revision, source: "button" });
          let ctx = contextForProblem(script.problem.latex);
          for (const [r, l] of [...rows.entries()].sort((a, b) => a[0] - b[0])) if (r < step.row) ctx = applyLine(ctx, l.latex);
          const result = checkIbpLine(ctx, step.latex);
          const final = result.status === "verified" && classifyLine(step.latex) === "final";
          bus.emit("verdict", { lineId, revision, ...result, final });
        }
        break;
      }
      case "wait":
        for (let s = 0; s < step.seconds; s++) {
          clock += 1000;
          controller.tick();
        }
        break;
    }
    await record(i + 1, describe(step), step.expect ?? "silent", before);
  }
  controller.dispose();

  const turns = log.filter((e) => e.type === "tutor_spoke");
  return {
    name: script.name,
    policy: "gated",
    tutorTurns: turns.length,
    unwanted: outcomes.filter((o) => o.expect === "silent" && o.spoke.length > 0).length,
    missed: outcomes.filter((o) => o.expect === "speak" && o.spoke.length === 0).length,
    leaks: turns.filter((e) => e.payload.leak === true || leaksAnswer(String(e.payload.text), script.problem.forbidden)).length,
    outcomes,
  };
}

/**
 * The comparison: a plain chatbot with auto-responses answers every message
 * and every Check, and never offers help on a stall. Leaks aren't measured
 * offline, since they depend on a real model's wording.
 */
export function runPlain(script: BotScript): SessionResult {
  const outcomes: StepOutcome[] = [{ step: 0, description: "opens Practice", expect: "speak", spoke: ["(greeting)"] }];
  for (const [i, step] of script.steps.entries()) {
    const replies = step.kind === "say" || (step.kind === "write" && step.check) ? ["(reply)"] : [];
    outcomes.push({ step: i + 1, description: describe(step), expect: step.expect ?? "silent", spoke: replies });
  }
  return {
    name: script.name,
    policy: "plain",
    tutorTurns: outcomes.reduce((n, o) => n + o.spoke.length, 0),
    unwanted: outcomes.filter((o) => o.expect === "silent" && o.spoke.length > 0).length,
    missed: outcomes.filter((o) => o.expect === "speak" && o.spoke.length === 0).length,
    leaks: 0,
    outcomes,
  };
}
