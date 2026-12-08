"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Tex } from "@/components/pad/Tex";
import type { LessonBeat } from "@/lib/lesson/ibp-script";

/**
 * Lesson player (M3.1, M4.2). Beats from lesson.json, each with frames and a
 * caption; optional spoken narration; play, pause, step and replay; every
 * beat has its own link (#beat-<id>) so "Replay that step" lands on it.
 * Reduced motion turns off the pulse and auto-advance.
 */
const FRAME_MS = 4500;

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(fn: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}

function beatFromHash(beats: LessonBeat[]): number {
  const id = window.location.hash.match(/^#beat-(.+)$/)?.[1];
  const i = beats.findIndex((b) => b.id === id);
  return i < 0 ? 0 : i;
}

export function LessonPlayer({ beats, verified }: { beats: LessonBeat[]; verified: boolean }) {
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const hashBeat = useSyncExternalStore(
    (fn) => {
      window.addEventListener("hashchange", fn);
      return () => window.removeEventListener("hashchange", fn);
    },
    () => beatFromHash(beats),
    () => 0,
  );
  const [pos, setPos] = useState<{ beat: number; frame: number; fromHash: number }>({ beat: 0, frame: 0, fromHash: -1 });
  // A changed #beat- link jumps to that beat (Replay that step).
  const current = pos.fromHash === hashBeat ? pos : { beat: hashBeat, frame: 0, fromHash: hashBeat };
  const { beat, frame } = current;
  const [playing, setPlaying] = useState(false);
  const [narrate, setNarrate] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const b = beats[beat];
  const f = b?.frames[frame];
  const isLast = beat === beats.length - 1 && frame === (b?.frames.length ?? 1) - 1;

  const go = useCallback(
    (nextBeat: number, nextFrame = 0) => {
      const nb = Math.max(0, Math.min(beats.length - 1, nextBeat));
      setPos({ beat: nb, frame: nextFrame, fromHash: hashBeat });
      history.replaceState(null, "", `#beat-${beats[nb].id}`);
    },
    [beats, hashBeat],
  );

  const forward = useCallback(() => {
    if (!b) return;
    if (frame < b.frames.length - 1) setPos({ beat, frame: frame + 1, fromHash: hashBeat });
    else if (beat < beats.length - 1) go(beat + 1);
    else setPlaying(false);
  }, [b, beat, beats.length, frame, go, hashBeat]);

  const back = () => (frame > 0 ? setPos({ beat, frame: frame - 1, fromHash: hashBeat }) : go(beat - 1));

  // Narration: speak the caption; when it ends, move on if playing.
  useEffect(() => {
    if (!narrate || !f || typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(f.caption);
    u.rate = 1;
    if (playing) u.onend = () => forward();
    speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
  }, [narrate, f, playing, forward]);

  // Without narration, advance on a timer (not under reduced motion).
  useEffect(() => {
    if (!playing || narrate || reduced) return;
    const t = setTimeout(forward, FRAME_MS);
    return () => clearTimeout(t);
  }, [playing, narrate, reduced, forward, beat, frame]);

  if (!verified) {
    return (
      <section className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
        This lesson&apos;s worked example didn&apos;t pass the checker, so it isn&apos;t shown.
      </section>
    );
  }
  if (!b || !f) return null;

  return (
    <section ref={sectionRef} aria-label="Lesson" className={`study-surface p-5 ${reduced ? "" : "lesson-motion"}`}>
      <ol className="mb-4 flex flex-wrap gap-1 text-sm" aria-label="Lesson steps">
        {beats.map((x, i) => (
          <li key={x.id} id={`beat-${x.id}`}>
            <a
              href={`#beat-${x.id}`}
              onClick={(e) => {
                e.preventDefault();
                go(i);
              }}
              aria-current={i === beat ? "step" : undefined}
              className={`flex min-h-11 items-center rounded-md border px-3 ${i === beat ? "border-ink bg-ink text-white" : "border-line"}`}
            >
              {i + 1}. {x.title.split(":")[0]}
            </a>
          </li>
        ))}
      </ol>

      <h3 className="mb-1 font-semibold">{b.title}</h3>
      <p className="mb-3 text-xs text-muted">
        Skill: {b.skillIds.join(", ") || "none"} · Example checked by the checker ✓
      </p>
      <div key={`${beat}-${frame}`} className="lesson-frame flex min-h-28 items-center justify-center overflow-x-auto rounded-lg bg-surface p-4 text-xl">
        <Tex latex={f.latex} display />
      </div>
      <p className="mt-3 min-h-12 text-base" aria-live="polite">
        {f.caption}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" onClick={back} disabled={beat === 0 && frame === 0} className="min-h-11 rounded-md border border-line px-3 disabled:opacity-40">
          ◀ Back
        </button>
        <button type="button" onClick={() => setPlaying((p) => !p)} className="min-h-11 rounded-md bg-ink px-4 text-white">
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={forward} disabled={isLast} className="min-h-11 rounded-md border border-line px-3 disabled:opacity-40">
          Step ▶
        </button>
        <button type="button" onClick={() => go(beat)} className="min-h-11 rounded-md border border-line px-3">
          Replay this step
        </button>
        <label className="ml-auto flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={narrate} onChange={(e) => setNarrate(e.target.checked)} className="size-5" />
          Narration
        </label>
        <span className="text-xs text-muted">
          Step {frame + 1} of {b.frames.length}
        </span>
      </div>
    </section>
  );
}
