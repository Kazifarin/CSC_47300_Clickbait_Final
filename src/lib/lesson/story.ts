import type { LanguageId } from "@/lib/i18n/languages";

/**
 * Story videos for the Watch tab: a narrated, animated lesson in chapters.
 * Each shot is one picture on the stage plus one or two sentences of
 * narration, in every study language. Chapters keep the lesson's beat ids,
 * so "Replay that step" links (#beat-<id>) still land on the right moment.
 * Math and algorithm states in a story are checked by tests before it ships.
 */
export type Localized = Record<LanguageId, string>;

export interface StoryShot<V> {
  visual: V;
  /** Narration, also shown as the caption. Written to be spoken: no LaTeX. */
  say: Localized;
}

export interface StoryChapter<V> {
  id: string;
  title: Localized;
  skillIds: string[];
  shots: StoryShot<V>[];
}

export interface StorySummary {
  heading: Localized;
  intro: Localized;
  steps: { title: Localized; body: Localized }[];
  /** Key formula or rule, as LaTeX (never translated). */
  keyLatex?: string;
  keyLabel: Localized;
  mistake: Localized;
  tryIt: Localized;
}

export interface Story<V> {
  id: string;
  title: Localized;
  tagline: Localized;
  chapters: StoryChapter<V>[];
  summary: StorySummary;
}

/** Narration speed used for timing when the voice is off, in words per second. */
const WORDS_PER_SECOND = 2.5;

/** How long a shot stays up without narration, in ms. */
export function shotMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3500, Math.round((words / WORDS_PER_SECOND) * 1000) + 1200);
}

/** Estimated running time of a story in one language, in ms. */
export function storyMs(story: Story<unknown>, language: LanguageId): number {
  return story.chapters.reduce((n, c) => n + c.shots.reduce((m, s) => m + shotMs(s.say[language]), 0), 0);
}

/** Flat list of shots with their chapter and start time, for the timeline. */
export function storyTimeline<V>(story: Story<V>, language: LanguageId) {
  let at = 0;
  return story.chapters.flatMap((chapter, c) =>
    chapter.shots.map((shot, s) => {
      const ms = shotMs(shot.say[language]);
      const entry = { chapter, c, s, shot, at, ms };
      at += ms;
      return entry;
    }),
  );
}
