import { cacheLife } from "next/cache";
import { sampleCourseMap } from "./sample";
import { quotedSummary } from "./summary";

/**
 * The sample packet never changes, so its map and summaries are read from
 * the PDFs once and cached (they become part of the prerendered pages).
 */
export async function getSampleMap(courseId: string) {
  "use cache";
  cacheLife("max");
  return (await sampleCourseMap(courseId))?.course;
}

export async function getSampleSummary(courseId: string, topicName: string) {
  "use cache";
  cacheLife("max");
  const r = await sampleCourseMap(courseId);
  const broad = r?.course.sources.filter((s) => s.kind === "syllabus" || s.kind === "problem-set").map((s) => s.id);
  return r ? { summary: quotedSummary(topicName, r.pages, broad), sources: r.course.sources } : undefined;
}
