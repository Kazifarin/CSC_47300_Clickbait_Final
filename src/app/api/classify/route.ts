import { GoogleGenAI } from "@google/genai";
import { CLASSIFICATION_JSON_SCHEMA, CLASSIFIER_INSTRUCTION, ModelClassification } from "@/lib/tutor/classifier";
import { textModel } from "@/lib/tutor/live-config";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/classify  { text }  →  { intent, confidence }
 *
 * Labels one finished student turn for the Response Gate. The label only
 * decides whether the tutor may reply; it never judges the math.
 */
const MAX_CHARS = 1000;

export const POST = withRateLimit(LIMITS.classify, async (request: Request) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "missing_key" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return Response.json({ error: "missing_text" }, { status: 400 });
  if (text.length > MAX_CHARS) return Response.json({ error: "too_long" }, { status: 413 });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: textModel(),
      contents: [{ role: "user", parts: [{ text: `Student message: """${text}"""` }] }],
      config: {
        systemInstruction: CLASSIFIER_INSTRUCTION,
        temperature: 0,
        responseMimeType: "application/json",
        responseJsonSchema: CLASSIFICATION_JSON_SCHEMA,
      },
    });
    const result = ModelClassification.parse(JSON.parse(response.text ?? ""));
    return Response.json(result);
  } catch (err) {
    console.error("[classify]", err);
    return Response.json({ error: "classify_failed" }, { status: 502 });
  }
});
