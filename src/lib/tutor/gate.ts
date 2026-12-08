import type { Mode, VerdictStatus } from "@/lib/contracts";

/**
 * Response Gate, ported in spirit from Master Leeter: the app, not the voice
 * model, decides when the tutor may speak. Turn detection never grants
 * permission to speak on its own. Pure function so it can be unit-tested and
 * replayed from the event log.
 */

export const STALL_SECONDS = 45;
export const MIN_INTENT_CONFIDENCE = 0.6;
export const MAX_HINT_LEVEL = 3;

export type HintLevel = 0 | 1 | 2 | 3;

export const INTENTS = [
  "question_to_tutor",
  "thinking_aloud",
  "self_correction",
  "hint_request",
  "answer_request",
  "check_request",
  "frustration",
  "off_topic",
  "language_change",
] as const;

export type Intent = (typeof INTENTS)[number];

export type Trigger =
  | { kind: "check"; lineId: string; readingConfirmed: boolean; verdict?: VerdictStatus }
  | { kind: "utterance"; intent: Intent; confidence: number; turnEnded: boolean }
  | { kind: "stall"; seconds: number; hasOpenLine: boolean }
  | { kind: "activity" }
  | { kind: "problem_solved" }
  | { kind: "session_start" };

export interface GateState {
  mode: Mode;
  /** Pen on the pad (Calc II) or typing in the editor (Algorithms). */
  studentBusy: boolean;
  studentSpeaking: boolean;
  tutorSpeaking: boolean;
  hintLevel: HintLevel;
  stallOfferedThisProblem: boolean;
}

export type SpeakPurpose =
  | "opening"
  | "question_about_line"
  | "ask_to_finish_line"
  | "answer_question"
  | "next_hint"
  | "decline_and_offer_hint"
  | "offer_replay"
  | "redirect"
  | "offer_help"
  | "recap";

export type GateDecision =
  | { action: "stay_silent"; reason: string }
  | { action: "stop_audio" }
  | { action: "label_only" }
  | { action: "confirm_reading"; lineId: string }
  | { action: "run_check" }
  | { action: "switch_language" }
  | { action: "speak"; purpose: SpeakPurpose; hintLevel: HintLevel; lineId?: string };

const nextLevel = (level: HintLevel): HintLevel =>
  Math.min(MAX_HINT_LEVEL, level + 1) as HintLevel;

export function decide(state: GateState, trigger: Trigger): GateDecision {
  if (state.mode === "test") return { action: "stay_silent", reason: "test_mode" };

  if (trigger.kind === "activity") {
    return state.tutorSpeaking
      ? { action: "stop_audio" }
      : { action: "stay_silent", reason: "student_active" };
  }

  if (state.studentBusy || state.studentSpeaking) {
    return { action: "stay_silent", reason: "student_busy" };
  }

  switch (trigger.kind) {
    case "check": {
      if (!trigger.readingConfirmed || trigger.verdict === "cant-read") {
        return { action: "confirm_reading", lineId: trigger.lineId };
      }
      switch (trigger.verdict) {
        case "verified":
          return { action: "label_only" };
        case "needs-revision":
          return {
            action: "speak",
            purpose: "question_about_line",
            hintLevel: Math.max(1, state.hintLevel) as HintLevel,
            lineId: trigger.lineId,
          };
        case "incomplete":
          return { action: "speak", purpose: "ask_to_finish_line", hintLevel: state.hintLevel, lineId: trigger.lineId };
        default:
          return { action: "label_only" };
      }
    }

    case "utterance": {
      if (!trigger.turnEnded) return { action: "stay_silent", reason: "turn_not_ended" };
      if (trigger.confidence < MIN_INTENT_CONFIDENCE) {
        return { action: "stay_silent", reason: "low_confidence" };
      }
      switch (trigger.intent) {
        case "thinking_aloud":
        case "self_correction":
          return { action: "stay_silent", reason: trigger.intent };
        case "check_request":
          return { action: "run_check" };
        case "language_change":
          return { action: "switch_language" };
        case "question_to_tutor":
          return { action: "speak", purpose: "answer_question", hintLevel: state.hintLevel };
        case "hint_request":
          return { action: "speak", purpose: "next_hint", hintLevel: nextLevel(state.hintLevel) };
        case "answer_request":
          return { action: "speak", purpose: "decline_and_offer_hint", hintLevel: state.hintLevel };
        case "frustration":
          return { action: "speak", purpose: "offer_replay", hintLevel: state.hintLevel };
        case "off_topic":
          return { action: "speak", purpose: "redirect", hintLevel: state.hintLevel };
      }
      return { action: "stay_silent", reason: "unknown_intent" };
    }

    case "stall": {
      if (trigger.seconds >= STALL_SECONDS && trigger.hasOpenLine && !state.stallOfferedThisProblem) {
        return { action: "speak", purpose: "offer_help", hintLevel: state.hintLevel };
      }
      return { action: "stay_silent", reason: "stall_not_eligible" };
    }

    case "problem_solved":
      return { action: "speak", purpose: "recap", hintLevel: state.hintLevel };

    case "session_start":
      return { action: "speak", purpose: "opening", hintLevel: 0 };
  }
}
