"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A typed math row (M2.1): MathLive's <math-field>, loaded in the browser only.
 * The math keyboard opens on focus on touch devices. Calls onChange with the
 * LaTeX after each edit, and onTyping on every keystroke (the tutor treats
 * typing as busy).
 */
let loading: Promise<void> | null = null;

function loadMathLive(): Promise<void> {
  loading ??= import("mathlive").then(({ MathfieldElement }) => {
    MathfieldElement.fontsDirectory = "/mathlive/fonts";
    MathfieldElement.soundsDirectory = null;
  });
  return loading;
}

type MathfieldLike = HTMLElement & { value: string; readOnly: boolean };

export function MathField({
  value,
  onChange,
  onTyping,
  onEnter,
  label,
  autoFocus,
  readOnly,
}: {
  value: string;
  onChange: (latex: string) => void;
  onTyping?: () => void;
  onEnter?: () => void;
  label: string;
  autoFocus?: boolean;
  readOnly?: boolean;
}) {
  const ref = useRef<MathfieldLike>(null);
  const [ready, setReady] = useState(false);
  const handlers = useRef({ onChange, onTyping, onEnter });
  useEffect(() => {
    handlers.current = { onChange, onTyping, onEnter };
  });

  useEffect(() => {
    let cancelled = false;
    loadMathLive().then(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;
    if (el.value !== value) el.value = value;
    el.readOnly = !!readOnly;
  }, [ready, value, readOnly]);

  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;
    const onInput = () => handlers.current.onTyping?.();
    const onChangeEvt = () => handlers.current.onChange(el.value);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        handlers.current.onChange(el.value);
        handlers.current.onEnter?.();
      }
    };
    el.addEventListener("input", onInput);
    el.addEventListener("change", onChangeEvt);
    el.addEventListener("focusout", onChangeEvt);
    el.addEventListener("keydown", onKey);
    if (autoFocus) el.focus();
    return () => {
      el.removeEventListener("input", onInput);
      el.removeEventListener("change", onChangeEvt);
      el.removeEventListener("focusout", onChangeEvt);
      el.removeEventListener("keydown", onKey);
    };
  }, [ready, autoFocus]);

  if (!ready) {
    return <div className="h-11 w-full animate-pulse rounded-md bg-surface" aria-label={`${label} (loading)`} />;
  }
  return (
    <math-field
      ref={ref as never}
      aria-label={label}
      math-virtual-keyboard-policy="auto"
      class="block min-h-11 w-full rounded-md border border-line bg-surface px-2 py-1 text-lg focus-within:outline-2 focus-within:outline-primary"
    />
  );
}
