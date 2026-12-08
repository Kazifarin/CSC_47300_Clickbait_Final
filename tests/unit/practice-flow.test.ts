import { describe, expect, it, vi } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { createTutorController, type TutorProblem } from "@/lib/tutor/controller";
import { decide } from "@/lib/tutor/gate";

const P1: TutorProblem = { id: "p1", latex: "\\int x e^{2x}\\,dx", forbidden: ["\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}"] };
const P2: TutorProblem = { id: "p2", latex: "\\int x \\cos x\\,dx", forbidden: ["x \\sin x + \\cos x"] };

function setup(options: { intent?: string; grounding?: boolean } = {}) {
  let clock = 0;
  const bus = createBus("s", () => clock);
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const reply = vi.fn(async (_turn: string) => "A short tutor reply.");
  const controller = createTutorController({
    bus,
    problem: P1,
    language: () => "en",
    now: () => clock,
    classify: async () => ({ intent: (options.intent ?? "question_to_tutor") as never, confidence: 0.9, turnEnded: true, source: "model" }),
    reply,
    grounding: options.grounding
      ? () => [{ sentence: "Choose u as the factor that gets simpler when differentiated.", sourceName: "your notes", page: 4 }]
      : undefined,
  });
  return {
    bus,
    controller,
    reply,
    log,
    advance: (ms: number) => (clock += ms),
    spoke: () => log.filter((e) => e.type === "tutor_spoke"),
    ofType: (t: SessionEvent["type"]) => log.filter((e) => e.type === t),
  };
}

function solveProblem(bus: ReturnType<typeof createBus>, id: string, { flagged }: { flagged: boolean }) {
  bus.emit("line_committed", { lineId: `${id}-3`, row: 3, latex: "x", revision: 0, confirmed: true });
  if (flagged) {
    bus.emit("verdict", { lineId: `${id}-3`, revision: 0, status: "needs-revision", reasonCode: "ibp_sign", skillId: "apply-sign" });
    bus.emit("line_edited", { lineId: `${id}-3`, revision: 1 });
    bus.emit("line_committed", { lineId: `${id}-3`, row: 3, latex: "y", revision: 1, confirmed: true });
    bus.emit("verdict", { lineId: `${id}-3`, revision: 1, status: "verified" });
  }
  bus.emit("line_committed", { lineId: `${id}-4`, row: 4, latex: "z + C", revision: 0, confirmed: true });
  bus.emit("verdict", { lineId: `${id}-4`, revision: 0, status: "verified", final: true });
}

describe("gate: opening line", () => {
  it("speaks an opening line at session start, but not in a Test", () => {
    const base = { mode: "practice" as const, studentBusy: false, studentSpeaking: false, tutorSpeaking: false, hintLevel: 0 as const, stallOfferedThisProblem: false };
    expect(decide(base, { kind: "session_start" })).toEqual({ action: "speak", purpose: "opening", hintLevel: 0 });
    expect(decide({ ...base, mode: "test" }, { kind: "session_start" }).action).toBe("stay_silent");
  });
});

describe("Practice flow (R4.1)", () => {
  it("opens with one line when the session starts", async () => {
    const { controller, spoke, ofType } = setup();
    controller.start();
    await controller.idle();
    expect(ofType("problem_started")).toHaveLength(1);
    expect(spoke().map((e) => e.payload.purpose)).toEqual(["opening"]);
  });

  it("offers help once per problem after a 45-second stall with an open line", async () => {
    const { bus, controller, advance, spoke } = setup();
    bus.emit("line_committed", { lineId: "l4", row: 4, latex: "= ...", revision: 0, confirmed: true });
    advance(44_000);
    controller.tick();
    expect(spoke()).toHaveLength(0);

    advance(2_000);
    controller.tick();
    advance(60_000);
    controller.tick();
    await controller.idle();
    expect(spoke().map((e) => e.payload.purpose)).toEqual(["offer_help"]);
  });

  it("does not offer help while the pen is down, or with every line verified", async () => {
    const { bus, controller, advance, spoke } = setup();
    bus.emit("line_committed", { lineId: "l1", row: 1, latex: "u = x", revision: 0, confirmed: true });
    bus.emit("verdict", { lineId: "l1", revision: 0, status: "verified" });
    advance(60_000);
    controller.tick();
    bus.emit("line_committed", { lineId: "l2", row: 2, latex: "du", revision: 0, confirmed: true });
    bus.emit("pen_down", { row: 2 });
    advance(60_000);
    controller.tick();
    await controller.idle();
    expect(spoke()).toHaveLength(0);
  });

  it("publishes problem_solved and gives a recap when the final line verifies", async () => {
    const { bus, controller, spoke, ofType } = setup();
    solveProblem(bus, "p1", { flagged: true });
    await controller.idle();
    expect(ofType("problem_solved")[0].payload).toMatchObject({ problemId: "p1", hintsGiven: 1, linesFixed: [3], skills: ["apply-sign"] });
    expect(spoke().map((e) => e.payload.purpose)).toEqual(["question_about_line", "recap"]);
  });

  it("completes Practice after 2 problems solved with at most one hint each", async () => {
    const { bus, controller, ofType } = setup();
    solveProblem(bus, "p1", { flagged: true });
    expect(ofType("practice_complete")).toHaveLength(0);
    controller.nextProblem(P2);
    solveProblem(bus, "p2", { flagged: false });
    await controller.idle();
    expect(ofType("practice_complete")).toHaveLength(1);
    expect(ofType("practice_complete")[0].payload).toEqual({ problems: 2, linesFixed: 1, skills: ["apply-sign"], hintsUsed: 1 });
  });

  it("doesn't count a problem that needed more than one hint", async () => {
    const { bus, controller, ofType } = setup({ intent: "hint_request" });
    bus.emit("line_committed", { lineId: "p1-3", row: 3, latex: "x", revision: 0, confirmed: true });
    bus.emit("verdict", { lineId: "p1-3", revision: 0, status: "needs-revision", reasonCode: "ibp_sign" });
    bus.emit("transcript_final", { text: "hint please", source: "chat" });
    await controller.idle();
    solveProblem(bus, "p1", { flagged: false });
    controller.nextProblem(P2);
    solveProblem(bus, "p2", { flagged: false });
    await controller.idle();
    expect(ofType("practice_complete")).toHaveLength(0);
  });

  it("resets the hint level and stall offer for a new problem", async () => {
    const { bus, controller, advance, spoke } = setup();
    bus.emit("line_committed", { lineId: "a", row: 1, latex: "x", revision: 0, confirmed: true });
    advance(50_000);
    controller.tick();
    controller.nextProblem(P2);
    expect(controller.state.hintLevel).toBe(0);
    bus.emit("line_committed", { lineId: "b", row: 1, latex: "x", revision: 0, confirmed: true });
    advance(50_000);
    controller.tick();
    await controller.idle();
    expect(spoke().map((e) => e.payload.purpose)).toEqual(["offer_help", "offer_help"]);
  });
});

describe("grounding and Test lock (R4.2)", () => {
  it("answers a concept question from the course materials and asks for the source", async () => {
    const { bus, controller, reply } = setup({ grounding: true });
    bus.emit("transcript_final", { text: "Why pick u = x?", source: "chat" });
    await controller.idle();
    const turn = reply.mock.calls[0][0];
    expect(turn).toContain("course materials:");
    expect(turn).toContain("[your notes, page 4]");
    expect(turn).toContain("name the source");
  });

  it("keeps the gate closed in Test mode, including the opening and stall offers", async () => {
    const { bus, controller, advance, spoke } = setup();
    controller.setMode("test");
    controller.start();
    bus.emit("line_committed", { lineId: "l1", row: 1, latex: "x", revision: 0, confirmed: true });
    advance(60_000);
    controller.tick();
    solveProblem(bus, "p1", { flagged: true });
    await controller.idle();
    expect(spoke()).toHaveLength(0);
  });
});
