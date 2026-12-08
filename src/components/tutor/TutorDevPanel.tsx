"use client";

import { useState } from "react";
import { EventLog } from "@/components/session/EventLog";
import { clearEvents } from "@/lib/session/store";
import { useSession } from "@/lib/session/use-session";
import type { GroundingSentence } from "@/lib/tutor/context";
import type { TutorProblem } from "@/lib/tutor/controller";
import { TutorPanel } from "./TutorPanel";

const SESSION_ID = "dev-tutor";

interface Script {
  problem: TutorProblem;
  lines: [string, string];
  wrong: string;
  fixed: string;
  final: string;
}

/** Two scripted problems, standing in for the pad and checker until they merge. */
const SCRIPTS: Script[] = [
  {
    problem: {
      id: "ibp-1",
      latex: "\\int x e^{2x}\\,dx",
      forbidden: ["\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}", "1/2 x e^(2x) - 1/4 e^(2x)", "x e^(2x)/2 - e^(2x)/4"],
    },
    lines: ["u = x,\\ dv = e^{2x}\\,dx", "du = dx,\\ v = \\tfrac12 e^{2x}"],
    wrong: "= \\tfrac12 x e^{2x} + \\int \\tfrac12 e^{2x}\\,dx",
    fixed: "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx",
    final: "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C",
  },
  {
    problem: {
      id: "ibp-2",
      latex: "\\int x \\cos x\\,dx",
      forbidden: ["x \\sin x + \\cos x", "x sin x + cos x"],
    },
    lines: ["u = x,\\ dv = \\cos x\\,dx", "du = dx,\\ v = \\sin x"],
    wrong: "= x \\sin x + \\int \\sin x\\,dx",
    fixed: "= x \\sin x - \\int \\sin x\\,dx",
    final: "= x \\sin x + \\cos x + C",
  },
];

/** Stand-in for the F2.2 topic summary, to test grounded answers (R4.2). */
const GROUNDING: GroundingSentence[] = [
  { sentence: "Choose u as the factor that gets simpler when differentiated, following LIATE.", sourceName: "your notes", page: 1 },
  { sentence: "Integration by parts comes from integrating the product rule and rearranging.", sourceName: "your notes", page: 1 },
];

/**
 * Dev check for R2.1, R3.1 and R4.1 before the real pad and checker merge: a
 * scripted pad publishes the same events the pad will, and the tutor reacts.
 */
export function TutorDevPanel() {
  const { bus, events, loaded } = useSession(SESSION_ID);
  const [index, setIndex] = useState(0);
  const script = SCRIPTS[index % SCRIPTS.length];
  const p = script.problem.id;

  const commit = (lineId: string, row: number, latex: string, revision = 0) =>
    bus.emit("line_committed", { lineId, row, latex, revision, confirmed: true, source: "typed" });

  const steps = [
    {
      label: "Write lines 1–2",
      run: () => {
        commit(`${p}-l1`, 1, script.lines[0]);
        commit(`${p}-l2`, 2, script.lines[1]);
        bus.emit("verdict", { lineId: `${p}-l1`, revision: 0, status: "verified" });
        bus.emit("verdict", { lineId: `${p}-l2`, revision: 0, status: "verified" });
      },
    },
    {
      label: "Write line 3 (wrong sign)",
      run: () => {
        bus.emit("pen_down", { row: 3 });
        commit(`${p}-l3`, 3, script.wrong);
        bus.emit("pen_up", { row: 3 });
      },
    },
    {
      label: "Check line 3",
      run: () => {
        bus.emit("check_requested", { lineId: `${p}-l3`, revision: 0 });
        bus.emit("verdict", { lineId: `${p}-l3`, revision: 0, status: "needs-revision", reasonCode: "ibp_sign", skillId: "apply-sign" });
      },
    },
    {
      label: "Fix line 3 and check",
      run: () => {
        bus.emit("line_edited", { lineId: `${p}-l3`, revision: 1 });
        commit(`${p}-l3`, 3, script.fixed, 1);
        bus.emit("check_requested", { lineId: `${p}-l3`, revision: 1 });
        bus.emit("verdict", { lineId: `${p}-l3`, revision: 1, status: "verified", skillId: "apply-sign" });
      },
    },
    {
      label: "Write and check final answer",
      run: () => {
        commit(`${p}-l4`, 4, script.final);
        bus.emit("check_requested", { lineId: `${p}-l4`, revision: 0 });
        bus.emit("verdict", { lineId: `${p}-l4`, revision: 0, status: "verified", skillId: "constant-or-bounds", final: true });
      },
    },
    { label: "Next problem", run: () => setIndex((i) => i + 1) },
    { label: "Pen down", run: () => bus.emit("pen_down", { row: 5 }) },
    { label: "Pen up", run: () => bus.emit("pen_up", { row: 5 }) },
  ];

  return (
    <div className="grid gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="mb-1 text-sm font-semibold">Scripted pad · problem {index + 1}</h2>
        <p className="mb-2 font-mono text-xs text-muted">{script.problem.latex}</p>
        <div className="flex flex-wrap gap-2">
          {steps.map((s) => (
            <button key={s.label} type="button" onClick={s.run} className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-paper">
              {s.label}
            </button>
          ))}
        </div>
      </section>
      <TutorPanel
        bus={bus}
        events={events}
        problem={script.problem}
        grounding={GROUNDING}
        onPracticeAction={(action) => {
          if (action === "next-problem") setIndex((i) => i + 1);
        }}
      />
      <EventLog
        events={events}
        loaded={loaded}
        onClear={async () => {
          await clearEvents(SESSION_ID);
          window.location.reload();
        }}
      />
    </div>
  );
}
