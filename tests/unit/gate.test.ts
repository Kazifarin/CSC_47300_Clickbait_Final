import { describe, expect, it } from "vitest";
import { decide, type GateState } from "@/lib/tutor/gate";

const base: GateState = {
  mode: "practice",
  studentBusy: false,
  studentSpeaking: false,
  tutorSpeaking: false,
  hintLevel: 0,
  stallOfferedThisProblem: false,
};

describe("Response Gate", () => {
  it("never speaks in test mode", () => {
    const d = decide({ ...base, mode: "test" }, { kind: "check", lineId: "l3", readingConfirmed: true, verdict: "needs-revision" });
    expect(d).toEqual({ action: "stay_silent", reason: "test_mode" });
  });

  it("stays silent while the pen is down", () => {
    const d = decide({ ...base, studentBusy: true }, { kind: "check", lineId: "l3", readingConfirmed: true, verdict: "needs-revision" });
    expect(d.action).toBe("stay_silent");
  });

  it("stops audio when the student cuts in", () => {
    expect(decide({ ...base, tutorSpeaking: true }, { kind: "activity" })).toEqual({ action: "stop_audio" });
  });

  it("asks for confirmation before checking an unconfirmed reading", () => {
    expect(decide(base, { kind: "check", lineId: "l3", readingConfirmed: false })).toEqual({ action: "confirm_reading", lineId: "l3" });
  });

  it("shows only a label for a verified line", () => {
    expect(decide(base, { kind: "check", lineId: "l1", readingConfirmed: true, verdict: "verified" })).toEqual({ action: "label_only" });
  });

  it("asks one question at hint level 1 for a wrong line", () => {
    const d = decide(base, { kind: "check", lineId: "l3", readingConfirmed: true, verdict: "needs-revision" });
    expect(d).toMatchObject({ action: "speak", purpose: "question_about_line", hintLevel: 1, lineId: "l3" });
  });

  it("stays silent for thinking aloud", () => {
    const d = decide(base, { kind: "utterance", intent: "thinking_aloud", confidence: 0.9, turnEnded: true });
    expect(d.action).toBe("stay_silent");
  });

  it("waits for the turn to end before answering", () => {
    const d = decide(base, { kind: "utterance", intent: "question_to_tutor", confidence: 0.9, turnEnded: false });
    expect(d).toEqual({ action: "stay_silent", reason: "turn_not_ended" });
  });

  it("moves one hint level up per request and caps at 3", () => {
    const d1 = decide({ ...base, hintLevel: 1 }, { kind: "utterance", intent: "hint_request", confidence: 0.9, turnEnded: true });
    expect(d1).toMatchObject({ purpose: "next_hint", hintLevel: 2 });
    const d3 = decide({ ...base, hintLevel: 3 }, { kind: "utterance", intent: "hint_request", confidence: 0.9, turnEnded: true });
    expect(d3).toMatchObject({ hintLevel: 3 });
  });

  it("offers help once per problem after a long stall", () => {
    const stall = { kind: "stall", seconds: 50, hasOpenLine: true } as const;
    expect(decide(base, stall)).toMatchObject({ action: "speak", purpose: "offer_help" });
    expect(decide({ ...base, stallOfferedThisProblem: true }, stall).action).toBe("stay_silent");
  });
});
