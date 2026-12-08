"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MathPad } from "@/components/pad/MathPad";
import { Tex } from "@/components/pad/Tex";
import { StudyLoading } from "@/components/ui/Shell";
import type { EvaluationResult } from "@/lib/evaluator/feedback";
import type { PadController, PadRow } from "@/lib/pad/pad-controller";
import { DEFAULT_TEST_LEVEL, TEST_LEVEL_INFO, TEST_LEVELS, type Method, type QuestionAnswer, type TestLevel } from "@/lib/scoring/ibp-test";
import { useSession } from "@/lib/session/use-session";
import type { TopicAttempts } from "@/lib/study/plan";
import { saveAttempt, saveTeachBack } from "@/lib/study/store";
import { teachBackReply } from "@/lib/study/warmup";
import { ResultView } from "./ResultView";

/**
 * Integration-by-parts Test (F3.2). Teach-back first (skippable), then a
 * choice of level (Easy, Medium or Hard), then fresh questions on the pad
 * with the tutor and hints off and no per-line labels; then a review of how
 * every line was read, so a misread is caught before submitting. The set can
 * be downloaded as a printable PDF. Scoring happens on the server; first and
 * latest attempts are kept.
 */
type PublicQuestion = { id: string; kind: "ibp"; role: string; latex: string } | { id: string; kind: "which-method"; latex: string; choices: Method[] };
interface LoadedSet {
  seed: number;
  level: TestLevel;
  set: { id: string; questions: PublicQuestion[] };
}

const TOPIC_ID = "integration-by-parts";

export function TestRunner({ topicName, courseName }: { topicName: string; courseName: string }) {
  const [stage, setStage] = useState<"teach-back" | "choose-level" | "loading" | "test" | "error">("teach-back");
  const [level, setLevel] = useState<TestLevel>(DEFAULT_TEST_LEVEL);
  const [loaded, setLoaded] = useState<LoadedSet | null>(null);
  const [round, setRound] = useState(0);

  const start = useCallback(async (chosen: TestLevel) => {
    setStage("loading");
    try {
      const r = await fetch("/api/test-set", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ level: chosen }) });
      if (!r.ok) throw new Error();
      setLoaded(await r.json());
      setRound((n) => n + 1);
      setStage("test");
    } catch {
      setStage("error");
    }
  }, []);
  const chooseLevel = useCallback(() => setStage("choose-level"), []);

  if (stage === "teach-back") return <TeachBack onDone={chooseLevel} />;
  if (stage === "choose-level") return <LevelPicker level={level} onChange={setLevel} onStart={() => start(level)} />;
  if (stage === "loading") return <StudyLoading>Making a fresh {TEST_LEVEL_INFO[level].label} Test…</StudyLoading>;
  if (stage === "error" || !loaded)
    return (
      <p className="text-sm">
        The Test couldn&apos;t be loaded.{" "}
        <button type="button" className="underline" onClick={() => start(level)}>
          Try again
        </button>
      </p>
    );
  return (
    <section aria-label={`${topicName} test, ${courseName}`}>
      <TestSheet key={`${loaded.seed}-${round}`} loaded={loaded} onRetake={chooseLevel} />
    </section>
  );
}

function LevelPicker({ level, onChange, onStart }: { level: TestLevel; onChange: (level: TestLevel) => void; onStart: () => void }) {
  return (
    <section aria-labelledby="choose-level" className="study-surface p-5">
      <h2 id="choose-level" className="mb-1 text-base font-semibold">
        Choose a level
      </h2>
      <p className="mb-4 text-sm text-muted">Every level is marked the same way, one point per step. You can download any Test as a PDF once it starts.</p>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="sr-only">Test level</legend>
        {TEST_LEVELS.map((id) => {
          const info = TEST_LEVEL_INFO[id];
          const selected = level === id;
          return (
            <label
              key={id}
              data-level={id}
              className={`flex cursor-pointer flex-col gap-1 rounded-lg border-2 p-4 text-sm ${selected ? "border-primary bg-verified-bg" : "border-line hover:border-muted"}`}
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="test-level" value={id} checked={selected} onChange={() => onChange(id)} />
                <span className="text-base font-semibold">{info.label}</span>
                <span className="ml-auto text-xs text-muted">{info.questions} questions</span>
              </span>
              <span className="text-muted">{info.summary}</span>
            </label>
          );
        })}
      </fieldset>
      <button type="button" className="mt-4 min-h-11 rounded-md bg-primary px-4 text-on-primary" onClick={onStart}>
        Start the {TEST_LEVEL_INFO[level].label} Test
      </button>
    </section>
  );
}

function TeachBack({ onDone }: { onDone: () => void }) {
  const [text, setText] = useState("");
  const [reply, setReply] = useState<ReturnType<typeof teachBackReply> | null>(null);

  return (
    <section aria-labelledby="teach-back" className="study-surface p-5">
      <h2 id="teach-back" className="mb-1 text-base font-semibold">
        Before the Test: explain it in one sentence
      </h2>
      <p className="mb-3 text-sm text-muted">How does integration by parts work? This isn&apos;t scored. During the Test the tutor and hints are off.</p>
      {reply ? (
        <div className="space-y-2 text-sm">
          {reply.covered.length > 0 && <p>You covered: {reply.covered.join("; ")}.</p>}
          {reply.missing.length > 0 && <p className="text-muted">Worth remembering too: {reply.missing.join("; ")}.</p>}
          <button type="button" className="min-h-11 rounded-md bg-primary px-4 text-on-primary" onClick={onDone}>
            Choose a level
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveTeachBack(TOPIC_ID, text);
            setReply(teachBackReply(text));
          }}
          className="space-y-2"
        >
          <label htmlFor="teach-back-text" className="sr-only">
            Your sentence
          </label>
          <textarea id="teach-back-text" value={text} onChange={(e) => setText(e.target.value)} rows={2} className="w-full rounded-md border border-line p-2 text-sm" />
          <div className="flex gap-2">
            <button disabled={!text.trim()} className="min-h-11 rounded-md bg-ink px-4 text-sm text-paper disabled:opacity-50">
              Done
            </button>
            <button
              type="button"
              className="min-h-11 px-3 text-sm text-muted underline"
              onClick={() => {
                void saveTeachBack(TOPIC_ID, null);
                onDone();
              }}
            >
              Skip to the Test
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

const noop = () => () => {};
const NO_ROWS: PadRow[] = [];

function usePadRows(pad: PadController | undefined): PadRow[] {
  return useSyncExternalStore(pad?.subscribe ?? noop, pad?.getRows ?? (() => NO_ROWS), () => NO_ROWS);
}

/** Re-renders when any pad changes. */
function usePadsChanged(pads: Record<string, PadController>) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const offs = Object.values(pads).map((p) => p.subscribe(() => setTick((t) => t + 1)));
    return () => offs.forEach((off) => off());
  }, [pads]);
}

function TestSheet({ loaded, onRetake }: { loaded: LoadedSet; onRetake: () => void }) {
  const { bus } = useSession(`test-${loaded.seed}`);
  const [pads, setPads] = useState<Record<string, PadController>>({});
  const [methods, setMethods] = useState<Record<string, Method>>({});
  const [phase, setPhase] = useState<"answering" | "review" | "submitting" | "done">("answering");
  const [result, setResult] = useState<{ evaluation: EvaluationResult; attempts: TopicAttempts } | null>(null);
  const [error, setError] = useState("");
  const reviewRef = useRef<HTMLElement>(null);
  const levelLabel = TEST_LEVEL_INFO[loaded.level].label;

  const onReady = useCallback((id: string, pad: PadController) => setPads((p) => (p[id] === pad ? p : { ...p, [id]: pad })), []);

  useEffect(() => {
    if (phase === "review") reviewRef.current?.focus();
  }, [phase]);

  const submit = async () => {
    setPhase("submitting");
    setError("");
    const answers: Record<string, QuestionAnswer> = {};
    for (const q of loaded.set.questions) {
      if (q.kind === "ibp" && pads[q.id]) answers[q.id] = { lines: pads[q.id].answerLines() };
      if (q.kind === "which-method" && methods[q.id]) answers[q.id] = { method: methods[q.id] };
    }
    try {
      const r = await fetch("/api/evaluate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: loaded.seed, level: loaded.level, answers }) });
      if (!r.ok) throw new Error();
      const evaluation = (await r.json()) as EvaluationResult;
      const attempts = await saveAttempt(TOPIC_ID, {
        at: new Date().toISOString(),
        seed: loaded.seed,
        level: loaded.level,
        earned: evaluation.score.earned,
        possible: evaluation.score.possible,
        questions: loaded.set.questions.length,
        bySkill: evaluation.score.bySkill,
      });
      setResult({ evaluation, attempts });
      setPhase("done");
    } catch {
      setError("The Test couldn't be scored. Your answers are still here; try again.");
      setPhase("review");
    }
  };

  if (phase === "done" && result) {
    const lines = Object.fromEntries(Object.values(pads).flatMap((p) => p.getRows().map((r) => [r.id, r.latex])));
    return <ResultView evaluation={result.evaluation} attempts={result.attempts} level={loaded.level} lines={lines} onRetake={onRetake} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-verified-bg px-3 py-1 text-sm font-semibold text-verified" data-testid="test-level">
          {levelLabel}
        </span>
        <p className="flex-1 text-sm text-muted">
          {loaded.set.questions.length} questions. One step per line. The tutor and hints are off; nothing is marked until you submit.
        </p>
      </div>
      {phase !== "answering" && (
        <ReviewPanel ref={reviewRef} questions={loaded.set.questions} pads={pads} methods={methods} busy={phase === "submitting"} error={error} onBack={() => setPhase("answering")} onSubmit={submit} />
      )}
      <ol className="space-y-8">
        {loaded.set.questions.map((q, i) => (
          <li key={q.id} id={`question-${q.id}`} className="space-y-2">
            <h2 className="text-lg font-semibold">
              Question {i + 1}: {q.kind === "which-method" ? "Which method fits?" : "Find"} <Tex latex={q.latex} />
            </h2>
            {q.kind === "ibp" ? (
              <MathPad bus={bus} problemLatex={q.latex} mode="test" idPrefix={q.id} rows={q.role === "two-rounds" ? 8 : 6} onReady={(pad) => onReady(q.id, pad)} />
            ) : (
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">Choose a method</legend>
                {q.choices.map((c) => (
                  <label key={c} className={`flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm ${methods[q.id] === c ? "border-primary" : "border-line"}`}>
                    <input type="radio" name={q.id} checked={methods[q.id] === c} onChange={() => setMethods({ ...methods, [q.id]: c })} />
                    {c === "u-substitution" ? "u-substitution" : "Integration by parts"}
                  </label>
                ))}
              </fieldset>
            )}
          </li>
        ))}
      </ol>
      {phase === "answering" && (
        <button
          type="button"
          className="min-h-11 rounded-md bg-primary px-4 text-on-primary"
          onClick={() => {
            setPhase("review");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          Review before submitting
        </button>
      )}
    </div>
  );
}

function ReviewPanel({
  ref,
  questions,
  pads,
  methods,
  busy,
  error,
  onBack,
  onSubmit,
}: {
  ref: React.Ref<HTMLElement>;
  questions: PublicQuestion[];
  pads: Record<string, PadController>;
  methods: Record<string, Method>;
  busy: boolean;
  error: string;
  onBack: () => void;
  onSubmit: () => void;
}) {
  usePadsChanged(pads);
  const unconfirmed = questions.flatMap((q) => (q.kind === "ibp" ? (pads[q.id]?.getRows() ?? []).filter((r) => r.latex && !r.confirmed) : []));
  return (
    <section ref={ref} tabIndex={-1} aria-labelledby="review" className="rounded-xl border-2 border-primary bg-surface p-5 outline-none">
      <h2 id="review" className="mb-1 text-base font-semibold">
        Check how each line was read
      </h2>
      <p className="mb-4 text-sm text-muted">Only what&apos;s shown here is marked. If a handwritten line was misread, fix it on the pad below.</p>
      <ol className="space-y-4">
        {questions.map((q, i) => (
          <li key={q.id}>
            <p className="mb-1 text-sm font-medium">Question {i + 1}</p>
            {q.kind === "ibp" ? <ReviewLines pad={pads[q.id]} questionId={q.id} /> : <p className="text-sm">{methods[q.id] ? (methods[q.id] === "u-substitution" ? "u-substitution" : "Integration by parts") : <span className="text-revise">No answer chosen</span>}</p>}
          </li>
        ))}
      </ol>
      {unconfirmed.length > 0 && (
        <p className="mt-4 text-sm text-revise">
          {unconfirmed.length} handwritten line{unconfirmed.length === 1 ? " isn't" : "s aren't"} confirmed yet. Confirm or fix {unconfirmed.length === 1 ? "it" : "them"}, or {unconfirmed.length === 1 ? "it" : "they"} won&apos;t be marked.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" disabled={busy} onClick={onSubmit} className="min-h-11 rounded-md bg-primary px-4 text-on-primary disabled:opacity-60">
          {busy ? "Marking…" : "Submit the Test"}
        </button>
        <button type="button" disabled={busy} onClick={onBack} className="min-h-11 rounded-md border border-line px-4 text-sm">
          Keep working
        </button>
      </div>
    </section>
  );
}

function ReviewLines({ pad, questionId }: { pad?: PadController; questionId: string }) {
  const rows = usePadRows(pad).filter((r) => r.latex);
  if (!rows.length) return <p className="text-sm text-revise">No lines written</p>;
  return (
    <ul className="space-y-1">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm" data-line={r.id}>
          <span className="w-14 text-xs text-muted">Line {r.row}</span>
          <Tex latex={r.latex} />
          <a className="min-h-11 px-2 text-xs leading-[2.75rem] underline" href={`#question-${questionId}`}>
            Edit
          </a>
        </li>
      ))}
    </ul>
  );
}
