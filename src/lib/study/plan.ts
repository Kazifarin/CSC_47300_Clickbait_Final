import type { Course, Topic } from "@/lib/contracts";
import type { TestLevel } from "@/lib/scoring/ibp-test";

/**
 * The student's edits to a course map (F2.1), their Test attempts (F3.2) and
 * the dashboard numbers built from them (F4.2). Pure functions: the browser
 * store keeps the data, these decide what it means.
 */
export interface CourseEdits {
  /** Topic order per unit, by topic id. */
  order: Record<string, string[]>;
  names: Record<string, string>;
  notOnExam: string[];
  examDate?: string;
}

export const NO_EDITS: CourseEdits = { order: {}, names: {}, notOnExam: [] };

export function applyEdits(course: Course, edits: CourseEdits = NO_EDITS): Course {
  return {
    ...course,
    examDate: edits.examDate ?? course.examDate,
    units: course.units.map((u) => {
      const order = edits.order[u.id] ?? [];
      const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length + u.topics.findIndex((t) => t.id === id));
      const topics = [...u.topics]
        .sort((a, b) => rank(a.id) - rank(b.id))
        .map((t) => ({ ...t, name: edits.names[t.id]?.trim() || t.name, onExam: !edits.notOnExam.includes(t.id) }));
      return { ...u, topics };
    }),
  };
}

/** Moves a topic to a new position within its unit. */
export function moveTopic(course: Course, edits: CourseEdits, unitId: string, topicId: string, toIndex: number): CourseEdits {
  const unit = applyEdits(course, edits).units.find((u) => u.id === unitId);
  if (!unit) return edits;
  const ids = unit.topics.map((t) => t.id).filter((id) => id !== topicId);
  if (ids.length === unit.topics.length) return edits;
  ids.splice(Math.max(0, Math.min(toIndex, ids.length)), 0, topicId);
  return { ...edits, order: { ...edits.order, [unitId]: ids } };
}

export function renameTopic(edits: CourseEdits, topicId: string, name: string): CourseEdits {
  return { ...edits, names: { ...edits.names, [topicId]: name } };
}

export function setOnExam(edits: CourseEdits, topicId: string, onExam: boolean): CourseEdits {
  const rest = edits.notOnExam.filter((id) => id !== topicId);
  return { ...edits, notOnExam: onExam ? rest : [...rest, topicId] };
}

/** One submitted Test. */
export interface Attempt {
  at: string;
  seed: number;
  /** Test level; attempts saved before levels existed were Medium. */
  level?: TestLevel;
  earned: number;
  possible: number;
  questions: number;
  bySkill: Record<string, { earned: number; possible: number }>;
}

/** The first attempt is kept beside the latest retake. */
export interface TopicAttempts {
  first: Attempt;
  latest: Attempt;
  count: number;
}

export function recordAttempt(prev: TopicAttempts | undefined, attempt: Attempt): TopicAttempts {
  return prev ? { first: prev.first, latest: attempt, count: prev.count + 1 } : { first: attempt, latest: attempt, count: 1 };
}

export const NEEDS_REVIEW_BELOW = 0.8;

export const scoreOf = (a: Attempt) => (a.possible ? a.earned / a.possible : 0);

export interface TopicStanding {
  topic: Topic;
  unitName: string;
  attempts?: TopicAttempts;
  score?: number;
  needsReview: boolean;
}

export interface Standing {
  required: number;
  assessed: number;
  topics: TopicStanding[];
  /** Only when every required topic has been assessed; never a guess for untested topics. */
  readiness?: number;
}

export function standing(course: Course, attempts: Record<string, TopicAttempts | undefined>): Standing {
  const topics: TopicStanding[] = course.units.flatMap((u) =>
    u.topics
      .filter((t) => t.onExam)
      .map((t) => {
        const a = attempts[t.id];
        const score = a ? scoreOf(a.latest) : undefined;
        return { topic: t, unitName: u.name, attempts: a, score, needsReview: score !== undefined && score < NEEDS_REVIEW_BELOW };
      }),
  );
  const assessed = topics.filter((t) => t.attempts).length;
  const readiness = assessed === topics.length && topics.length > 0 ? topics.reduce((s, t) => s + (t.score ?? 0) * (t.topic.weight ?? 1), 0) / topics.reduce((s, t) => s + (t.topic.weight ?? 1), 0) : undefined;
  return { required: topics.length, assessed, topics, readiness };
}

export interface PlanDay {
  date: string;
  topics: { id: string; name: string; built: boolean; reason: string }[];
}

const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Daily plan to the exam: prerequisites first, then topics by
 * weight x (1 - score). Untested topics count as score 0; topics at 80% or
 * more come last, as review. `today` is passed in (YYYY-MM-DD).
 */
export function dailyPlan(course: Course, attempts: Record<string, TopicAttempts | undefined>, examDate: string, today: string): PlanDay[] {
  const start = Date.parse(today);
  const end = Date.parse(examDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const days = Math.round((end - start) / DAY);

  const all = standing(course, attempts).topics;
  const prereqIds = new Set(all.flatMap((t) => t.topic.prerequisites));
  const order = new Map(all.map((t, i) => [t.topic.id, i]));
  const need = (t: TopicStanding) => (t.topic.weight ?? 1) * (1 - (t.score ?? 0));
  const ranked = [...all].sort((a, b) => {
    const pa = prereqIds.has(a.topic.id) ? 0 : 1;
    const pb = prereqIds.has(b.topic.id) ? 0 : 1;
    const ra = a.score !== undefined && !a.needsReview ? 1 : 0;
    const rb = b.score !== undefined && !b.needsReview ? 1 : 0;
    return pa - pb || ra - rb || need(b) - need(a) || order.get(a.topic.id)! - order.get(b.topic.id)!;
  });

  const perDay = Math.max(1, Math.ceil(ranked.length / days));
  const plan: PlanDay[] = [];
  for (let i = 0; i < ranked.length; i += perDay) {
    plan.push({
      date: isoDay(start + plan.length * DAY),
      topics: ranked.slice(i, i + perDay).map((t) => ({
        id: t.topic.id,
        name: t.topic.name,
        built: t.topic.built,
        reason:
          t.score === undefined
            ? prereqIds.has(t.topic.id)
              ? "Other topics build on it; not tested yet"
              : "Not tested yet"
            : t.needsReview
              ? `Needs review: ${Math.round(t.score * 100)}% on your last Test`
              : `Review: ${Math.round(t.score * 100)}% on your last Test`,
      })),
    });
  }
  return plan;
}
