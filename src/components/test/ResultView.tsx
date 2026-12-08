"use client";

import Link from "next/link";
import { Tex } from "@/components/pad/Tex";
import skills from "@/content/calc2/integration-by-parts/skills.json";
import type { EvaluationResult } from "@/lib/evaluator/feedback";
import { DEFAULT_TEST_LEVEL, TEST_LEVEL_INFO, type TestLevel } from "@/lib/scoring/ibp-test";
import { NEEDS_REVIEW_BELOW, scoreOf, type TopicAttempts } from "@/lib/study/plan";
import { resultLinks } from "@/lib/study/result-links";

const SKILL_NAME = new Map(skills.skills.map((s) => [s.id, s.name]));
/**
 * Result (F4.1): the score, the breakdown by skill, one sentence on what to
 * fix with the lines it points at, and three ways on: Replay that step, Try
 * one problem, Retake. The first attempt stays beside the latest.
 */
export function ResultView({
  evaluation,
  attempts,
  level = DEFAULT_TEST_LEVEL,
  lines,
  onRetake,
}: {
  evaluation: EvaluationResult;
  attempts: TopicAttempts;
  level?: TestLevel;
  lines: Record<string, string>;
  onRetake: () => void;
}) {
  const { score, feedback } = evaluation;
  const pct = Math.round((score.earned / Math.max(1, score.possible)) * 100);
  const links = resultLinks(evaluation);
  const skillsShown = skills.skills.filter((s) => score.bySkill[s.id]);

  return (
    <div className="study-enter space-y-4">
      <section aria-labelledby="result" className="study-surface p-5">
        <h2 id="result" className="text-base font-semibold">
          Your result: {TEST_LEVEL_INFO[level].label} Test
        </h2>
        <p className="mt-1 text-4xl font-semibold">
          {score.earned} <span className="text-xl text-muted">of {score.possible} points ({pct}%)</span>
        </p>
        {attempts.count > 1 && (
          <p className="mt-1 text-sm text-muted">
            First attempt: {Math.round(scoreOf(attempts.first) * 100)}% ({TEST_LEVEL_INFO[attempts.first.level ?? DEFAULT_TEST_LEVEL].label}). This is attempt {attempts.count}.
          </p>
        )}
        <p className="mt-4 text-base" data-testid="feedback">
          {feedback.sentence}
        </p>
        {feedback.lineIds.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {feedback.lineIds.map((id) => (
              <li key={id} className="rounded-md bg-amber-50 px-2 py-1">
                <span className="mr-2 text-xs text-muted">Your line</span>
                <Tex latex={lines[id] ?? ""} />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={links.replay} className="study-action">
            Replay that step
          </Link>
          <Link href={links.tryOne} className="flex min-h-11 items-center rounded-md border border-line px-4 text-sm">
            Try one problem
          </Link>
          <button type="button" onClick={onRetake} className="min-h-11 rounded-md border border-line px-4 text-sm">
            Retake or change level
          </button>
        </div>
      </section>
      <section aria-labelledby="by-skill" className="study-surface p-5">
        <h2 id="by-skill" className="mb-3 text-base font-semibold">
          By skill
        </h2>
        <ul className="space-y-2">
          {skillsShown.map((s) => {
            const b = score.bySkill[s.id];
            const share = b.earned / Math.max(1, b.possible);
            return (
              <li key={s.id} className="text-sm" data-skill={s.id}>
                <div className="flex justify-between gap-2">
                  <span>{SKILL_NAME.get(s.id)}</span>
                  <span className={share < NEEDS_REVIEW_BELOW ? "text-amber-900" : "text-muted"}>
                    {b.earned} of {b.possible}
                  </span>
                </div>
                <div className="coverage-meter mt-1" aria-hidden="true">
                  <span style={{ width: `${share * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
