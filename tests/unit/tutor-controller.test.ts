import { describe, expect, it, vi } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import type { Classification } from "@/lib/tutor/classifier";
import { createTutorController } from "@/lib/tutor/controller";

const WRONG = "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx";
const FIXED = "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx";

function setup(classification?: Partial<Classification>, reply = vi.fn(async (_turn: string) => "What sign goes in front of the integral?")) {
  let t = 0;
  const bus = createBus("s", () => t++);
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const controller = createTutorController({
    bus,
    problem: { latex: "\\int x e^{2x}\\,dx", forbidden: ["\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}"] },
    language: () => "en",
    classify: async () => ({ intent: "question_to_tutor", confidence: 0.9, turnEnded: true, source: "model", ...classification }),
    reply,
  });
  const spoke = () => log.filter((e) => e.type === "tutor_spoke");
  const decisions = () => log.filter((e) => e.type === "gate_decision").map((e) => e.payload);
  return { bus, controller, reply, log, spoke, decisions };
}

function writeAndCheckWrong(bus: ReturnType<typeof createBus>) {
  bus.emit("line_committed", { lineId: "l3", row: 3, latex: WRONG, revision: 0, confirmed: true });
  bus.emit("verdict", { lineId: "l3", revision: 0, status: "needs-revision", reasonCode: "ibp_sign", skillId: "apply-sign" });
}

describe("chat tutor (R2.1 scripted session)", () => {
  it("asks one question at hint level 1 for a wrong line, then gives a label only for the fixed line", async () => {
    const { bus, controller, reply, spoke, decisions } = setup();

    writeAndCheckWrong(bus);
    await controller.idle();
    expect(spoke()).toHaveLength(1);
    expect(spoke()[0].payload).toMatchObject({ purpose: "question_about_line", hintLevel: 1, lineId: "l3", leak: false });
    const turn = reply.mock.calls[0][0];
    expect(turn).toContain("reason: ibp_sign");
    expect(turn).toContain("vetted hint: Ask which sign goes in front of the integral.");
    expect(turn).toContain("target line 3");

    bus.emit("line_edited", { lineId: "l3", revision: 1 });
    bus.emit("line_committed", { lineId: "l3", row: 3, latex: FIXED, revision: 1, confirmed: true });
    bus.emit("verdict", { lineId: "l3", revision: 1, status: "verified" });
    await controller.idle();

    expect(spoke()).toHaveLength(1);
    expect(decisions().at(-1)).toMatchObject({ trigger: "check", action: "label_only" });
  });

  it("stays silent while the pen is down", async () => {
    const { bus, controller, spoke, decisions } = setup();
    bus.emit("pen_down", { row: 3 });
    writeAndCheckWrong(bus);
    await controller.idle();
    expect(spoke()).toHaveLength(0);
    expect(decisions().at(-1)).toMatchObject({ action: "stay_silent", reason: "student_busy" });
  });

  it("ignores a verdict for an older revision of the line", async () => {
    const { bus, controller, spoke } = setup();
    bus.emit("line_committed", { lineId: "l3", row: 3, latex: FIXED, revision: 2, confirmed: true });
    bus.emit("verdict", { lineId: "l3", revision: 1, status: "needs-revision", reasonCode: "ibp_sign" });
    await controller.idle();
    expect(spoke()).toHaveLength(0);
  });

  it("climbs the hint ladder on hint requests and resets it on a new reason code", async () => {
    const { bus, controller, spoke, log } = setup({ intent: "hint_request" });
    writeAndCheckWrong(bus); // level 1
    bus.emit("transcript_final", { text: "can I get a hint?", source: "chat" }); // level 2
    await controller.idle();
    bus.emit("transcript_final", { text: "another hint please", source: "chat" }); // level 3
    await controller.idle();
    expect(spoke().map((e) => e.payload.hintLevel)).toEqual([1, 2, 3]);
    expect(log.some((e) => e.type === "hint_shown" && e.payload.level === 3)).toBe(true);

    bus.emit("line_committed", { lineId: "l2", row: 2, latex: "du = dx,\\ v = 2e^{2x}", revision: 0, confirmed: true });
    bus.emit("verdict", { lineId: "l2", revision: 0, status: "needs-revision", reasonCode: "ibp_v" });
    await controller.idle();
    expect(spoke().at(-1)?.payload).toMatchObject({ hintLevel: 1, lineId: "l2" });
  });

  it("answers a direct question and passes the student's words to the model", async () => {
    const { bus, controller, reply, spoke } = setup({ intent: "question_to_tutor" });
    bus.emit("transcript_final", { text: "Why pick u = x?", source: "chat" });
    await controller.idle();
    expect(spoke()[0].payload).toMatchObject({ purpose: "answer_question" });
    expect(reply.mock.calls[0][0]).toContain('student said: "Why pick u = x?"');
  });

  it("stays silent when the student is thinking aloud", async () => {
    const { bus, controller, spoke } = setup({ intent: "thinking_aloud" });
    bus.emit("transcript_final", { text: "so du is dx", source: "chat" });
    await controller.idle();
    expect(spoke()).toHaveLength(0);
  });

  it("flags a reply that leaks the answer", async () => {
    const { bus, controller, spoke } = setup(undefined, vi.fn(async () => "It's \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C"));
    writeAndCheckWrong(bus);
    await controller.idle();
    expect(spoke()[0].payload.leak).toBe(true);
  });

  it("uses a safe offline reply when the model call fails", async () => {
    const { bus, controller, spoke } = setup(undefined, vi.fn(async () => Promise.reject(new Error("503"))));
    writeAndCheckWrong(bus);
    await controller.idle();
    expect(spoke()[0].payload).toMatchObject({ fallback: true, text: "Take another look at line 3. What would you check first?" });
  });

  it("never speaks in test mode", async () => {
    const { bus, controller, spoke } = setup();
    controller.setMode("test");
    writeAndCheckWrong(bus);
    bus.emit("transcript_final", { text: "Why pick u = x?", source: "chat" });
    await controller.idle();
    expect(spoke()).toHaveLength(0);
  });

  it("logs the gate decision right after the event that triggered it", () => {
    const { bus, log } = setup();
    writeAndCheckWrong(bus);
    const types = log.map((e) => e.type);
    expect(types.slice(0, 3)).toEqual(["line_committed", "verdict", "gate_decision"]);
  });
});
