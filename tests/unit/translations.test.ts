import { describe, expect, it } from "vitest";
import en from "@/content/calc2/integration-by-parts/hints.en.json";
import es from "@/content/calc2/integration-by-parts/hints.es.json";
import fr from "@/content/calc2/integration-by-parts/hints.fr.json";
import { STRINGS, t } from "@/lib/i18n/strings";

const MATH_TOKENS = /\b(u|v|du|dv|dx|uv|u')\b|\+ C/g;

describe("Spanish and French (P5.2)", () => {
  it.each([
    ["es", es],
    ["fr", fr],
  ] as const)("%s hints cover every reason code and level", (lang, file) => {
    const hints = file.hints as Record<string, string[]>;
    expect(file.language).toBe(lang);
    expect(Object.keys(hints).sort()).toEqual(Object.keys(en.hints).sort());
    for (const [code, levels] of Object.entries(en.hints as Record<string, string[]>)) {
      expect(hints[code], `${lang} ${code}`).toHaveLength(levels.length);
      levels.forEach((text, i) => {
        // Markers stay as they are; math notation is never translated.
        if (text === "SHOW_CORRECTED_STEP") expect(hints[code][i]).toBe(text);
        // "du" is also a French word ("du cahier"): drop that phrase before comparing.
        const translated = lang === "fr" ? hints[code][i].replace(/\bdu cahier\b/g, "") : hints[code][i];
        expect((translated.match(MATH_TOKENS) ?? []).sort(), `${lang} ${code} L${i + 1}`).toEqual((text.match(MATH_TOKENS) ?? []).sort());
      });
    }
  });

  it("drafts are flagged for native-speaker review", () => {
    expect(es._review).toMatch(/not yet reviewed/);
    expect(fr._review).toMatch(/not yet reviewed/);
  });

  it("screen text exists in every language", () => {
    for (const lang of ["es", "fr"] as const) {
      for (const key of Object.keys(STRINGS.en) as (keyof typeof STRINGS.en)[]) expect(STRINGS[lang][key], `${lang} ${key}`).toBeTruthy();
    }
    expect(t("es", "result.replay")).toBe("Repetir ese paso");
  });
});
