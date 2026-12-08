"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { LANGUAGES, type LanguageId } from "@/lib/i18n/languages";
import { setStudyLanguage, speechTag, useStudyLanguage } from "@/lib/i18n/study-language";
import { shotMs, storyMs, storyTimeline, type Story } from "@/lib/lesson/story";
import styles from "./story.module.css";

/**
 * Story video player (Watch tab). It starts on a language screen: the choice
 * sets the narration, captions and summary, and the live tutor follows it.
 * Each shot is a picture on the stage plus narration read aloud by the
 * browser's own voice (no API key, nothing uploaded). Without a voice, shots
 * advance on a timer and captions carry the story. Chapters keep the lesson's
 * beat ids, so #beat-<id> links open the video at that chapter.
 */
export interface StageProps<V> {
  visual: V;
  language: LanguageId;
  reduced: boolean;
}

const UI: Record<LanguageId, Record<string, string>> = {
  en: {
    choose: "Choose the video's language",
    pickFirst: "Pick a language to start.",
    start: "Start the video",
    resumeAt: "Starts at",
    play: "Play",
    pause: "Pause",
    back: "Previous",
    next: "Next",
    captions: "Captions",
    voice: "Voice",
    chapters: "Chapters",
    language: "Language",
    again: "Watch again",
    practice: "Go to Practice",
    ended: "That's the story!",
    noVoice: "This browser can't read aloud, so the captions tell the story.",
    minutes: "min",
    video: "Lesson video",
    checked: "Every step was checked before this video was shown.",
  },
  es: {
    choose: "Elige el idioma del video",
    pickFirst: "Elige un idioma para empezar.",
    start: "Empezar el video",
    resumeAt: "Empieza en",
    play: "Reproducir",
    pause: "Pausa",
    back: "Anterior",
    next: "Siguiente",
    captions: "Subtítulos",
    voice: "Voz",
    chapters: "Capítulos",
    language: "Idioma",
    again: "Ver otra vez",
    practice: "Ir a Práctica",
    ended: "¡Fin de la historia!",
    noVoice: "Este navegador no puede leer en voz alta, así que los subtítulos cuentan la historia.",
    minutes: "min",
    video: "Video de la lección",
    checked: "Cada paso se comprobó antes de mostrar este video.",
  },
  fr: {
    choose: "Choisis la langue de la vidéo",
    pickFirst: "Choisis une langue pour commencer.",
    start: "Lancer la vidéo",
    resumeAt: "Commence à",
    play: "Lecture",
    pause: "Pause",
    back: "Précédent",
    next: "Suivant",
    captions: "Sous-titres",
    voice: "Voix",
    chapters: "Chapitres",
    language: "Langue",
    again: "Revoir",
    practice: "Aller à Pratique",
    ended: "Fin de l'histoire !",
    noVoice: "Ce navigateur ne sait pas lire à voix haute, alors les sous-titres racontent l'histoire.",
    minutes: "min",
    video: "Vidéo de la leçon",
    checked: "Chaque étape a été vérifiée avant d'afficher cette vidéo.",
  },
};

const noop = () => () => {};
const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(fn: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}
function subscribeHash(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A voice for the language: an exact match first, then any voice of that language. */
function voiceFor(language: LanguageId): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const tag = speechTag(language).toLowerCase();
  return voices.find((v) => v.lang.toLowerCase() === tag) ?? voices.find((v) => v.lang.toLowerCase().startsWith(language));
}

export function StoryPlayer<V>({
  story,
  Stage,
  practiceHref,
  checked = true,
  children,
}: {
  story: Story<V>;
  Stage: (props: StageProps<V>) => ReactNode;
  practiceHref: string;
  /** False hides the video: its worked example didn't pass the checker. */
  checked?: boolean;
  /** Rendered under the video (the summary). */
  children?: ReactNode;
}) {
  const stored = useStudyLanguage();
  const language: LanguageId = stored ?? "en";
  const ui = UI[language];
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const canSpeak = useSyncExternalStore(noop, () => "speechSynthesis" in window, () => false);
  const timeline = useMemo(() => storyTimeline(story, language), [story, language]);
  const total = useMemo(() => storyMs(story as Story<unknown>, language), [story, language]);

  // A #beat-<chapter> link opens the video at that chapter.
  const hashShot = useSyncExternalStore(
    subscribeHash,
    () => {
      const id = window.location.hash.match(/^#beat-(.+)$/)?.[1];
      const i = timeline.findIndex((t) => t.chapter.id === id);
      return i < 0 ? 0 : i;
    },
    () => 0,
  );
  const [pos, setPos] = useState({ index: 0, fromHash: -1 });
  const index = pos.fromHash === hashShot ? pos.index : hashShot;
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [elapsed, setElapsed] = useState({ index: -1, ms: 0 });

  const shot = timeline[index];
  const text = shot.shot.say[language];
  const speaking = playing && voiceOn && canSpeak;

  const goTo = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(timeline.length - 1, i));
      setPos({ index: next, fromHash: hashShot });
      setEnded(false);
      history.replaceState(null, "", `#beat-${timeline[next].chapter.id}`);
    },
    [hashShot, timeline],
  );

  const advance = useCallback(() => {
    if (index >= timeline.length - 1) {
      setPlaying(false);
      setEnded(true);
    } else {
      setPos({ index: index + 1, fromHash: hashShot });
    }
  }, [hashShot, index, timeline.length]);

  // Narration (or a timer when the voice is off) moves the story on.
  useEffect(() => {
    if (!playing) return;
    const t0 = Date.now();
    const ms = shotMs(text);
    const tick = setInterval(() => setElapsed({ index, ms: Date.now() - t0 }), 250);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let utterance: SpeechSynthesisUtterance | null = null;
    if (speaking) {
      const synth = window.speechSynthesis;
      synth.cancel();
      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechTag(language);
      const voice = voiceFor(language);
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.onend = () => timers.push(setTimeout(advance, 550));
      const u = utterance;
      timers.push(setTimeout(() => synth.speak(u), 60));
      // Some browsers never fire onend; don't let the video stall.
      timers.push(setTimeout(advance, ms * 2 + 4000));
    } else {
      timers.push(setTimeout(advance, ms));
    }
    return () => {
      clearInterval(tick);
      timers.forEach(clearTimeout);
      if (utterance) {
        utterance.onend = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [playing, speaking, text, language, index, advance]);

  // Stop talking when the player goes away.
  useEffect(() => () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const shotElapsed = elapsed.index === index ? Math.min(elapsed.ms, shot.ms) : 0;
  const now = ended ? total : shot.at + shotElapsed;

  const start = () => {
    setStarted(true);
    setEnded(false);
    setPlaying(true);
  };
  const restart = () => {
    goTo(0);
    start();
  };

  if (!checked) {
    return (
      <section className="rounded-xl border border-revise/30 bg-revise-bg p-6 text-sm text-revise">
        This lesson&apos;s worked example didn&apos;t pass the checker, so the video isn&apos;t shown.
      </section>
    );
  }

  const chapterStarts = story.chapters.map((c) => timeline.find((t) => t.chapter.id === c.id)!);

  return (
    <section aria-label={`${ui.video}: ${story.title[language]}`} data-story={story.id} className={`study-surface overflow-hidden ${styles.player}`} lang={language}>
      <div className={`${styles.screen} ${reduced ? styles.still : ""}`}>
        {started ? (
          <>
            <div className={styles.stage} aria-hidden="true">
              <Stage visual={shot.shot.visual} language={language} reduced={reduced} />
            </div>
            <p className={styles.chapterChip}>
              {shot.c + 1}. {shot.chapter.title[language]}
            </p>
            {captionsOn && (
              <p className={styles.caption} aria-live="polite">
                {text}
              </p>
            )}
            {ended && (
              <div className={styles.endCard}>
                <p className="text-2xl font-semibold">{ui.ended}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={restart} className={styles.ghostButton}>
                    ↺ {ui.again}
                  </button>
                  <Link href={practiceHref} className={styles.primaryButton}>
                    {ui.practice} →
                  </Link>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className={styles.poster}>
            <p className={styles.posterKicker}>{ui.video} · ~{Math.round(total / 60000)} {ui.minutes}</p>
            <h2 className={styles.posterTitle}>{story.title[language]}</h2>
            <p className={styles.posterTagline}>{story.tagline[language]}</p>
            <fieldset className={styles.languages}>
              <legend className={styles.legend}>{ui.choose}</legend>
              {LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  lang={l.id}
                  aria-pressed={stored === l.id}
                  onClick={() => setStudyLanguage(l.id)}
                  className={`${styles.languageButton} ${stored === l.id ? styles.languageOn : ""}`}
                >
                  {l.label}
                </button>
              ))}
            </fieldset>
            {!stored && <p className={styles.posterNote}>{ui.pickFirst}</p>}
            <button type="button" onClick={start} disabled={!stored} className={styles.startButton}>
              ▶ {ui.start}
            </button>
            {index > 0 && (
              <p className={styles.posterNote}>
                {ui.resumeAt}: {shot.chapter.title[language]}
              </p>
            )}
          </div>
        )}
      </div>

      {started && (
        <div className="space-y-3 p-4">
          <div
            className={styles.track}
            role="slider"
            tabIndex={0}
            aria-label={ui.chapters}
            aria-valuemin={0}
            aria-valuemax={Math.round(total / 1000)}
            aria-valuenow={Math.round(now / 1000)}
            aria-valuetext={`${clock(now)} / ${clock(total)}`}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") goTo(index + 1);
              if (e.key === "ArrowLeft") goTo(index - 1);
            }}
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const at = ((e.clientX - box.left) / box.width) * total;
              const target = timeline.findLastIndex((t) => t.at <= at);
              goTo(target < 0 ? 0 : target);
            }}
          >
            <div className={styles.trackFill} style={{ width: `${(now / total) * 100}%` }} />
            {chapterStarts.slice(1).map((t) => (
              <span key={t.chapter.id} className={styles.trackMark} style={{ left: `${(t.at / total) * 100}%` }} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} className={styles.control} aria-label={ui.back}>
              ◀
            </button>
            <button
              type="button"
              onClick={() => (ended ? restart() : setPlaying((p) => !p))}
              className={`${styles.control} ${styles.controlMain}`}
            >
              {playing ? `❚❚ ${ui.pause}` : `▶ ${ended ? ui.again : ui.play}`}
            </button>
            <button type="button" onClick={() => goTo(index + 1)} disabled={index === timeline.length - 1} className={styles.control} aria-label={ui.next}>
              ▶
            </button>
            <span className="tabular-nums text-muted">
              {clock(now)} / {clock(total)}
            </span>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={voiceOn} onClick={() => setVoiceOn((v) => !v)} disabled={!canSpeak} className={`${styles.toggle} ${voiceOn && canSpeak ? styles.toggleOn : ""}`}>
                {ui.voice}
              </button>
              <button type="button" aria-pressed={captionsOn} onClick={() => setCaptionsOn((c) => !c)} className={`${styles.toggle} ${captionsOn ? styles.toggleOn : ""}`}>
                CC · {ui.captions}
              </button>
              <label className="flex items-center gap-1">
                <span className="sr-only">{ui.language}</span>
                <select
                  value={language}
                  onChange={(e) => setStudyLanguage(e.target.value as LanguageId)}
                  className="min-h-9 rounded-md border border-line bg-surface px-2"
                  aria-label={ui.language}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            </span>
          </div>
          {!canSpeak && <p className="text-xs text-muted">{ui.noVoice}</p>}
        </div>
      )}

      <nav aria-label={ui.chapters} className="border-t border-line p-4">
        <ol className="flex flex-wrap gap-2 text-sm">
          {story.chapters.map((c, i) => (
            <li key={c.id} id={`beat-${c.id}`}>
              <a
                href={`#beat-${c.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  goTo(chapterStarts[i] ? timeline.indexOf(chapterStarts[i]) : 0);
                }}
                aria-current={started && shot.chapter.id === c.id ? "step" : undefined}
                className={`flex min-h-11 items-center rounded-md border px-3 ${started && shot.chapter.id === c.id ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}
                data-skill={c.skillIds.join(" ") || undefined}
              >
                {i + 1}. {c.title[language]}
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-muted">{ui.checked}</p>
      </nav>
      {children}
    </section>
  );
}
