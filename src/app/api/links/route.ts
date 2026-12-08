import { z } from "zod";
import { textModel } from "@/lib/tutor/live-config";
import { REVIEWED_CANDIDATES, resolveSearchResult, searchPrompt, verifyLinks } from "@/lib/ingest/links";
import { modelClient } from "@/lib/ingest/model";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/links (F3.1)  { topicId, topicName, courseName }  →  { links, mode }
 *
 * With a key: a real Google Search through Gemini grounding; the URLs come
 * from the search results' metadata, never from the model's text. Without
 * one: a short reviewed list. Either way each link is opened once now and
 * kept only if it is on a trusted open site, reads, and mentions the topic.
 */
const Body = z.object({
  topicId: z.string().max(64),
  topicName: z.string().min(2).max(120),
  courseName: z.string().max(120).default("college"),
});

async function handle(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const { topicId, topicName, courseName } = parsed.data;

  const ai = modelClient();
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: textModel(),
        contents: [{ role: "user", parts: [{ text: searchPrompt(topicName, courseName) }] }],
        config: { tools: [{ googleSearch: {} }], temperature: 0 },
      });
      const uris = (response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []).flatMap((c) => (c.web?.uri ? [c.web.uri] : []));
      const resolved = (await Promise.all(uris.slice(0, 10).map((u) => resolveSearchResult(u)))).filter((u): u is string => !!u);
      const links = await verifyLinks(topicName, resolved);
      if (links.length >= 3) return Response.json({ links, mode: "search" });
      // Too few trusted results: top up from the reviewed list, still checked.
      const more = await verifyLinks(topicName, [...links.map((l) => l.url), ...(REVIEWED_CANDIDATES[topicId] ?? [])]);
      return Response.json({ links: more, mode: "search" });
    } catch (err) {
      console.error("[links]", err);
    }
  }
  return Response.json({ links: await verifyLinks(topicName, REVIEWED_CANDIDATES[topicId] ?? []), mode: "reviewed" });
}

export const POST = withRateLimit(LIMITS.links, handle);
