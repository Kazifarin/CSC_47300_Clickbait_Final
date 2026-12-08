"use client";

import { Tex } from "@/components/pad/Tex";
import { useStudyLanguage } from "@/lib/i18n/study-language";
import type { StorySummary as Summary } from "@/lib/lesson/story";

/** The written summary under a story video, in the study language. */
const MISTAKE = { en: "Watch out", es: "Cuidado", fr: "Attention" };
const TRY = { en: "Try it", es: "Pruébalo", fr: "À toi" };

export function StorySummary({ summary }: { summary: Summary }) {
  const language = useStudyLanguage() ?? "en";
  return (
    <section aria-labelledby="story-summary" className="study-surface p-5" lang={language}>
      <h2 id="story-summary" className="mb-2 text-lg font-semibold">
        {summary.heading[language]}
      </h2>
      <p className="mb-4 text-base leading-relaxed">{summary.intro[language]}</p>
      <ol className="mb-4 grid gap-3 sm:grid-cols-2">
        {summary.steps.map((step, i) => (
          <li key={i} className="rounded-lg border border-line bg-surface p-3">
            <p className="mb-1 font-semibold">
              <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs text-on-primary">{i + 1}</span>
              {step.title[language]}
            </p>
            <p className="text-sm text-muted">{step.body[language]}</p>
          </li>
        ))}
      </ol>
      {summary.keyLatex && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-verified-bg p-3">
          <span className="text-sm font-semibold text-verified">{summary.keyLabel[language]}</span>
          <Tex latex={summary.keyLatex} className="text-lg" />
        </div>
      )}
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <p className="rounded-lg bg-revise-bg p-3 text-revise">
          <strong className="mr-1">{MISTAKE[language]}:</strong>
          {summary.mistake[language]}
        </p>
        <p className="rounded-lg border border-line bg-surface p-3">
          <strong className="mr-1">{TRY[language]}:</strong>
          {summary.tryIt[language]}
        </p>
      </div>
    </section>
  );
}
