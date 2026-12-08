import ibpEn from "@/content/calc2/integration-by-parts/hints.en.json";
import ibpEs from "@/content/calc2/integration-by-parts/hints.es.json";
import ibpFr from "@/content/calc2/integration-by-parts/hints.fr.json";
import type { LanguageId } from "@/lib/i18n/languages";
import type { HintLevel } from "./gate";

/**
 * Vetted hint text, written in advance per reason code and level (Pritom's
 * files in src/content). The tutor rephrases this text; it never invents a hint.
 * Level 3 is SHOW_CORRECTED_STEP: the app shows the corrected step on the pad
 * and the tutor only points to it.
 */
export const SHOW_CORRECTED_STEP = "SHOW_CORRECTED_STEP";

/** Level-3 markers: the app shows something; the tutor only points to it. */
export function isShowMarker(hint: string | undefined): boolean {
  return hint === SHOW_CORRECTED_STEP;
}

type HintFile = { hints: Record<string, string[] | undefined> };

const IBP_HINTS: Record<LanguageId, HintFile> = { en: ibpEn, es: ibpEs, fr: ibpFr };
const TOPICS = [IBP_HINTS];

/** The vetted hint for a reason code and level, falling back to English when a translation is missing. */
export function vettedHint(reasonCode: string | undefined, level: HintLevel, language: LanguageId = "en"): string | undefined {
  if (!reasonCode || level === 0) return undefined;
  const pick = (file: HintFile) => file.hints[reasonCode]?.[level - 1];
  for (const topic of TOPICS) {
    const hint = pick(topic[language]) ?? pick(topic.en);
    if (hint) return hint;
  }
  return undefined;
}
