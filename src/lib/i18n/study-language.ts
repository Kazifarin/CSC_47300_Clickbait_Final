"use client";

import { useSyncExternalStore } from "react";
import { LANGUAGES, type LanguageId } from "./languages";

/**
 * The student's study language: chosen at the start of a lesson video, and
 * followed by the video's narration and captions, the lesson summary, and the
 * live tutor (chat and voice). Kept in this browser only. The tutor's own
 * language switch and spoken "switch to Spanish" requests write it too, so
 * every screen stays in step.
 */
const KEY = "course-cram:study-language";
const CHANGED = "course-cram:study-language-changed";

const isLanguage = (value: unknown): value is LanguageId => LANGUAGES.some((l) => l.id === value);

/** The stored language, or null when the student hasn't chosen one yet. */
export function getStudyLanguage(): LanguageId | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

export function setStudyLanguage(language: LanguageId): void {
  if (read() === language) return;
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    // Storage blocked (private mode): the choice still applies to this page.
    memory = language;
  }
  window.dispatchEvent(new Event(CHANGED));
}

let memory: LanguageId | null = null;
const read = () => getStudyLanguage() ?? memory;

export function subscribeStudyLanguage(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The study language for rendering; null until chosen (and on the server). */
export function useStudyLanguage(): LanguageId | null {
  return useSyncExternalStore(subscribeStudyLanguage, read, () => null);
}

export function languageLabel(language: LanguageId): string {
  return LANGUAGES.find((l) => l.id === language)?.label ?? "English";
}

/** BCP-47 tag for speech (browser narration), e.g. "es-US". */
export function speechTag(language: LanguageId): string {
  return LANGUAGES.find((l) => l.id === language)?.liveCode ?? "en-US";
}
