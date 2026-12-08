import { VerdictStatus, type Mode, type SessionEvent, type Verdict } from "@/lib/contracts";
import type { LanguageId } from "@/lib/i18n/languages";
import type { SessionBus } from "@/lib/session/bus";
import type { Classification } from "./classifier";
import { buildReconnectSummary, buildTutorTurn, type GroundingSentence } from "./context";
import { decide, STALL_SECONDS, type GateDecision, type GateState, type SpeakPurpose, type Trigger } from "./gate";
import { isShowMarker, vettedHint } from "./hints";
import { leaksAnswer } from "./leak-check";

/**
 * Connects the Response Gate to the session bus.
 *
 * R2.1: listens to pad, checker, chat and voice events, keeps the GateState,
 * calls decide() for every trigger, and when the gate allows a reply, builds
 * the tutor turn, gets the reply, runs the leak check and publishes it.
 * R3.1: when a voice session is attached, permitted turns go to the voice
 * model instead of chat, and student activity stops tutor audio.
 * R4.1: opening line, one stall offer per problem, recap when solved, and the
 * practice-complete rule (2 problems solved with at most one hint each).
 * R4.2: concept questions carry the topic's sourced sentences; Test mode
 * keeps the gate closed.
 *
 * Everything it does is published as events, so a session can be replayed
 * and evaluated from its log.
 */

export interface TutorProblem {
  /** Stable ID for the problem; defaults to its LaTeX. */
  id?: string;
  latex: string;
  /** Final answer and corrected-line forms the tutor must never say (leak check). */
  forbidden: string[];
  /** Opening question used when the model can't be reached (code problems set their own). */
  opening?: string;
}

/** A voice session the controller can speak through (R3.1). */
export interface VoiceOutput {
  /** Sends a permitted turn to the voice model. Returns false if voice can't take it. */
  sendTurn(turn: string): boolean;
  stopAudio(): void;
}

export interface TutorControllerOptions {
  bus: SessionBus;
  problem: TutorProblem;
  /** Starting language; language_changed events change it afterwards (R5.1). */
  language: () => LanguageId;
  /** Calculus (handwriting pad) or algorithms (code editor, R6.1). */
  subject?: "calculus" | "algorithms";
  classify: (text: string) => Promise<Classification>;
  /** Sends a built tutor turn to the chat model and returns its reply. */
  reply: (turn: string) => Promise<string>;
  mode?: Mode;
  /** Sourced sentences from the topic summary (F2.2), used to answer concept questions (R4.2). */
  grounding?: () => GroundingSentence[];
  /** Problems needed for Practice to count as complete. */
  problemsToComplete?: number;
  now?: () => number;
}

/** How long after the last keystroke the student still counts as busy typing code. */
export const TYPING_BUSY_MS = 2000;

interface LineInfo {
  row: number;
  latex: string;
  revision: number;
  confirmed: boolean;
  /** Latest verdict status for the current revision, if checked. */
  status?: VerdictStatus;
  /** Was flagged at some point in this problem. */
  wasFlagged: boolean;
}

interface ProblemStats {
  problemId: string;
  hintsGiven: number;
  reasonCodes: string[];
  skills: string[];
  linesFixed: number[];
}

type SpokenMeta = { purpose: SpeakPurpose; hintLevel: number; lineId?: string };

export interface TutorController {
  readonly state: Readonly<GateState>;
  /** Publishes problem_started and the tutor's opening line. Call once when Practice opens. */
  start(): void;
  /** Moves to a new problem: clears lines, hint level and the stall offer. */
  nextProblem(problem: TutorProblem): void;
  /** Call about once a second; offers help once per problem after a 45-second stall. */
  tick(): void;
  /** Speak through this voice session from now on (null: back to chat). */
  attachVoice(voice: VoiceOutput | null): void;
  /** Voice reports a finished tutor caption; it is logged like a chat reply. */
  recordVoiceCaption(text: string): void;
  /** Voice reports when the tutor's audio starts and stops. */
  setTutorSpeaking(speaking: boolean): void;
  setMode(mode: Mode): void;
  /** Short context for a reconnected voice session: problem, confirmed lines, latest result. */
  summary(): string;
  /** Resolves when every reply started so far has been published (for tests). */
  idle(): Promise<void>;
  dispose(): void;
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const num = (v: unknown) => (typeof v === "number" ? v : undefined);

const HINT_PURPOSES: SpeakPurpose[] = ["question_about_line", "next_hint"];

export function createTutorController(opts: TutorControllerOptions): TutorController {
  const { bus } = opts;
  const now = opts.now ?? Date.now;
  const subject = opts.subject ?? "calculus";
  let language: LanguageId = opts.language();
  let penDown = false;
  let typingUntil = 0;
  const problemsToComplete = opts.problemsToComplete ?? 2;
  const state: GateState = {
    mode: opts.mode ?? "practice",
    studentBusy: false,
    studentSpeaking: false,
    tutorSpeaking: false,
    hintLevel: 0,
    stallOfferedThisProblem: false,
  };
  let problem = opts.problem;
  const lines = new Map<string, LineInfo>();
  let lastReasonCode: string | undefined;
  let lastVerdict: Verdict | undefined;
  let lastActivityAt = now();
  let stats = newStats(problem);
  const solved: ProblemStats[] = [];
  let practiceComplete = false;
  let voice: VoiceOutput | null = null;
  const voiceQueue: SpokenMeta[] = [];
  let pending: Promise<void>[] = [];

  function newStats(p: TutorProblem): ProblemStats {
    return { problemId: p.id ?? p.latex, hintsGiven: 0, reasonCodes: [], skills: [], linesFixed: [] };
  }

  function confirmedLines() {
    return [...lines.values()].filter((l) => l.confirmed).sort((a, b) => a.row - b.row);
  }

  function hasOpenLine() {
    return [...lines.values()].some((l) => l.status !== "verified");
  }

  function run(trigger: Trigger, studentSaid?: string): GateDecision {
    // Pen on the pad, or typing in the code editor in the last 2 seconds (R6.1).
    state.studentBusy = penDown || now() < typingUntil;
    const decision = decide(state, trigger);
    bus.emit("gate_decision", { trigger: trigger.kind, ...decision });
    act(decision, studentSaid);
    return decision;
  }

  function act(decision: GateDecision, studentSaid?: string) {
    switch (decision.action) {
      case "stop_audio":
        voice?.stopAudio();
        return;
      case "run_check": {
        const latest = [...lines.entries()].sort((a, b) => b[1].row - a[1].row)[0];
        if (latest) bus.emit("check_requested", { lineId: latest[0], revision: latest[1].revision, source: "spoken" });
        return;
      }
      case "speak":
        speak(decision, studentSaid);
        return;
      case "switch_language":
        // The app is English only, so a request for another language is ignored.
        return;
      default:
        // stay_silent, label_only, confirm_reading (the pad asks).
        return;
    }
  }

  function speak(decision: Extract<GateDecision, { action: "speak" }>, studentSaid?: string) {
    // The hint ladder only moves when a hint is actually given.
    if (HINT_PURPOSES.includes(decision.purpose)) {
      state.hintLevel = decision.hintLevel;
      stats.hintsGiven++;
    }
    if (decision.purpose === "offer_help") state.stallOfferedThisProblem = true;

    const hint = HINT_PURPOSES.includes(decision.purpose) || decision.purpose === "answer_question"
      ? vettedHint(lastReasonCode, decision.hintLevel, language)
      : undefined;
    const targetId = decision.lineId ?? lastVerdict?.lineId;
    const targetLine = targetId ? lines.get(targetId) : undefined;
    const verdict = lastVerdict && lastVerdict.lineId === targetId ? lastVerdict : undefined;

    if (isShowMarker(hint)) {
      bus.emit("hint_shown", { lineId: targetId, level: decision.hintLevel, reasonCode: lastReasonCode, show: "corrected_step" });
    }

    const turn = buildTutorTurn({
      problemLatex: problem.latex,
      confirmedLines: confirmedLines(),
      target: targetLine && verdict ? { line: targetLine, verdict } : undefined,
      vettedHint: hint,
      studentSaid,
      grounding: decision.purpose === "answer_question" ? opts.grounding?.() : undefined,
      language,
      decision,
    });
    const meta: SpokenMeta = { purpose: decision.purpose, hintLevel: decision.hintLevel, lineId: targetId };

    if (voice?.sendTurn(turn)) {
      voiceQueue.push(meta);
      return;
    }

    const job = opts
      .reply(turn)
      .then((text) => ({ text, fallback: false }))
      .catch(() => ({ text: fallbackReply(decision.purpose, targetLine?.row, subject, problem.opening), fallback: true }))
      .then(({ text, fallback }) => publishSpoken(text, meta, "chat", fallback));
    pending.push(job);
  }

  function publishSpoken(text: string, meta: Partial<SpokenMeta>, channel: "chat" | "voice", fallback = false) {
    bus.emit("tutor_spoke", { text, ...meta, leak: leaksAnswer(text, problem.forbidden), fallback, channel });
  }

  function onVerdict(p: Record<string, unknown>) {
    const lineId = str(p.lineId);
    const status = VerdictStatus.safeParse(p.status);
    if (!lineId || !status.success) return;
    const revision = num(p.revision) ?? 0;
    const line = lines.get(lineId);
    if (line && revision < line.revision) return; // stale result for an older revision

    const verdict: Verdict = { lineId, revision, status: status.data, reasonCode: str(p.reasonCode), skillId: str(p.skillId) };
    lastVerdict = verdict;
    if (line) {
      line.status = verdict.status;
      if (verdict.status === "needs-revision") line.wasFlagged = true;
      if (verdict.status === "verified" && line.wasFlagged && !stats.linesFixed.includes(line.row)) stats.linesFixed.push(line.row);
    }
    if (verdict.status === "needs-revision" && verdict.reasonCode) {
      if (!stats.reasonCodes.includes(verdict.reasonCode)) stats.reasonCodes.push(verdict.reasonCode);
      if (verdict.skillId && !stats.skills.includes(verdict.skillId)) stats.skills.push(verdict.skillId);
      if (verdict.reasonCode !== lastReasonCode) {
        lastReasonCode = verdict.reasonCode;
        state.hintLevel = 0;
      }
    }
    const readingConfirmed = typeof p.readingConfirmed === "boolean" ? p.readingConfirmed : (line?.confirmed ?? true);
    const trigger: Trigger = { kind: "check", lineId, readingConfirmed, verdict: verdict.status };
    run(trigger);

    // The checker marks the final answer line; verifying it solves the problem.
    if (verdict.status === "verified" && p.final === true) onSolved();
  }

  function onSolved() {
    if (solved.some((s) => s.problemId === stats.problemId)) return;
    solved.push(stats);
    bus.emit("problem_solved", { ...stats });
    run({ kind: "problem_solved" });

    const qualifying = solved.filter((s) => s.hintsGiven <= 1);
    if (!practiceComplete && qualifying.length >= problemsToComplete) {
      practiceComplete = true;
      bus.emit("practice_complete", {
        problems: solved.length,
        linesFixed: solved.reduce((n, s) => n + s.linesFixed.length, 0),
        skills: [...new Set(solved.flatMap((s) => s.skills))],
        hintsUsed: solved.reduce((n, s) => n + s.hintsGiven, 0),
      });
    }
  }

  async function onTranscript(p: Record<string, unknown>) {
    const text = str(p.text)?.trim();
    if (!text) return;
    const c = await opts.classify(text);
    run({ kind: "utterance", intent: c.intent, confidence: c.confidence, turnEnded: c.turnEnded }, text);
  }

  function activity(at: number) {
    lastActivityAt = Math.max(lastActivityAt, at);
  }

  function handle(event: SessionEvent) {
    const p = event.payload;
    switch (event.type) {
      case "pen_down":
        activity(event.at);
        penDown = true;
        run({ kind: "activity" });
        return;
      case "pen_up":
        activity(event.at);
        penDown = false;
        state.studentBusy = now() < typingUntil;
        return;
      case "typing":
        activity(event.at);
        typingUntil = event.at + TYPING_BUSY_MS;
        run({ kind: "activity" });
        return;
      case "language_changed": {
        const to = str(p.to);
        if (to === "en" || to === "es" || to === "fr") language = to;
        return;
      }
      case "speech_started":
        activity(event.at);
        state.studentSpeaking = true;
        run({ kind: "activity" });
        return;
      case "speech_stopped":
        activity(event.at);
        state.studentSpeaking = false;
        return;
      case "line_committed": {
        const id = str(p.lineId);
        if (!id) return;
        activity(event.at);
        const prev = lines.get(id);
        lines.set(id, {
          row: num(p.row) ?? prev?.row ?? lines.size + 1,
          latex: str(p.latex) ?? "",
          revision: num(p.revision) ?? prev?.revision ?? 0,
          confirmed: typeof p.confirmed === "boolean" ? p.confirmed : str(p.source) !== "ink",
          wasFlagged: prev?.wasFlagged ?? false,
        });
        return;
      }
      case "line_confirmed": {
        const line = lines.get(str(p.lineId) ?? "");
        if (line) {
          line.confirmed = true;
          if (str(p.latex)) line.latex = str(p.latex)!;
        }
        return;
      }
      case "line_edited": {
        activity(event.at);
        const line = lines.get(str(p.lineId) ?? "");
        if (line) {
          line.revision = num(p.revision) ?? line.revision + 1;
          line.confirmed = false;
          line.status = undefined;
        }
        return;
      }
      case "check_requested":
        activity(event.at);
        return;
      case "verdict":
        onVerdict(p);
        return;
      case "transcript_final":
        activity(event.at);
        pending.push(onTranscript(p));
        return;
      case "tutor_interrupted":
        state.tutorSpeaking = false;
        return;
      default:
        return;
    }
  }

  const unsubscribe = bus.subscribe("*", handle);

  return {
    state,

    start() {
      lastActivityAt = now();
      bus.emit("problem_started", { problemId: stats.problemId, latex: problem.latex });
      run({ kind: "session_start" });
    },

    nextProblem(next) {
      problem = next;
      lines.clear();
      lastReasonCode = undefined;
      lastVerdict = undefined;
      state.hintLevel = 0;
      state.stallOfferedThisProblem = false;
      stats = newStats(next);
      lastActivityAt = now();
      bus.emit("problem_started", { problemId: stats.problemId, latex: next.latex });
    },

    tick() {
      state.studentBusy = penDown || now() < typingUntil;
      const seconds = (now() - lastActivityAt) / 1000;
      // Only ask the gate when an offer is possible, so the log isn't flooded with "stay silent".
      if (seconds < STALL_SECONDS || state.stallOfferedThisProblem || !hasOpenLine()) return;
      if (state.studentBusy || state.studentSpeaking || state.tutorSpeaking || state.mode === "test") return;
      run({ kind: "stall", seconds, hasOpenLine: true });
    },

    attachVoice(v) {
      voice = v;
      voiceQueue.length = 0;
    },

    recordVoiceCaption(text) {
      publishSpoken(text, voiceQueue.shift() ?? {}, "voice");
    },

    setTutorSpeaking(speaking) {
      state.tutorSpeaking = speaking;
    },

    setMode(mode) {
      state.mode = mode;
      if (mode === "test") voice?.stopAudio();
    },

    summary() {
      return buildReconnectSummary({ problemLatex: problem.latex, confirmedLines: confirmedLines(), lastVerdict, hintLevel: state.hintLevel });
    },

    async idle() {
      while (pending.length) {
        const batch = pending;
        pending = [];
        await Promise.all(batch);
      }
    },

    dispose: unsubscribe,
  };
}

/** Used when the tutor model can't be reached: plain, safe, and never a hint beyond pointing at the line. */
export function fallbackReply(purpose: string, row?: number, subject: "calculus" | "algorithms" = "calculus", opening?: string): string {
  const line = subject === "algorithms" ? "the failing test" : row ? `line ${row}` : "your last line";
  switch (purpose) {
    case "opening":
      return opening ?? (subject === "algorithms" ? "Where will you start: building the heap, or the extract loop?" : "Which part will you call u?");
    case "question_about_line":
    case "next_hint":
      return `Take another look at ${line}. What would you check first?`;
    case "ask_to_finish_line":
      return `Finish ${line}, then check it again.`;
    case "decline_and_offer_hint":
      return "I can't give you the answer, but I can give you a hint. Want one?";
    case "offer_replay":
      return "This one is tricky. Want to replay that part of the lesson?";
    case "redirect":
      return "Let's get back to the problem.";
    case "offer_help":
      return `Want me to look at ${line}?`;
    case "recap":
      return "Nicely done. Another problem, or the Test?";
    default:
      return "I can't answer that right now. Keep going, and check a line when you're ready.";
  }
}
