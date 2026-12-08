import { z } from "zod";
import { generateJson, modelClient, PagesInput } from "@/lib/ingest/model";
import { quotedSummary, SUMMARY_JSON_SCHEMA, summaryPrompt, validateSummary } from "@/lib/ingest/summary";
import { pageMentions } from "@/lib/ingest/support";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/summary (F2.2)  { topicName, pages }  →  TopicSummary
 *
 * A model drafts about 250 words citing pages; every sentence is checked
 * against its page and unsupported ones are removed (the count is returned).
 * Without a model, sentences are quoted from the pages that mention the topic.
 */
const Body = z.object({ topicName: z.string().min(2).max(120), pages: PagesInput, broadSources: z.array(z.string().max(64)).max(30).default([]) });

async function handle(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const { topicName, pages, broadSources } = parsed.data;
  const relevant = pages.filter((p) => pageMentions(p.text, topicName));

  const ai = modelClient();
  if (ai && relevant.length) {
    try {
      const summary = validateSummary(await generateJson(ai, summaryPrompt(topicName, relevant), SUMMARY_JSON_SCHEMA), relevant);
      if (summary.sentences.length >= 3) return Response.json(summary);
    } catch (err) {
      console.error("[summary]", err);
    }
  }
  return Response.json(quotedSummary(topicName, pages, broadSources));
}

export const POST = withRateLimit(LIMITS.summary, handle);
