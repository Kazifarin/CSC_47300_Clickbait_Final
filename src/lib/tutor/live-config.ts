import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";

/**
 * Shared Gemini settings for the server routes (tutor replies, classifier,
 * map builder, evaluator, links).
 */

/** Model names change often: set them in .env.local. The default is only a starting point. */
export const DEFAULT_TEXT_MODEL = "gemini-3.5-flash-lite";

export function textModel(): string {
  return process.env.GEMINI_TEXT_MODEL || DEFAULT_TEXT_MODEL;
}

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGES.some((l) => l.id === value);
}

export function languageLabel(id: LanguageId): string {
  return LANGUAGES.find((l) => l.id === id)?.label ?? "English";
}
