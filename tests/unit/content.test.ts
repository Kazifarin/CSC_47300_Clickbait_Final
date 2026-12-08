import { describe, expect, it } from "vitest";
import ibpSkills from "@/content/calc2/integration-by-parts/skills.json";
import ibpMistakes from "@/content/calc2/integration-by-parts/mistakes.json";
import ibpLesson from "@/content/calc2/integration-by-parts/lesson.json";
import { IBP_REASON_CODES } from "@/lib/checker/calculus/reason-codes";

// Skill IDs tie lessons, checker verdicts and rubric items together.
// If these drift apart, "Replay that step" breaks.
describe("skill IDs line up", () => {
  const ibpIds = new Set(ibpSkills.skills.map((s) => s.id));

  it("every IBP mistake points to a real skill and reason code", () => {
    for (const m of ibpMistakes.mistakes) {
      expect(ibpIds.has(m.skillId)).toBe(true);
      expect(m.reasonCode in IBP_REASON_CODES).toBe(true);
    }
  });

  it("every IBP lesson beat points to real skills", () => {
    for (const b of ibpLesson.beats) for (const id of b.skillIds) expect(ibpIds.has(id)).toBe(true);
  });
});
