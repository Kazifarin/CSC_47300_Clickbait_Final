import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import { applyLine, checkIbpLine, contextForProblem } from "@/lib/checker/calculus/ibp";

/**
 * The integration-by-parts lesson script (M3.1): frames, captions and
 * narration for each beat in lesson.json. u is blue, dv is orange, and the
 * minus sign pulses in the assembly beat.
 */
export interface LessonFrame {
  latex: string;
  caption: string;
}

export interface LessonBeat {
  id: string;
  title: string;
  skillIds: string[];
  frames: LessonFrame[];
}

const U = "#2563eb";
const DV = "#ea580c";

const FRAMES: Record<string, LessonFrame[]> = {
  origin: [
    { latex: "(uv)' = u'v + uv'", caption: "Start from the product rule." },
    { latex: "uv = \\int v\\,du + \\int u\\,dv", caption: "Integrate both sides: each term becomes an integral." },
    { latex: "\\int u\\,dv = uv - \\int v\\,du", caption: "Rearrange. This is integration by parts: it trades one integral for another." },
  ],
  choose: [
    { latex: "\\int x\\,e^{2x}\\,dx", caption: "Our example. Which factor gets simpler when we differentiate it?" },
    {
      latex: `\\int \\color{${U}}{x}\\;\\color{${DV}}{e^{2x}\\,dx}`,
      caption: "x does, so u is x, in blue. Everything else, e to the 2x dx, is dv, in orange.",
    },
  ],
  transform: [
    { latex: `\\color{${U}}{u = x} \\;\\Rightarrow\\; du = dx`, caption: "Differentiate u to get du." },
    { latex: `\\color{${DV}}{dv = e^{2x}\\,dx} \\;\\Rightarrow\\; v = \\tfrac12 e^{2x}`, caption: "Integrate dv to get v. Check it: the derivative of one half e to the 2x is e to the 2x." },
  ],
  assemble: [
    { latex: "\\int u\\,dv = uv \\htmlClass{minus}{-} \\int v\\,du", caption: "Now fill in the formula. Watch the minus sign: it's the step most often lost." },
    {
      latex: "\\int x e^{2x}\\,dx = \\tfrac12 x e^{2x} \\htmlClass{minus}{-} \\int \\tfrac12 e^{2x}\\,dx",
      caption: "u times v, minus the integral of v du.",
    },
  ],
  finish: [
    { latex: "\\int \\tfrac12 e^{2x}\\,dx = \\tfrac14 e^{2x}", caption: "The integral that's left is easier." },
    { latex: "\\int x e^{2x}\\,dx = \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C", caption: "Put it together, and add plus C: an indefinite integral is a whole family of answers." },
  ],
  verify: [
    {
      latex: "\\frac{d}{dx}\\left(\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}\\right) = \\tfrac12 e^{2x} + x e^{2x} - \\tfrac12 e^{2x} = x e^{2x}",
      caption: "Always check by differentiating. We get the integrand back, so the answer is right.",
    },
  ],
};

export const IBP_LESSON: LessonBeat[] = lesson.beats.map((b) => ({ id: b.id, title: b.title, skillIds: b.skillIds, frames: FRAMES[b.id] ?? [] }));

/** The worked example as pad lines, checked before the lesson is shown. */
export const EXAMPLE_LINES = [
  "u = x,\\ dv = e^{2x}\\,dx",
  "du = dx,\\ v = \\tfrac12 e^{2x}",
  "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx",
  "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C",
];

/** True when every line of the example verifies with the checker. */
export function verifyLessonExample(problemLatex = lesson.example, lines = EXAMPLE_LINES): boolean {
  let ctx = contextForProblem(problemLatex);
  for (const line of lines) {
    if (checkIbpLine(ctx, line).status !== "verified") return false;
    ctx = applyLine(ctx, line);
  }
  return true;
}
