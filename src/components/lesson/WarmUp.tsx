"use client";

import { useEffect, useState } from "react";
import { Tex } from "@/components/pad/Tex";
import { loadWarmUp, saveWarmUp, type WarmUpRecord } from "@/lib/study/store";
import { IBP_WARMUP, scoreWarmUp } from "@/lib/study/warmup";

/** Warm-up (F5.2): two prerequisite questions before the lesson. Skippable; not scored. */
export function WarmUp({ topicId }: { topicId: string }) {
  const [record, setRecord] = useState<WarmUpRecord | null | undefined>(undefined);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    loadWarmUp(topicId).then((r) => setRecord(r ?? null));
  }, [topicId]);

  if (record === undefined) return null;
  if (record && !checked) {
    return (
      <p className="text-sm text-muted">
        Warm-up {"skipped" in record ? "skipped" : `done: ${record.correct} of ${record.total}`}.{" "}
        <button type="button" className="underline" onClick={() => setRecord(null)}>
          Do it again
        </button>
      </p>
    );
  }

  const result = scoreWarmUp(answers);
  const finish = (r: WarmUpRecord) => {
    void saveWarmUp(topicId, r);
    setRecord(r);
    setChecked(false);
    setAnswers({});
  };

  return (
    <section aria-labelledby="warmup" className="rounded-xl border border-line bg-white p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="warmup" className="text-base font-semibold">
          Warm-up: two quick checks
        </h2>
        {!checked && (
          <button type="button" className="min-h-11 px-2 text-sm text-muted underline" onClick={() => finish({ skipped: true })}>
            Skip
          </button>
        )}
      </div>
      <ol className="space-y-4">
        {IBP_WARMUP.map((q, qi) => {
          const missed = checked && answers[q.id] !== q.answer;
          return (
            <li key={q.id}>
              <fieldset>
                <legend className="mb-2 text-sm">
                  {qi + 1}. {q.prompt} <Tex latex={q.promptLatex} />
                </legend>
                <div className="flex flex-wrap gap-2">
                  {q.choices.map((c, ci) => (
                    <label key={ci} className={`flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm ${answers[q.id] === ci ? "border-primary" : "border-line"}`}>
                      <input type="radio" name={q.id} checked={answers[q.id] === ci} disabled={checked} onChange={() => setAnswers({ ...answers, [q.id]: ci })} />
                      {/^[A-Z]/.test(c) ? c : <Tex latex={c} />}
                    </label>
                  ))}
                </div>
                {checked && (
                  <p className={`mt-2 text-sm ${missed ? "text-amber-900" : "text-emerald-800"}`}>
                    {missed ? `✗ ${q.refresher}` : "✓ Right."}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="mt-4">
        {checked ? (
          <button type="button" className="min-h-11 rounded-md bg-ink px-4 text-sm text-white" onClick={() => finish({ correct: result.correct, total: result.total })}>
            {result.correct === result.total ? "Start the lesson" : "Got it, start the lesson"}
          </button>
        ) : (
          <button type="button" className="min-h-11 rounded-md bg-ink px-4 text-sm text-white" onClick={() => setChecked(true)}>
            Check
          </button>
        )}
      </div>
    </section>
  );
}
