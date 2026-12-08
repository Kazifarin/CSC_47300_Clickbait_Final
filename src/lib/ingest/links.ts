import { readLink } from "./index";

/**
 * Outside links (F3.1). Candidates come from a real web search (Gemini with
 * Google Search grounding) or, offline, from a short reviewed list. Either
 * way a link is shown only if it is on a trusted open site and opened once,
 * just now, and read. A URL is never taken from model text.
 */
export const TRUSTED_SITES = [
  "openstax.org",
  "activecalculus.org",
  "en.wikipedia.org",
  "ocw.mit.edu",
  "math.libretexts.org",
  "khanacademy.org",
  "tutorial.math.lamar.edu",
  "opendsa-server.cs.vt.edu",
  "open.umn.edu",
];

export function isTrusted(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return new URL(url).protocol === "https:" && TRUSTED_SITES.some((s) => h === s || h.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

/** Offline candidates, reviewed by hand; still opened and checked on every request. */
export const REVIEWED_CANDIDATES: Record<string, string[]> = {
  "integration-by-parts": [
    "https://openstax.org/books/calculus-volume-2/pages/3-1-integration-by-parts",
    "https://activecalculus.org/single/sec-5-4-parts.html",
    "https://en.wikipedia.org/wiki/Integration_by_parts",
  ],
};

export interface LinkCard {
  url: string;
  title: string;
  site: string;
  type: "page" | "pdf";
  minutes: number;
  reason: string;
  checkedAt: string;
}

export const MAX_LINKS = 5;

function reasonFor(topicName: string, text: string, description?: string): string {
  const one = (s: string) => (s.length > 160 ? `${s.slice(0, 157).replace(/\s+\S*$/, "")}…` : s);
  // A sentence is usable when it reads as prose: no math markup, elisions or page furniture.
  const clean = (s: string) => s.length > 40 && s.length < 260 && !/[\\{}$]|\.\.\.|…|skip to|jump to|cookie|sign in|menu/i.test(s) && s.split(" ").length >= 6;
  if (description && clean(description)) return one(description);
  const words = topicName.toLowerCase().split(/\s+/);
  const sentence = text
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .find((s) => words.every((w) => s.toLowerCase().includes(w)) && /[.!?]$/.test(s) && clean(s));
  return sentence ? one(sentence) : `Covers ${topicName}.`;
}

/** Opens each candidate once; keeps only trusted pages that read and mention the topic. */
export async function verifyLinks(topicName: string, candidates: string[], fetchImpl: typeof fetch = fetch, now = new Date()): Promise<LinkCard[]> {
  const unique = [...new Set(candidates)].filter(isTrusted).slice(0, MAX_LINKS * 2);
  const read = await Promise.all(unique.map((url) => readLink(url, fetchImpl)));
  const cards: LinkCard[] = [];
  const seen = new Set<string>();
  for (const [i, r] of read.entries()) {
    const url = r.finalUrl ?? unique[i];
    if (r.source.status === "couldnt-read" || !isTrusted(url) || seen.has(url)) continue;
    const text = r.pages.map((p) => p.text).join(" ");
    if (!topicName.toLowerCase().split(/\s+/).every((w) => text.toLowerCase().includes(w))) continue;
    seen.add(url);
    cards.push({
      url,
      title: r.source.name === r.source.url ? new URL(url).pathname.split("/").pop() || url : r.source.name,
      site: new URL(url).hostname.replace(/^www\./, ""),
      type: /\.pdf($|\?)/i.test(url) ? "pdf" : "page",
      minutes: Math.max(1, Math.round(text.split(/\s+/).length / 200)),
      reason: reasonFor(topicName, text, r.description),
      checkedAt: now.toISOString().slice(0, 10),
    });
  }
  return cards.slice(0, MAX_LINKS);
}

export function searchPrompt(topicName: string, courseName: string): string {
  return `Find 5 free, openly licensed pages that teach "${topicName}" for a ${courseName} student: open textbooks, university course notes or encyclopedia articles. Prefer ${TRUSTED_SITES.slice(0, 5).join(", ")}.`;
}

const GROUNDING_HOST = "vertexaisearch.cloud.google.com";

/** Search results arrive as grounding redirect URLs; read the target without opening it. */
export async function resolveSearchResult(uri: string, fetchImpl: typeof fetch = fetch): Promise<string | undefined> {
  try {
    if (new URL(uri).hostname !== GROUNDING_HOST) return uri;
    const res = await fetchImpl(uri, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    const location = res.headers.get("location");
    return location ? new URL(location, uri).toString() : undefined;
  } catch {
    return undefined;
  }
}
