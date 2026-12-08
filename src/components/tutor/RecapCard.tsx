"use client";

import skills from "@/content/calc2/integration-by-parts/skills.json";

const SKILL_NAMES = new Map(skills.skills.map((s) => [s.id, s.name]));

/**
 * Shown when Practice is complete (R4.1): 2 problems solved with at most one
 * hint each. Practice mistakes never count toward a score.
 */
export function RecapCard({
  payload,
  onAction,
}: {
  payload: Record<string, unknown>;
  onAction?: (action: "next-problem" | "start-test" | "replay-lesson") => void;
}) {
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  const skillIds = Array.isArray(payload.skills) ? payload.skills.filter((s): s is string => typeof s === "string") : [];

  return (
    <section className="mb-3 rounded-lg border border-verified bg-verified-bg p-3 text-sm" aria-label="Practice complete">
      <h3 className="mb-1 font-semibold text-verified">Practice complete</h3>
      <ul className="mb-2 space-y-0.5">
        <li>Problems solved: {n(payload.problems)}</li>
        <li>Lines fixed: {n(payload.linesFixed)}</li>
        <li>Hints used: {n(payload.hintsUsed)}</li>
        <li>Skills practised: {skillIds.length ? skillIds.map((id) => SKILL_NAMES.get(id) ?? id).join(", ") : "none flagged"}</li>
      </ul>
      {onAction && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onAction("next-problem")} className="rounded-lg border border-line bg-surface px-3 py-1.5">
            Next problem
          </button>
          <button type="button" onClick={() => onAction("start-test")} className="rounded-lg bg-primary px-3 py-1.5 text-on-primary">
            Start Test
          </button>
          <button type="button" onClick={() => onAction("replay-lesson")} className="rounded-lg border border-line bg-surface px-3 py-1.5">
            Replay lesson
          </button>
        </div>
      )}
    </section>
  );
}
