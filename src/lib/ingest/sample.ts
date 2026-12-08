import { readFile } from "node:fs/promises";
import path from "node:path";
import links from "@/content/sample-packet/links.json";
import { getCourse } from "@/lib/content";
import type { Course, Source } from "@/lib/contracts";
import { ingestFile, type ExtractedPage } from "./index";
import { offlineMap } from "./map-builder";

/**
 * The invented sample packet (F0.1), ingested from its real PDFs on the
 * server, and the offline course map built from it. Used for the sample
 * courses and as the labelled cached result if the live map builder fails.
 */
const PACKET_DIR = path.join(process.cwd(), "src/content/sample-packet");

export const SAMPLE_FILES: Record<string, string[]> = {
  calc2: ["calc2-syllabus.pdf", "calc2-notes-ibp.pdf", "calc2-problem-set-3.pdf"],
};

/** Links are listed but not fetched at build time: the student checks them on the map screen. */
export interface SampleLink {
  url: string;
  label: string;
  note: string;
}
export const SAMPLE_LINKS: Record<string, SampleLink[] | undefined> = { calc2: links.calc2 };

export async function loadSamplePacket(courseId: string): Promise<{ sources: Source[]; pages: ExtractedPage[] }> {
  const sources: Source[] = [];
  const pages: ExtractedPage[] = [];
  for (const file of SAMPLE_FILES[courseId] ?? []) {
    const bytes = new Uint8Array(await readFile(path.join(PACKET_DIR, file)));
    const r = await ingestFile(file, bytes);
    sources.push(r.source);
    pages.push(...r.pages);
  }
  return { sources, pages };
}

export async function sampleCourseMap(courseId: string): Promise<{ course: Course; pages: ExtractedPage[] } | undefined> {
  const outline = getCourse(courseId);
  if (!outline) return undefined;
  const { sources, pages } = await loadSamplePacket(courseId);
  return { course: offlineMap(outline, sources, pages), pages };
}
