import { z } from "zod";
import ibpSkills from "@/content/calc2/integration-by-parts/skills.json";
import type { Citation, Course, Source, Topic } from "@/lib/contracts";
import type { CourseOutline } from "@/lib/content";
import type { ExtractedPage } from "./index";
import { pageMentions } from "./support";

/**
 * Map builder (F1.2): ingested pages -> the Course schema with citations.
 * The model proposes units and topics in syllabus order, citing pages; every
 * citation is then checked against the page text and dropped if the page
 * doesn't mention the topic. A topic left with no citation stays on the map,
 * flagged "Not found in your materials". Built topics get the authored skill
 * lists, so skill IDs match the lesson, checker and rubric.
 */
export const ModelMap = z.object({
  name: z.string().min(1),
  subject: z.enum(["calculus", "algorithms"]),
  units: z
    .array(
      z.object({
        name: z.string().min(1),
        topics: z.array(z.object({ name: z.string().min(1), citations: z.array(z.object({ sourceId: z.string(), page: z.number().int().positive() })) })).min(1),
      }),
    )
    .min(1),
});
export type ModelMap = z.infer<typeof ModelMap>;

export const MAP_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    subject: { type: "string", enum: ["calculus", "algorithms"] },
    units: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          topics: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                citations: { type: "array", items: { type: "object", properties: { sourceId: { type: "string" }, page: { type: "integer" } }, required: ["sourceId", "page"] } },
              },
              required: ["name", "citations"],
            },
          },
        },
        required: ["name", "topics"],
      },
    },
  },
  required: ["name", "subject", "units"],
} as const;

export function mapPrompt(pages: ExtractedPage[]): string {
  const body = pages.map((p) => `<page source="${p.sourceId}" page="${p.page}">\n${p.text.slice(0, 4000)}\n</page>`).join("\n");
  return [
    "Build a course map from a student's class materials.",
    "Units and topics must follow the syllabus order. Use the course's own topic names.",
    "Cite every topic with the source id and page number where the materials mention it. Cite only pages given below; never guess.",
    "If the syllabus lists a topic that no page explains, still include it, with only the syllabus page as its citation.",
    "",
    body,
  ].join("\n");
}

/** Topics with a lesson, checker and Test, and their authored skills. */
export const BUILT_TOPICS = [
  { id: "integration-by-parts", match: /integration by parts/i, skills: ibpSkills.skills },
];

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

/** Keeps only citations to pages that exist and mention the topic. */
export function checkCitations(topicName: string, citations: Citation[], pages: ExtractedPage[]): Citation[] {
  const seen = new Set<string>();
  return citations.filter((c) => {
    const key = `${c.sourceId}:${c.page}`;
    if (seen.has(key)) return false;
    seen.add(key);
    const page = pages.find((p) => p.sourceId === c.sourceId && p.page === c.page);
    return !!page && pageMentions(page.text, topicName);
  });
}

function topic(name: string, citations: Citation[], pages: ExtractedPage[]): Topic {
  const built = BUILT_TOPICS.find((b) => b.match.test(name));
  const cited = checkCitations(name, citations, pages);
  return {
    id: built?.id ?? slug(name),
    name,
    citations: cited,
    coveredByMaterials: cited.length > 0,
    built: !!built,
    skills: built ? built.skills.map((s) => ({ id: s.id, name: s.name, citations: cited })) : [],
    onExam: true,
    prerequisites: built?.id === "integration-by-parts" ? ["derivatives", "u-substitution"] : [],
  };
}

export function validateMap(raw: unknown, ctx: { courseId: string; sources: Source[]; pages: ExtractedPage[]; examDate?: string }): Course {
  const m = ModelMap.parse(raw);
  return {
    id: ctx.courseId,
    name: m.name,
    subject: m.subject,
    sources: ctx.sources,
    examDate: ctx.examDate,
    units: m.units.map((u) => ({ id: slug(u.name), name: u.name, topics: u.topics.map((t) => topic(t.name, t.citations, ctx.pages)) })),
  };
}

/** Every page that mentions the topic name. */
export function findCitations(topicName: string, pages: ExtractedPage[]): Citation[] {
  return pages.filter((p) => pageMentions(p.text, topicName)).map((p) => ({ sourceId: p.sourceId, page: p.page }));
}

/**
 * Without a model: the topic list comes from a known outline (the sample
 * course), and citations from text search. Labelled "offline" on screen.
 */
export function offlineMap(outline: CourseOutline, sources: Source[], pages: ExtractedPage[]): Course {
  return {
    id: outline.id,
    name: outline.name,
    subject: outline.subject as Course["subject"],
    sources,
    units: outline.units.map((u) => ({
      id: u.id,
      name: u.name,
      topics: u.topics.map((t) => ({ ...topic(t.name, findCitations(searchName(t.name), pages), pages), id: t.id, built: t.built })),
    })),
  };
}

/** Plural or decorated outline names ("Volumes of revolution") searched by their core words. */
function searchName(name: string): string {
  return name.replace(/\b(the|and|of|by)\b/gi, " ").replace(/\s+/g, " ").trim();
}

/** "Week 1: X", "Week 4 - X", "Week 5 (Oct 1): X", "Weeks 3-4: X", "Lecture 2. X", "Class 3 – X". */
const WEEK_LINE = /^(?:weeks?|lectures?|class|session|day)\s+[\d\s,to–-]*\d\s*(?:\([^)]*\))?\s*[:.\-–—]\s*(.+)$/i;
/** A dated schedule line: "Sep 3 - X", "Tue, Sep 10: X", "9/17 X". */
const DATE_LINE =
  /^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)?(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[:\-–—]?\s+(.+)$/i;

/**
 * Without a model, for uploaded materials: units from "Unit n:" lines and
 * topics from "Week n:" lines of the syllabus (the first phrase of each),
 * skipping reviews and exams. A syllabus with week or dated lines but no unit
 * lines gets one unit, "Course topics". Shown as built without a model.
 */
export function outlineFromSyllabus(pages: ExtractedPage[], courseId: string): CourseOutline | undefined {
  const units: CourseOutline["units"] = [];
  const loose: CourseOutline["units"][number]["topics"] = [];
  const dated: CourseOutline["units"][number]["topics"] = [];
  let title: string | undefined;
  for (const line of pages.flatMap((p) => p.text.split("\n")).map((l) => l.trim())) {
    title ??= line || undefined;
    const unit = line.match(/^(?:unit|module|part)\s+\d+\s*[:.]\s*(.+?)(?:\s*\(.*\))?$/i);
    if (unit) {
      units.push({ id: slug(unit[1]), name: unit[1], topics: [] });
      continue;
    }
    const week = line.match(WEEK_LINE);
    const date = week ? null : line.match(DATE_LINE);
    const found = week ?? date;
    if (!found) continue;
    const name = found[1].split(/[.:]\s|\.$/)[0].trim();
    if (!name || /\b(review|exam|midterm|final|due|holiday|no class|break)\b/i.test(name)) continue;
    const topic = { id: slug(name), name, built: BUILT_TOPICS.some((b) => b.match.test(name)) };
    if (week && units.length) units.at(-1)!.topics.push(topic);
    else (week ? loose : dated).push(topic);
  }
  let kept = units.filter((u) => u.topics.length > 0);
  if (!kept.length) {
    const topics = loose.length ? loose : dated;
    const unique = topics.filter((t, i) => topics.findIndex((u) => u.id === t.id) === i);
    if (unique.length >= 2) kept = [{ id: "course-topics", name: "Course topics", topics: unique }];
  }
  if (!kept.length) return undefined;
  const text = pages.map((p) => p.text).join(" ");
  const subject = /integra|derivativ|calculus|series/i.test(text) ? "calculus" : "algorithms";
  return { id: courseId, name: title?.slice(0, 80) ?? "Your course", subject, units: kept } as CourseOutline;
}
