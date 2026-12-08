"use client";

import { clearEvents } from "@/lib/session/store";
import { useSession } from "@/lib/session/use-session";
import { EventLog } from "./EventLog";

const SESSION_ID = "dev-session";

/**
 * R1.1 check: a stub pad and a stub tutor publish on the same bus; the log
 * below reads every event back and survives a page reload.
 */
export function SessionDevPanel() {
  const { bus, events, loaded } = useSession(SESSION_ID);
  const lastLine = 3;

  const pad = [
    { label: "Pen down", run: () => bus.emit("pen_down", { row: lastLine }) },
    { label: "Pen up", run: () => bus.emit("pen_up", { row: lastLine }) },
    { label: "Commit line", run: () => bus.emit("line_committed", { lineId: "l3", row: lastLine, latex: "x e^{2x}", confidence: 0.92 }) },
    { label: "Check this step", run: () => bus.emit("check_requested", { lineId: "l3", revision: 0 }) },
  ];
  const tutor = [
    { label: "Verdict (stub checker)", run: () => bus.emit("verdict", { lineId: "l3", revision: 0, status: "needs-revision", reasonCode: "ibp_sign", skillId: "apply-sign" }) },
    { label: "Tutor spoke", run: () => bus.emit("tutor_spoke", { text: "What sign goes in front of the integral on line 3?" }) },
    { label: "Tutor interrupted", run: () => bus.emit("tutor_interrupted", {}) },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <ButtonGroup title="Stub pad" buttons={pad} />
        <ButtonGroup title="Stub tutor" buttons={tutor} />
      </div>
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

function ButtonGroup({ title, buttons }: { title: string; buttons: { label: string; run: () => void }[] }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {buttons.map((b) => (
          <button key={b.label} type="button" onClick={b.run} className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-paper">
            {b.label}
          </button>
        ))}
      </div>
    </section>
  );
}
