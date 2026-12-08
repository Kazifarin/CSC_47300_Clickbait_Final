import { z } from "zod";

/**
 * Course structure produced by the map builder and edited by the student.
 * Skill IDs are the thread through everything: lesson beats, checker verdicts
 * and Test rubric items all carry them, which is what makes "Replay that step" work.
 */

export const SourceStatus = z.enum(["read", "partly-read", "couldnt-read"]);

export const Source = z.object({
  id: z.string(),
  kind: z.enum(["syllabus", "slides", "notes", "problem-set", "textbook-link", "other"]),
  name: z.string(),
  url: z.string().url().optional(),
  pages: z.number().int().nonnegative().optional(),
  status: SourceStatus,
  /** Why a source was only partly read or not read, shown to the student. */
  reason: z.string().optional(),
});

export const Citation = z.object({
  sourceId: z.string(),
  page: z.number().int().positive().optional(),
});

export const Skill = z.object({
  id: z.string(),
  name: z.string(),
  citations: z.array(Citation),
});

export const TopicStatus = z.enum([
  "not-started",
  "watched",
  "practicing",
  "assessed",
  "needs-review",
]);

export const Topic = z.object({
  id: z.string(),
  name: z.string(),
  skills: z.array(Skill),
  citations: z.array(Citation),
  /** False when the student's materials don't cover it: shown as "Not found in your materials". */
  coveredByMaterials: z.boolean(),
  /** True only when lesson, checker and Test exist for this topic. */
  built: z.boolean(),
  onExam: z.boolean().default(true),
  weight: z.number().nonnegative().optional(),
  prerequisites: z.array(z.string()).default([]),
});

export const Unit = z.object({
  id: z.string(),
  name: z.string(),
  topics: z.array(Topic),
});

export const Course = z.object({
  id: z.string(),
  name: z.string(),
  subject: z.enum(["calculus", "algorithms"]),
  units: z.array(Unit),
  sources: z.array(Source),
  examDate: z.string().optional(),
});

export type Source = z.infer<typeof Source>;
export type Citation = z.infer<typeof Citation>;
export type Skill = z.infer<typeof Skill>;
export type Topic = z.infer<typeof Topic>;
export type TopicStatus = z.infer<typeof TopicStatus>;
export type Unit = z.infer<typeof Unit>;
export type Course = z.infer<typeof Course>;
