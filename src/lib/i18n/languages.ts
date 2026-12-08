/**
 * First languages for the tutor. Codes are the Gemini Live API's BCP-47 codes
 * (re-check the Live API language list before the event; it is marked Preview).
 * Math notation is never translated.
 */
export const LANGUAGES = [
  { id: "en", label: "English", liveCode: "en-US" },
  { id: "es", label: "Español", liveCode: "es-US" },
  { id: "fr", label: "Français", liveCode: "fr-FR" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];
