import { z } from "zod";

/** One ruled line on the pad (or one typed line). */
export const Line = z.object({
  id: z.string(),
  row: z.number().int().positive(),
  /** Bumped on every edit; verdicts are tied to a revision so stale ones are discarded. */
  revision: z.number().int().nonnegative(),
  source: z.enum(["ink", "typed"]),
  latex: z.string(),
  /** Recognition confidence 0..1 (typed lines are 1). */
  confidence: z.number().min(0).max(1),
  confirmed: z.boolean(),
  /** Raw strokes kept so a line can be re-read and shown in the score report. */
  strokes: z.array(z.array(z.tuple([z.number(), z.number(), z.number()]))).optional(),
});

export const VerdictStatus = z.enum(["verified", "needs-revision", "incomplete", "cant-read", "unsupported"]);

export const Verdict = z.object({
  lineId: z.string(),
  revision: z.number().int().nonnegative(),
  status: VerdictStatus,
  /** Machine reason, e.g. "ibp_sign" or "heap_child_index". Maps to vetted hint text. */
  reasonCode: z.string().optional(),
  skillId: z.string().optional(),
});

export const RubricItem = z.object({
  questionId: z.string(),
  skillId: z.string(),
  points: z.number().nonnegative(),
  earned: z.number().nonnegative(),
  /** The verdict or test result that justifies the points. Never a model's opinion. */
  evidence: z.string(),
});

export const Mode = z.enum(["practice", "test"]);

/** Append-only event log entry: the evidence base for feedback, replay and "what changed". */
export const SessionEvent = z.object({
  at: z.number(),
  sessionId: z.string(),
  type: z.enum([
    "session_started",
    "pen_down",
    "pen_up",
    "typing",
    "line_committed",
    "line_confirmed",
    "line_edited",
    "check_requested",
    "verdict",
    "transcript_final",
    "speech_started",
    "speech_stopped",
    "gate_decision",
    "tutor_spoke",
    "tutor_interrupted",
    "hint_shown",
    "language_changed",
    "tests_run",
    "test_submitted",
    "problem_started",
    "problem_solved",
    "practice_complete",
  ]),
  payload: z.record(z.string(), z.unknown()),
});

export type Line = z.infer<typeof Line>;
export type VerdictStatus = z.infer<typeof VerdictStatus>;
export type Verdict = z.infer<typeof Verdict>;
export type RubricItem = z.infer<typeof RubricItem>;
export type Mode = z.infer<typeof Mode>;
export type SessionEvent = z.infer<typeof SessionEvent>;
export type SessionEventType = SessionEvent["type"];
