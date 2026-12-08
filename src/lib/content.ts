import calc2 from "@/content/calc2/course.json";

export type CourseOutline = typeof calc2;

export const COURSES: Record<string, CourseOutline> = { calc2 };

export function getCourse(courseId: string): CourseOutline | undefined {
  return COURSES[courseId];
}

export function builtTopics(): { courseId: string; topicId: string }[] {
  return Object.values(COURSES).flatMap((c) =>
    c.units.flatMap((u) => u.topics.filter((t) => t.built).map((t) => ({ courseId: c.id, topicId: t.id }))),
  );
}

export function findTopic(courseId: string, topicId: string) {
  const course = getCourse(courseId);
  for (const unit of course?.units ?? []) {
    const topic = unit.topics.find((t) => t.id === topicId);
    if (topic) return { course: course!, unit, topic };
  }
  return undefined;
}
