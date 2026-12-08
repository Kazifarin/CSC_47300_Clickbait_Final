import { z } from "zod";
import { ingestFile, readLink, sourceId, type IngestedSource } from "@/lib/ingest";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/ingest (F1.1)
 *   multipart: `files` (PDF or text, up to 8, 15 MB each) and `links` (one per line)
 *   or JSON:   { links: string[] }
 * → { sources, pages }. Every source comes back Read, Partly read or
 * Couldn't read, with a reason; nothing unread is reported as read.
 */
const MAX_FILES = 8;
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_LINKS = 10;

const Links = z.array(z.string().max(2000)).max(MAX_LINKS);

async function handle(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  let files: File[] = [];
  let links: string[] = [];

  if (type.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    if (!form) return Response.json({ error: "bad_request" }, { status: 400 });
    files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    links = String(form.get("links") ?? "")
      .split(/\s+/)
      .filter(Boolean);
  } else {
    const parsed = z.object({ links: Links }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
    links = parsed.data.links;
  }
  if (files.length > MAX_FILES || links.length > MAX_LINKS) return Response.json({ error: "too_many" }, { status: 413 });

  const results: IngestedSource[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) {
      results.push({ source: { id: sourceId(f.name), kind: "other", name: f.name, status: "couldnt-read", reason: "Larger than 15 MB." }, pages: [] });
      continue;
    }
    results.push(await ingestFile(f.name, new Uint8Array(await f.arrayBuffer())));
  }
  results.push(...(await Promise.all(links.map((l) => readLink(l)))));

  // Two files with the same name keep separate ids.
  const seen = new Map<string, number>();
  for (const r of results) {
    const n = seen.get(r.source.id) ?? 0;
    seen.set(r.source.id, n + 1);
    if (n > 0) {
      const id = `${r.source.id}-${n + 1}`;
      r.source.id = id;
      for (const p of r.pages) p.sourceId = id;
    }
  }
  return Response.json({ sources: results.map((r) => r.source), pages: results.flatMap((r) => r.pages) });
}

export const POST = withRateLimit(LIMITS.ingest, handle);
