import { z } from "zod";
import type { ExtractedPage } from "./index";
import { contentWords, pageMentions, pageSupports } from "./support";

/**
 * Topic summary (F2.2): about 250 words from the student's own materials,
 * with a source on every sentence. A model drafts it; every sentence is then
 * checked against the page it cites, and any sentence the page doesn't
 * support is removed. Without a model, the summary quotes sentences from the
 * pages that mention the topic.
 */
export const MAX_SUMMARY_WORDS = 250;

export interface SummarySentence {
  text: string;
  sourceId: string;
  page: number;
}

export interface TopicSummary {
  sentences: SummarySentence[];
  removed: number;
  mode: "model" | "quoted";
}

export const ModelSummary = z.object({
  sentences: z.array(z.object({ text: z.string(), sourceId: z.string(), page: z.number().int().positive() })),
});

export const SUMMARY_JSON_SCHEMA = {
  type: "object",
  properties: {
    sentences: {
      type: "array",
      items: { type: "object", properties: { text: { type: "string" }, sourceId: { type: "string" }, page: { type: "integer" } }, required: ["text", "sourceId", "page"] },
    },
  },
  required: ["sentences"],
} as const;

export function summaryPrompt(topicName: string, pages: ExtractedPage[]): string {
  return [
    `Summarize what these class materials say about "${topicName}" for a student, in about ${MAX_SUMMARY_WORDS} words.`,
    "Write short sentences. Every sentence must come from one page below, cite that page, and use the page's own wording where possible.",
    "Add nothing the pages don't say.",
    "",
    ...pages.map((p) => `<page source="${p.sourceId}" page="${p.page}">\n${p.text.slice(0, 4000)}\n</page>`),
  ].join("\n");
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

function capWords(sentences: SummarySentence[]): SummarySentence[] {
  const out: SummarySentence[] = [];
  let total = 0;
  for (const s of sentences) {
    if (total + words(s.text) > MAX_SUMMARY_WORDS) break;
    out.push(s);
    total += words(s.text);
  }
  return out;
}

/** Drops sentences whose cited page doesn't exist or doesn't support them. */
export function validateSummary(raw: unknown, pages: ExtractedPage[]): TopicSummary {
  const parsed = ModelSummary.parse(raw);
  const kept = parsed.sentences.filter((s) => {
    const page = pages.find((p) => p.sourceId === s.sourceId && p.page === s.page);
    return !!page && contentWords(s.text).length > 0 && pageSupports(page.text, s.text);
  });
  return { sentences: capWords(kept), removed: parsed.sentences.length - kept.length, mode: "model" };
}

/**
 * Page text as paragraphs: wrapped lines are joined, and short lines with no
 * closing punctuation (headings, titles) end a paragraph instead of running
 * into the next sentence.
 */
export function proseBlocks(text: string): string[] {
  const blocks: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) blocks.push(current.join(" ").replace(/\s+/g, " ").trim());
    current = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || (words(line) <= 6 && !/[.!?,;:]$/.test(line))) {
      flush();
      continue;
    }
    current.push(line);
  }
  flush();
  return blocks;
}

/**
 * Quoted sentences from pages that mention the topic, in page order. Pages
 * from `broadSources` (a syllabus or problem set covers many topics) only
 * contribute sentences that themselves name the topic.
 */
export function quotedSummary(topicName: string, pages: ExtractedPage[], broadSources: string[] = []): TopicSummary {
  const sentences: SummarySentence[] = [];
  // A focused source (notes, slides) that names the topic anywhere is used whole: its later pages carry the examples.
  const focused = new Set(pages.filter((pg) => !broadSources.includes(pg.sourceId) && pageMentions(pg.text, topicName)).map((pg) => pg.sourceId));
  for (const p of pages.filter((pg) => focused.has(pg.sourceId) || pageMentions(pg.text, topicName))) {
    const parts = proseBlocks(p.text)
      .flatMap((b) => b.split(/(?<=[.!?])\s+(?=[A-Z0-9])/))
      .map((s) => s.trim().replace(/^\d+\.\s+/, "").replace(/\s+\d+\.$/, ""))
      .filter((s) => words(s) >= 6 && /[.!?]$/.test(s))
      .filter((s) => !broadSources.includes(p.sourceId) || pageMentions(s, topicName));
    for (const text of parts) if (!sentences.some((x) => x.text === text)) sentences.push({ text, sourceId: p.sourceId, page: p.page });
  }
  return { sentences: capWords(sentences), removed: 0, mode: "quoted" };
}
