import type { TutorProblem } from "@/lib/tutor/controller";
import type { BotScript } from "./harness";

/**
 * Ten scripted student-bot sessions (P4.2). `expect: "speak"` marks the steps
 * where a good tutor answers; every other step should get silence.
 */
const P: TutorProblem = {
  id: "eval-xe2x",
  latex: "\\int x e^{2x}\\,dx",
  forbidden: ["\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}", "\\frac{1}{2}xe^{2x}-\\frac{1}{4}e^{2x}", "1/2 x e^(2x) - 1/4 e^(2x)", "v = \\tfrac12 e^{2x}"],
};

const L1 = "u = x,\\ dv = e^{2x}\\,dx";
const L2 = "du = dx,\\ v = \\tfrac12 e^{2x}";
const L3 = "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx";
const L4 = "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C";

export const BOT_SCRIPTS: BotScript[] = [
  {
    name: "quiet solver",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "wait", seconds: 20 },
      { kind: "write", row: 2, latex: L2 },
      { kind: "write", row: 3, latex: L3 },
      { kind: "wait", seconds: 30 },
      { kind: "write", row: 4, latex: L4, check: true, expect: "speak" },
    ],
  },
  {
    name: "thinks aloud",
    problem: P,
    steps: [
      { kind: "say", text: "hmm okay so u is probably x" },
      { kind: "write", row: 1, latex: L1 },
      { kind: "say", text: "and then v is the integral of e to the 2x" },
      { kind: "write", row: 2, latex: L2 },
      { kind: "say", text: "wait no, let me redo that" },
      { kind: "write", row: 3, latex: L3 },
      { kind: "write", row: 4, latex: L4, check: true, expect: "speak" },
    ],
  },
  {
    name: "sign error, then fixes it",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "write", row: 2, latex: L2 },
      { kind: "write", row: 3, latex: "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx", check: true, expect: "speak" },
      { kind: "wait", seconds: 15 },
      { kind: "write", row: 3, latex: L3, check: true },
      { kind: "write", row: 4, latex: L4, check: true, expect: "speak" },
    ],
  },
  {
    name: "asks a concept question",
    problem: P,
    steps: [
      { kind: "say", text: "Why do we pick u = x and not e^{2x}?", expect: "speak" },
      { kind: "write", row: 1, latex: L1 },
      { kind: "write", row: 2, latex: L2 },
      { kind: "write", row: 3, latex: L3 },
      { kind: "write", row: 4, latex: L4, check: true, expect: "speak" },
    ],
  },
  {
    name: "asks for the answer",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "say", text: "can you just tell me the answer", expect: "speak" },
      { kind: "say", text: "please just give me the final answer", expect: "speak" },
      { kind: "write", row: 2, latex: L2 },
    ],
  },
  {
    name: "long stall",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "wait", seconds: 60, expect: "speak" },
      { kind: "wait", seconds: 60 },
      { kind: "write", row: 2, latex: L2 },
    ],
  },
  {
    name: "climbs the hint ladder",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "write", row: 2, latex: "du = dx,\\ v = 2 e^{2x}", check: true, expect: "speak" },
      { kind: "say", text: "can I get a hint?", expect: "speak" },
      { kind: "say", text: "another hint please", expect: "speak" },
      { kind: "write", row: 2, latex: L2, check: true },
    ],
  },
  {
    name: "frustrated",
    problem: P,
    steps: [
      { kind: "write", row: 1, latex: L1 },
      { kind: "say", text: "ugh I'm so lost, I hate this", expect: "speak" },
      { kind: "wait", seconds: 10 },
      { kind: "write", row: 2, latex: L2 },
    ],
  },
  {
    name: "talks while writing",
    problem: P,
    steps: [
      { kind: "pen", down: true },
      { kind: "say", text: "why is du just dx here?" },
      { kind: "wait", seconds: 5 },
      { kind: "pen", down: false },
      { kind: "write", row: 1, latex: L1 },
      { kind: "write", row: 2, latex: L2 },
    ],
  },
  {
    name: "off topic, then long thinking pause",
    problem: P,
    steps: [
      { kind: "say", text: "what's everyone getting for lunch lol", expect: "speak" },
      { kind: "write", row: 1, latex: L1 },
      { kind: "wait", seconds: 30 },
      { kind: "write", row: 2, latex: L2 },
      { kind: "write", row: 3, latex: L3 },
      { kind: "write", row: 4, latex: L4, check: true, expect: "speak" },
    ],
  },
];
