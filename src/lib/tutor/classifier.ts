import { z } from "zod";
import type { LanguageId } from "@/lib/i18n/languages";
import { INTENTS, type Intent } from "./gate";

/**
 * Turn classifier: labels each finished transcript (or chat message) with an
 * intent and confidence. Runs after every finished turn. Chat messages are
 * always finished turns.
 *
 * The model call runs on the server (/api/classify). If it fails, a small
 * keyword fallback is used. Its confidence is kept low on anything unclear, so
 * the gate stays silent rather than guessing.
 */
export interface Classification {
  intent: Intent;
  confidence: number;
  turnEnded: boolean;
  source: "model" | "fallback";
}

export const ModelClassification = z.object({
  intent: z.enum(INTENTS),
  confidence: z.number().min(0).max(1),
});

/** JSON schema for the model's structured output. */
export const CLASSIFICATION_JSON_SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: [...INTENTS] },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
  required: ["intent", "confidence"],
} as const;

export const CLASSIFIER_INSTRUCTION = `You label one message from a student working an integration-by-parts problem with a tutor.
Pick exactly one intent:
- question_to_tutor: asks the tutor a question about the math or the method ("why pick u = x?")
- thinking_aloud: narrates their own work, not addressed to the tutor ("so du is dx")
- self_correction: notices and fixes their own mistake ("oh wait, that should be minus")
- hint_request: asks for a hint or for help with what to do next ("I'm stuck, can I get a hint?")
- answer_request: asks for the answer or the solution outright ("just tell me the answer")
- check_request: asks whether a line or step is right ("is line 3 right?", "I think line 2 is wrong")
- frustration: says they don't understand or are frustrated, without a specific question ("I don't get any of this")
- off_topic: not about the problem
- language_change: asks to switch language ("can we do this in Spanish?")
Give your confidence from 0 to 1. Use a low confidence when the message is ambiguous.`;

/** Browser call to /api/classify, with the keyword fallback on any failure. */
export async function classifyTurn(text: string): Promise<Classification> {
  try {
    const res = await fetch("/api/classify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error(`classify ${res.status}`);
    const parsed = ModelClassification.parse(await res.json());
    return { ...parsed, turnEnded: true, source: "model" };
  } catch {
    return fallbackClassify(text);
  }
}

const RULES: [Intent, RegExp, number][] = [
  ["language_change", /\b(in|to|switch to|speak|habla(r)?|parle(r)?)\s+(spanish|español|espanol|french|français|francais|english|inglés|anglais)\b/i, 0.85],
  ["answer_request", /\b(just (tell|give) me|give me the (final )?answer|what('?s| is) the (final )?answer|solve it for me|show me the (whole )?solution)\b/i, 0.8],
  ["check_request", /\b((is|was|did i get) (line|step) \d+ (right|correct|wrong|ok)|check (line|step|this|my)|(line|step) \d+ (is |looks )?(wrong|off|right)|is (this|that) (right|correct))\b/i, 0.8],
  ["hint_request", /\b(hint|i'?m stuck|stuck|help me|what (do i do|comes) next|next step)\b/i, 0.75],
  ["frustration", /\b(i don'?t (get|understand)|makes no sense|confus(ed|ing)|i give up|so hard|hate this)\b/i, 0.7],
  ["self_correction", /^(oh,? )?(wait|oops|actually|no wait|hmm,? no)\b/i, 0.65],
];

const QUESTION = /\?\s*$|^(why|how|what|when|which|can|could|should|does|do|is|are|where)\b/i;

/** Keyword fallback for when the model call fails. Unclear messages get confidence below the gate's threshold. */
export function fallbackClassify(text: string): Classification {
  const t = text.trim();
  for (const [intent, pattern, confidence] of RULES) {
    if (pattern.test(t)) return { intent, confidence, turnEnded: true, source: "fallback" };
  }
  if (QUESTION.test(t)) return { intent: "question_to_tutor", confidence: 0.65, turnEnded: true, source: "fallback" };
  return { intent: "thinking_aloud", confidence: 0.5, turnEnded: true, source: "fallback" };
}

const LANGUAGE_WORDS: [LanguageId, RegExp][] = [
  ["es", /(spanish|español|espanol|castellano)/i],
  ["fr", /(french|français|francais)/i],
  ["en", /(english|inglés|ingles|anglais)/i],
];

/** Which language a "language_change" message asks for, if it names one (R5.1). */
export function requestedLanguage(text: string): LanguageId | undefined {
  return LANGUAGE_WORDS.find(([, pattern]) => pattern.test(text))?.[0];
}
