"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BUILT_HOME } from "@/components/map/CourseMapView";
import type { Course } from "@/lib/contracts";
import { applyEdits, dailyPlan, NO_EDITS, scoreOf, standing, type CourseEdits, type TopicAttempts } from "@/lib/study/plan";
import { loadAttempts, loadCourse, loadEdits, saveEdits } from "@/lib/study/store";

interface Loaded {
  courses: Course[];
  edits: Record<string, CourseEdits>;
  attempts: Record<string, TopicAttempts | undefined>;
  today: string;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Study plan (F4.2). Coverage (topics tested out of those on the exam) is
 * shown apart from tested performance, and each score says how many
 * questions it rests on. One readiness number appears only once every
 * exam topic has been tested. With an exam date, a day-by-day plan.
 */
export function Dashboard({ samples }: { samples: Course[] }) {
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const mine = await loadCourse("mine");
      const courses = mine ? [mine, ...samples] : samples;
      const edits = Object.fromEntries(await Promise.all(courses.map(async (c) => [c.id, await loadEdits(c.id)] as const)));
      const ids = [...new Set(courses.flatMap((c) => c.units.flatMap((u) => u.topics.filter((t) => t.built).map((t) => t.id))))];
      const attempts = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadAttempts(id)] as const)));
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      if (live) setData({ courses, edits, attempts, today });
    })();
    return () => {
      live = false;
    };
  }, [samples]);

  if (!data) return <p className="text-sm text-muted">Loading your progress…</p>;
  return (
    <div className="space-y-8">
      {data.courses.map((c) => (
        <CoursePlan
          key={c.id}
          base={c}
          edits={data.edits[c.id] ?? NO_EDITS}
          attempts={data.attempts}
          today={data.today}
          onEdits={(e) => {
            setData({ ...data, edits: { ...data.edits, [c.id]: e } });
            void saveEdits(c.id, e);
          }}
        />
      ))}
    </div>
  );
}

function CoursePlan({
  base,
  edits,
  attempts,
  today,
  onEdits,
}: {
  base: Course;
  edits: CourseEdits;
  attempts: Record<string, TopicAttempts | undefined>;
  today: string;
  onEdits: (e: CourseEdits) => void;
}) {
  const course = useMemo(() => applyEdits(base, edits), [base, edits]);
  const s = useMemo(() => standing(course, attempts), [course, attempts]);
  const plan = useMemo(() => (course.examDate ? dailyPlan(course, attempts, course.examDate, today) : []), [course, attempts, today]);
  const tested = s.topics.filter((t) => t.attempts);
  const href = (id: string, page: string) => `/courses/${BUILT_HOME[id] ?? base.id}/${id}/${page}`;

  return (
    <section aria-labelledby={`plan-${base.id}`} className="study-enter space-y-4">
      <h2 id={`plan-${base.id}`} className="text-xl font-semibold">
        <Link href={base.id === "mine" ? "/my-course" : `/courses/${base.id}`} className="hover:underline">
          {course.name}
        </Link>
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="study-surface p-5">
          <h3 className="text-sm font-semibold text-muted">Coverage</h3>
          <p className="mt-1 text-3xl font-semibold" data-testid={`coverage-${base.id}`}>
            {s.assessed} of {s.required} topics tested
          </p>
          {s.required > 0 && (
            <div className="coverage-meter mt-3" aria-hidden="true">
              <span style={{ width: pct(s.assessed / s.required) }} />
            </div>
          )}
          <p className="mt-2 text-sm text-muted">Topics on your exam that you&apos;ve taken a Test on.</p>
        </div>
        <div className="study-surface p-5">
          <h3 className="text-sm font-semibold text-muted">Readiness</h3>
          {s.readiness !== undefined ? (
            <p className="mt-1 text-3xl font-semibold">{pct(s.readiness)}</p>
          ) : (
            <p className="mt-1 text-sm">
              Shown once every topic on your exam has been tested ({s.required - s.assessed} to go). Until then, see each tested topic below.
            </p>
          )}
        </div>
      </div>

      <div className="study-surface p-5">
        <h3 className="mb-3 text-base font-semibold">Tested performance</h3>
        {tested.length === 0 ? (
          <p className="text-sm text-muted">No Tests taken yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {tested.map(({ topic, attempts: a, score, needsReview }) => (
              <li key={topic.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <span className="font-medium">{topic.name}</span>
                  {needsReview && <span className="ml-2 rounded bg-amber-50 px-1 text-xs text-amber-900">Needs review</span>}
                  <p className="text-xs text-muted">
                    Latest {pct(score!)} ({a!.latest.earned} of {a!.latest.possible} points, {a!.latest.questions} questions)
                    {a!.count > 1 && ` · first ${pct(scoreOf(a!.first))} · ${a!.count} attempts`}
                  </p>
                </div>
                <div className="flex gap-2">
                  {needsReview && (
                    <Link href={href(topic.id, "practice")} className="flex min-h-11 items-center rounded-md border border-line px-3 text-xs">
                      Practice
                    </Link>
                  )}
                  <Link href={href(topic.id, "test")} className="flex min-h-11 items-center rounded-md border border-line px-3 text-xs">
                    Retake
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="study-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Daily plan</h3>
          <label className="flex items-center gap-2 text-sm">
            Exam date
            <input
              type="date"
              value={edits.examDate ?? ""}
              min={today}
              onChange={(e) => onEdits({ ...edits, examDate: e.target.value || undefined })}
              className="min-h-11 rounded-md border border-line px-2"
            />
          </label>
        </div>
        {!course.examDate ? (
          <p className="text-sm text-muted">Add your exam date to get a day-by-day plan.</p>
        ) : plan.length === 0 ? (
          <p className="text-sm text-muted">The exam date has passed or is today.</p>
        ) : (
          <ol className="space-y-3">
            {plan.map((d) => (
              <li key={d.date} className="text-sm">
                <p className="font-medium">{d.date === today ? "Today" : d.date}</p>
                <ul className="ml-4 list-disc">
                  {d.topics.map((t) => (
                    <li key={t.id}>
                      {t.built ? (
                        <Link href={href(t.id, "watch")} className="text-primary underline">
                          {t.name}
                        </Link>
                      ) : (
                        <span>{t.name}</span>
                      )}
                      <span className="text-muted"> · {t.reason}{t.built ? "" : " (study from your notes; no lesson yet)"}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
