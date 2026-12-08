import { z } from "zod";
import { MAP_JSON_SCHEMA, mapPrompt, offlineMap, outlineFromSyllabus, validateMap } from "@/lib/ingest/map-builder";
import { generateJson, modelClient, PagesInput, SourceInput } from "@/lib/ingest/model";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/map (F1.2)  { courseId, sources, pages, examDate? }  →  { course, mode }
 *
 * One long-context model call proposes the map; it is validated against the
 * Course schema and every citation is checked against its page. A failed
 * validation is retried once. Without a model, or if both tries fail, the
 * map comes from the syllabus's own Unit and Week lines and says so
 * (mode "outline"); citations are then found by text search.
 */
const Body = z.object({
  courseId: z.string().regex(/^[a-z0-9-]{1,48}$/),
  sources: z.array(SourceInput).max(30),
  pages: PagesInput,
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

async function handle(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const { courseId, sources, pages, examDate } = parsed.data;
  if (pages.length === 0) return Response.json({ error: "no_text", message: "None of the materials could be read." }, { status: 422 });

  const ai = modelClient();
  if (ai) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const course = validateMap(await generateJson(ai, mapPrompt(pages), MAP_JSON_SCHEMA), { courseId, sources, pages, examDate });
        return Response.json({ course, mode: "model" });
      } catch (err) {
        console.error(`[map] attempt ${attempt + 1}`, err);
      }
    }
  }

  const syllabus = pages.filter((p) => sources.find((s) => s.id === p.sourceId)?.kind === "syllabus");
  const outline = outlineFromSyllabus(syllabus.length ? syllabus : pages, courseId);
  if (!outline) {
    return Response.json({ error: "no_outline", message: "No list of topics was found. The syllabus needs lines like \"Week 1: Topic\", \"Unit 1: Name\" or \"Sep 3 - Topic\". With a Gemini key the AI can read any syllabus." }, { status: 422 });
  }
  return Response.json({ course: { ...offlineMap(outline, sources, pages), examDate }, mode: "outline" });
}

export const POST = withRateLimit(LIMITS.map, handle);
