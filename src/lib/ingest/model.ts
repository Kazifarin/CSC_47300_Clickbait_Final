import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { textModel } from "@/lib/tutor/live-config";

/** Server-only helpers shared by the ingest, map, summary and links routes. */
export const PageInput = z.object({ sourceId: z.string().max(64), page: z.number().int().positive(), text: z.string().max(8000) });
export const PagesInput = z.array(PageInput).max(400);

export const SourceInput = z.object({
  id: z.string().max(64),
  kind: z.enum(["syllabus", "slides", "notes", "problem-set", "textbook-link", "other"]),
  name: z.string().max(300),
  url: z.string().url().max(2000).optional(),
  pages: z.number().int().nonnegative().optional(),
  status: z.enum(["read", "partly-read", "couldnt-read"]),
  reason: z.string().max(300).optional(),
});

export function modelClient(): GoogleGenAI | undefined {
  const apiKey = process.env.GEMINI_API_KEY;
  return apiKey ? new GoogleGenAI({ apiKey }) : undefined;
}

/** One JSON call with a response schema; the caller validates the result. */
export async function generateJson(ai: GoogleGenAI, prompt: string, schema: object): Promise<unknown> {
  const response = await ai.models.generateContent({
    model: textModel(),
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { temperature: 0.1, responseMimeType: "application/json", responseJsonSchema: schema },
  });
  return JSON.parse(response.text ?? "");
}
