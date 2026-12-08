import { describe, expect, it } from "vitest";
import type { Course } from "@/lib/contracts";
import { applyEdits, dailyPlan, moveTopic, NO_EDITS, recordAttempt, renameTopic, setOnExam, standing, type Attempt } from "@/lib/study/plan";
import { IBP_WARMUP, scoreWarmUp, teachBackReply } from "@/lib/study/warmup";
import { sampleCourseMap } from "@/lib/ingest/sample";

const attempt = (earned: number, possible = 19): Attempt => ({ at: "2026-12-05T10:00:00Z", seed: 1, earned, possible, questions: 4, bySkill: {} });

async function calc(): Promise<Course> {
  return (await sampleCourseMap("calc2"))!.course;
}

describe("map edits (F2.1)", () => {
  it("reorder, rename and Not on my exam apply on top of the built map", async () => {
    const course = await calc();
    let edits = moveTopic(course, NO_EDITS, "integration-techniques", "partial-fractions", 0);
    edits = renameTopic(edits, "integration-by-parts", "IBP");
    edits = setOnExam(edits, "arc-length", false);
    const edited = applyEdits(course, JSON.parse(JSON.stringify(edits)));
    expect(edited.units[0].topics.map((t) => t.id)).toEqual(["partial-fractions", "integration-by-parts", "trig-integrals", "trig-substitution"]);
    expect(edited.units[0].topics[1].name).toBe("IBP");
    expect(edited.units[1].topics.find((t) => t.id === "arc-length")?.onExam).toBe(false);
    expect(applyEdits(edited, setOnExam(edits, "arc-length", true)).units[1].topics.every((t) => t.onExam)).toBe(true);
  });

  it("moving a topic into another unit is ignored", async () => {
    const course = await calc();
    expect(moveTopic(course, NO_EDITS, "sequences-and-series", "integration-by-parts", 0)).toBe(NO_EDITS);
  });
});

describe("dashboard (F4.2)", () => {
  it("shows 1 of 10 topics assessed, with no single readiness number", async () => {
    const course = await calc();
    const s = standing(course, { "integration-by-parts": recordAttempt(undefined, attempt(12)) });
    expect([s.assessed, s.required]).toEqual([1, 10]);
    expect(s.readiness).toBeUndefined();
    const ibp = s.topics.find((t) => t.topic.id === "integration-by-parts")!;
    expect(ibp.needsReview).toBe(true);
  });

  it("not-on-exam topics leave the count; first attempt is kept beside the latest", async () => {
    const course = applyEdits(await calc(), setOnExam(NO_EDITS, "arc-length", false));
    expect(standing(course, {}).required).toBe(9);
    const a = recordAttempt(recordAttempt(undefined, attempt(9)), attempt(17));
    expect([a.first.earned, a.latest.earned, a.count]).toEqual([9, 17, 2]);
  });

  it("the daily plan puts weak topics first, review last, and fits before the exam", async () => {
    const course = await calc();
    const plan = dailyPlan(course, { "integration-by-parts": recordAttempt(undefined, attempt(19)) }, "2026-12-10", "2026-12-05");
    expect(plan.length).toBeLessThanOrEqual(5);
    expect(plan[0].date).toBe("2026-12-05");
    const flat = plan.flatMap((d) => d.topics);
    expect(flat).toHaveLength(10);
    expect(flat.at(-1)).toMatchObject({ id: "integration-by-parts", reason: expect.stringContaining("Review") });
    expect(dailyPlan(course, {}, "2026-12-01", "2026-12-05")).toEqual([]);
  });
});

describe("warm-up and teach-back (F5.2)", () => {
  it("scores the two prerequisite questions and names what was missed", () => {
    expect(scoreWarmUp({ "product-rule": 0, "u-sub": 0 })).toMatchObject({ correct: 2, total: 2 });
    expect(scoreWarmUp({ "product-rule": 1 }).missed.map((q) => q.prerequisite)).toEqual(["derivatives", "u-substitution"]);
    expect(IBP_WARMUP).toHaveLength(2);
  });

  it("teach-back says what the sentence covered", () => {
    const r = teachBackReply("You pick u and dv, then it's uv minus the integral of v du, which should be easier.");
    expect(r.covered).toHaveLength(3);
    expect(r.missing).toEqual(["it comes from the product rule"]);
  });
});
