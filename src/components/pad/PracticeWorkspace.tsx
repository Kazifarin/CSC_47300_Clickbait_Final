"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { MathPad } from "@/components/pad/MathPad";
import { Tex } from "@/components/pad/Tex";
import { TutorPanel } from "@/components/tutor/TutorPanel";
import { ProblemGenerator, type GeneratedProblem } from "@/lib/generator/ibp";
import { useSession } from "@/lib/session/use-session";
import type { TutorProblem } from "@/lib/tutor/controller";

/**
 * Calc II Practice: the pad and the tutor on one session bus. Starts with a
 * sibling of the lesson example, then generated problems. The answer is only
 * used by the tutor's leak check; it is never shown.
 */
const SIBLING: GeneratedProblem = {
  id: "sibling",
  skillIds: [],
  latex: "\\int x e^{3x}\\,dx",
  integrandLatex: "xe^{3x}",
  answerLatex: "\\frac{1}{3}xe^{3x}-\\frac{1}{9}e^{3x}+C",
  mode: "practice",
  template: "x^n e^ax",
};

const toTutor = (p: GeneratedProblem): TutorProblem => ({ id: p.id, latex: p.latex, forbidden: [p.answerLatex.replace(/\+C$/, "")] });

export function PracticeWorkspace({ sessionId, onReplay }: { sessionId: string; onReplay?: () => void }) {
  const { bus, events } = useSession(sessionId);
  const generator = useMemo(() => new ProblemGenerator(hash(sessionId)), [sessionId]);
  // "Try one problem" from a Test result arrives with ?skill=<id> (F4.1).
  const skill = useSearchParams().get("skill");
  const [problem, setProblem] = useState<GeneratedProblem>(() => (skill ? firstFor(generator, skill) : SIBLING));
  const [count, setCount] = useState(1);

  const next = () => {
    setProblem(generator.next());
    setCount((c) => c + 1);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-3">
        <div className="study-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h2 key={problem.id} className="study-enter min-w-0 text-lg font-semibold">
            <span className="block text-xs font-medium text-muted">Problem {count}</span>
            <Tex latex={problem.latex} />
          </h2>
          <button type="button" onClick={next} className="study-action">
            New problem
          </button>
        </div>
        <MathPad key={problem.id} bus={bus} problemLatex={problem.latex} idPrefix={problem.id} />
      </div>
      <TutorPanel
        bus={bus}
        events={events}
        problem={toTutor(problem)}
        onPracticeAction={(a) => {
          if (a === "next-problem") next();
          if (a === "replay-lesson") onReplay?.();
        }}
      />
    </div>
  );
}

function firstFor(generator: ProblemGenerator, skillId: string): GeneratedProblem {
  try {
    return generator.next(skillId === "constant-or-bounds" ? { template: "definite" } : { skillId });
  } catch {
    return SIBLING;
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
