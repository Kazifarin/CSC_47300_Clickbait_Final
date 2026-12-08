"use client";

import { useSyncExternalStore } from "react";
import { StudyIcon } from "./StudyIcon";

const themeKey = "course-cram-theme";
const preference = "(prefers-color-scheme: dark)";
const changeEvent = "course-cram-theme-change";

function isDark() {
  const theme = document.documentElement.dataset.theme;
  return theme ? theme === "dark" : window.matchMedia(preference).matches;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(preference);
  function onStorage(event: StorageEvent) {
    if (event.key !== themeKey && event.key !== null) return;
    if (event.newValue === "dark" || event.newValue === "light") document.documentElement.dataset.theme = event.newValue;
    else delete document.documentElement.dataset.theme;
    onChange();
  }

  media.addEventListener("change", onChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  function toggle() {
    const theme = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(themeKey, theme);
    } catch {
      // The current page can still switch themes when storage is restricted.
    }
    window.dispatchEvent(new Event(changeEvent));
  }

  return (
    <button type="button" className="theme-toggle" aria-label="Dark mode" aria-pressed={dark} title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggle}>
      <StudyIcon name="moon" className="theme-moon" />
      <StudyIcon name="sun" className="theme-sun" />
    </button>
  );
}
