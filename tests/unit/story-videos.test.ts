import katex from "katex";
import { describe, expect, it } from "vitest";
import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import { beatForSkill } from "@/lib/evaluator/feedback";
import { verifyProblem } from "@/lib/generator/ibp";
import { LANGUAGES } from "@/lib/i18n/languages";
import { IBP_STORY } from "@/lib/lesson/stories/ibp-story";
import { storyMs, type Story } from "@/lib/lesson/story";

const STORIES = [IBP_STORY] as Story<unknown>[];
const renders = (latex: string) =>
  katex.renderToString(latex, { throwOnError: true, trust: (ctx) => ctx.command === "\\htmlClass", strict: "ignore" });

describe("story videos", () => {
  it.each(STORIES.map((s) => [s.id, s] as const))("%s: every shot, title and summary line exists in every language", (_id, story) => {
    const texts = [
      story.title,
      story.tagline,
      ...story.chapters.flatMap((c) => [c.title, ...c.shots.map((s) => s.say)]),
      story.summary.heading,
      story.summary.intro,
      story.summary.keyLabel,
      story.summary.mistake,
      story.summary.tryIt,
      ...story.summary.steps.flatMap((s) => [s.title, s.body]),
    ];
    for (const t of texts) for (const l of LANGUAGES) expect(t[l.id]?.trim(), JSON.stringify(t)).toBeTruthy();
    // Narration is read aloud: no LaTeX in it.
    for (const c of story.chapters) for (const s of c.shots) for (const l of LANGUAGES) expect(s.say[l.id]).not.toMatch(/\\|[{}^]/);
    expect(new Set(story.chapters.map((c) => c.id)).size).toBe(story.chapters.length);
  });

  it.each(STORIES.map((s) => [s.id, s] as const))("%s runs 2 to 4 minutes in every language", (_id, story) => {
    for (const l of LANGUAGES) {
      const ms = storyMs(story, l.id);
      expect(ms, `${l.id}: ${Math.round(ms / 1000)}s`).toBeGreaterThanOrEqual(120_000);
      expect(ms, `${l.id}: ${Math.round(ms / 1000)}s`).toBeLessThanOrEqual(240_000);
    }
  });

  it("every formula on screen typesets", () => {
    const latex = JSON.stringify([IBP_STORY.chapters, IBP_STORY.summary.keyLatex]).match(/"latex":"((?:[^"\\]|\\.)*)"/g) ?? [];
    expect(latex.length).toBeGreaterThan(10);
    for (const m of latex) expect(() => renders(JSON.parse(`{${m}}`).latex)).not.toThrow();
    expect(() => renders(IBP_STORY.summary.keyLatex!)).not.toThrow();
  });
});

describe("integration-by-parts story", () => {
  it("keeps every lesson beat as a chapter, so Replay links still land", () => {
    const ids = IBP_STORY.chapters.map((c) => c.id);
    for (const beat of lesson.beats) expect(ids).toContain(beat.id);
    for (const skill of ["choose-method", "choose-u-dv", "find-du-v", "apply-sign", "finish-integral", "constant-or-bounds"]) {
      expect(ids).toContain(beatForSkill(skill));
    }
  });

  it("the answer it shows passes the checker", () => {
    const answerShot = IBP_STORY.chapters.find((c) => c.id === "finish")!.shots.find((s) => s.visual.kind === "math" && s.visual.latex.includes("+ C"))!;
    const latex = (answerShot.visual as { latex: string }).latex.split("=")[1].replace(/\\tfrac/g, "\\frac").replace(/\s+/g, "");
    expect(verifyProblem({ integrandLatex: "x e^{2x}", answerLatex: latex })).toBe(true);
    expect(verifyProblem({ integrandLatex: "x e^{2x}", answerLatex: latex.replace("-", "+") })).toBe(false);
  });
});

