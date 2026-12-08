import type { Source } from "@/lib/contracts";

/**
 * Ingest (F1.1): PDFs and text exports -> text with page numbers; links ->
 * Read, Partly read or Couldn't read, with a reason. Never pretend a source
 * was read. Runs on the server only.
 */
export interface ExtractedPage {
  sourceId: string;
  page: number;
  text: string;
}

export interface IngestedSource {
  source: Source;
  pages: ExtractedPage[];
  /** Links only: where redirects ended, and the page's own description. */
  finalUrl?: string;
  description?: string;
}

export const MAX_LINK_CHARS = 60_000;
const SECTION_CHARS = 3000;
const LINK_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
export const PAGE_BREAK = "=== PAGE ===";

export function sourceId(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "source"
  );
}

export function guessKind(name: string): Source["kind"] {
  const n = name.toLowerCase();
  if (n.includes("syllabus")) return "syllabus";
  if (/slide|lecture-slides|deck/.test(n)) return "slides";
  if (/problem|homework|hw|exercise|set/.test(n)) return "problem-set";
  if (/note|lecture/.test(n)) return "notes";
  return "other";
}

/** PDF bytes -> one entry per page (unpdf, loaded only when needed). */
export async function extractPdf(bytes: Uint8Array, id: string): Promise<ExtractedPage[]> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: false });
  return text.map((t, i) => ({ sourceId: id, page: i + 1, text: t.trim() }));
}

/** A text export: pages separated by "=== PAGE ===" or a form feed. */
export function extractText(text: string, id: string): ExtractedPage[] {
  return text
    .split(new RegExp(`${PAGE_BREAK}|\\f`))
    .map((t, i) => ({ sourceId: id, page: i + 1, text: t.trim() }))
    .filter((p) => p.text.length > 0);
}

export async function ingestFile(name: string, bytes: Uint8Array): Promise<IngestedSource> {
  const id = sourceId(name);
  const base = { id, kind: guessKind(name), name } as const;
  try {
    const pages = /\.pdf$/i.test(name) ? await extractPdf(bytes, id) : extractText(new TextDecoder().decode(bytes), id);
    const empty = pages.filter((p) => p.text.length < 20).length;
    if (pages.length === 0 || empty === pages.length) {
      return { source: { ...base, status: "couldnt-read", reason: "No text found. It may be a scanned image; export it as a text PDF." }, pages: [] };
    }
    const status = empty > 0 ? "partly-read" : "read";
    const reason = empty > 0 ? `${empty} of ${pages.length} pages had no text (scanned images?).` : undefined;
    return { source: { ...base, pages: pages.length, status, reason }, pages: pages.filter((p) => p.text.length >= 20) };
  } catch (err) {
    return { source: { ...base, status: "couldnt-read", reason: `The file couldn't be opened (${(err as Error).message}).` }, pages: [] };
  }
}

/** Blocks links to this machine or a private network (the server fetches them). */
export function isPublicHttpUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const h = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return false;
  const v4 = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) {
      return false;
    }
  }
  return true;
}

export function htmlToText(html: string): { title?: string; text: string; description?: string } {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1];
  const text = html
    .replace(/<(script|style|noscript|nav|footer|header|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ +([,.;:!?)])/g, "$1")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  const clean = (s?: string) => s?.replace(/\s+/g, " ").trim() || undefined;
  return { title: clean(title), text, description: clean(description) };
}

const PAYWALL = /\b(subscribe|subscription|sign in|log in|login|purchase|buy (this|now)|access (this|the full)|institutional access|rent|add to cart)\b/i;

/** Reads one link: the source's status and reason, and its text in ~3,000-character sections. */
export async function readLink(url: string, fetchImpl: typeof fetch = fetch): Promise<IngestedSource> {
  const id = sourceId(new URL(url, "https://x").hostname + new URL(url, "https://x").pathname);
  const base = { id, kind: "textbook-link" as const, name: url, url };
  const fail = (reason: string): IngestedSource => ({ source: { ...base, status: "couldnt-read", reason }, pages: [] });
  if (!isPublicHttpUrl(url)) return fail("Only public http(s) links can be read.");

  // Redirects are followed by hand so every hop is checked before it is fetched.
  let res: Response | undefined;
  let finalUrl = url;
  const signal = AbortSignal.timeout(LINK_TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      res = await fetchImpl(finalUrl, { redirect: "manual", signal, headers: { "user-agent": "CourseCram/0.1 (study app; reads one page)" } });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!location) break;
      finalUrl = new URL(location, finalUrl).toString();
      if (!isPublicHttpUrl(finalUrl)) return fail("The link redirected to a private address.");
      if (hop === MAX_REDIRECTS) return fail("The link redirected too many times.");
    }
  } catch (err) {
    return fail(`The site didn't respond (${(err as Error).name === "TimeoutError" ? "timed out" : (err as Error).message}).`);
  }
  if (!res) return fail("The site didn't respond.");
  if (res.status === 401 || res.status === 402 || res.status === 403) return fail(`The site asked for a login or payment (HTTP ${res.status}).`);
  if (!res.ok) return fail(`The site returned HTTP ${res.status}.`);

  const type = res.headers.get("content-type") ?? "";
  if (type.includes("pdf")) {
    const pages = await extractPdf(new Uint8Array(await res.arrayBuffer()), id).catch(() => []);
    return pages.length ? { source: { ...base, pages: pages.length, status: "read" }, pages, finalUrl } : fail("The PDF had no readable text.");
  }
  if (!type.includes("html") && !type.includes("text/plain")) return fail(`It isn't a web page or PDF (${type || "unknown type"}).`);

  const { title, text, description } = type.includes("html") ? htmlToText(await res.text()) : { title: undefined, text: await res.text(), description: undefined };
  const named = { ...base, name: title ?? url };
  if (text.length < 600 && PAYWALL.test(text)) {
    return { source: { ...named, status: "couldnt-read", reason: "Only a login or paywall page came back, not the content." }, pages: [] };
  }
  if (text.length < 200) return { source: { ...named, status: "couldnt-read", reason: "The page had almost no text (it may need JavaScript)." }, pages: [] };

  const kept = text.slice(0, MAX_LINK_CHARS);
  const pages: ExtractedPage[] = [];
  for (let i = 0; i < kept.length; i += SECTION_CHARS) pages.push({ sourceId: id, page: pages.length + 1, text: kept.slice(i, i + SECTION_CHARS) });
  const partly = text.length > MAX_LINK_CHARS || (PAYWALL.test(text) && text.length < 3000);
  return {
    source: {
      ...named,
      pages: pages.length,
      status: partly ? "partly-read" : "read",
      reason: text.length > MAX_LINK_CHARS ? `Only the first ${Math.round(MAX_LINK_CHARS / 1000)}k characters were read.` : partly ? "Part of the page may be behind a login." : undefined,
    },
    pages,
    finalUrl,
    description,
  };
}
