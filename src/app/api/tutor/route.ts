import { GoogleGenAI } from "@google/genai";
import { textModel } from "@/lib/tutor/live-config";
import { LIMITS, withRateLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/tutor  { turn }  →  { text }
 *
 * One chat-tutor reply. `turn` is the short context block built by
 * buildTutorTurn() after the Response Gate allowed a reply. The model only
 * phrases the reply; whether a line is correct comes from the checker.
 */
const MAX_CHARS = 4000;

const SYSTEM_INSTRUCTION = [
  "You are a tutor for calculus and algorithms inside a study app's chat.",
  "Each message from the app is a context block: the problem, the student's confirmed lines, the checker's verdict, a vetted hint, and an instruction.",
  "The checker's verdict or test result is final; never contradict it or judge the work yourself. You never see the student's code, only which test failed and why.",
  "Follow the instruction line exactly. Rephrase the vetted hint in your own words instead of inventing a new one.",
  "Write plain text in the requested language. Keep math in standard notation, such as x e^(2x) or ∫ v du.",
  "Reply in two sentences or fewer, ask at most one question, and never state the corrected line or the final answer.",
].join(" ");

export const POST = withRateLimit(LIMITS.tutor, async (request: Request) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "missing_key" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { turn?: unknown } | null;
  const turn = typeof body?.turn === "string" ? body.turn : "";
  if (!turn) return Response.json({ error: "missing_turn" }, { status: 400 });
  if (turn.length > MAX_CHARS) return Response.json({ error: "too_long" }, { status: 413 });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: textModel(),
      contents: [{ role: "user", parts: [{ text: turn }] }],
      config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.3 },
    });
    const text = (response.text ?? "").trim();
    if (!text) throw new Error("empty reply");
    return Response.json({ text });
  } catch (err) {
    console.error("[tutor]", err);
    return Response.json({ error: "tutor_failed" }, { status: 502 });
  }
});
