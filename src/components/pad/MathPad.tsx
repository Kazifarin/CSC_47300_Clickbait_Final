"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { VerdictStatus } from "@/lib/contracts";
import type { SessionBus } from "@/lib/session/bus";
import { PadController, type CheckFn, type PadRow } from "@/lib/pad/pad-controller";
import { MathField } from "./MathField";

/**
 * The work pad. One row is one step, typed in a math field. "Check this step"
 * (or Enter) runs the checker on that row with the rows above as context.
 * A screen reader hears each check result once. In a Test there are no labels
 * and no Check button: rows are only collected for scoring.
 */
const LABELS: Record<VerdictStatus, { icon: string; word: string; tone: string }> = {
  verified: { icon: "✓", word: "Checked", tone: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  "needs-revision": { icon: "✗", word: "Take another look", tone: "text-amber-800 bg-amber-50 border-amber-200" },
  incomplete: { icon: "…", word: "Unfinished", tone: "text-slate-700 bg-slate-50 border-slate-200" },
  unsupported: { icon: "?", word: "Can't check this form yet", tone: "text-slate-700 bg-slate-50 border-slate-200" },
  "cant-read": { icon: "?", word: "Can't read this line", tone: "text-slate-700 bg-slate-50 border-slate-200" },
};

/** The tutor stays quiet while the student types; one "typing" event every half second is enough. */
const TYPING_EVENT_MS = 500;

export function MathPad({
  bus,
  problemLatex,
  mode = "practice",
  rows: rowCount = 6,
  check,
  idPrefix,
  onReady,
}: {
  bus: SessionBus;
  problemLatex: string;
  mode?: "practice" | "test";
  rows?: number;
  check?: CheckFn;
  /** Prefix for line IDs (e.g. the problem ID), so lines in the session log stay distinct. */
  idPrefix?: string;
  /** Hands the controller to the parent (the Test collects answer lines from it). */
  onReady?: (pad: PadController) => void;
}) {
  const pad = useMemo(
    () => new PadController({ bus, problemLatex, rows: rowCount, check, showLabels: mode !== "test", idPrefix }),
    [bus, problemLatex, rowCount, check, mode, idPrefix],
  );
  const rows = useSyncExternalStore(pad.subscribe, pad.getRows, pad.getRows);
  useEffect(() => onReady?.(pad), [pad, onReady]);

  const [announce, setAnnounce] = useState("");
  const [scratch, setScratch] = useState("");

  const lastTyping = useRef(0);
  const typing = () => {
    const now = Date.now();
    if (now - lastTyping.current > TYPING_EVENT_MS) {
      lastTyping.current = now;
      bus.emit("typing", {});
    }
  };

  const onTyped = (row: PadRow, latex: string) => {
    pad.setTyped(row.id, latex);
    pad.ensureSpareRow();
  };

  const runCheck = (row: PadRow) => {
    const result = pad.checkRow(row.id);
    if (result) setAnnounce(`Line ${row.row}: ${LABELS[result.status].word}.`);
  };

  return (
    <section aria-label="Work pad" className="study-surface p-3">
      <p className="mb-2 text-sm text-muted">One step per line. Press Enter or &quot;Check this step&quot; to check a line.</p>

      <ol className="divide-y divide-line">
        {rows.map((row) => {
          const label = row.status && mode !== "test" ? LABELS[row.status] : undefined;
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-2 py-2 sm:flex-nowrap">
              <span className="w-8 shrink-0 text-right text-xs text-muted">{row.row}</span>
              <div className="min-w-0 flex-1">
                <MathField label={`Line ${row.row}`} value={row.latex} onChange={(l) => onTyped(row, l)} onTyping={typing} onEnter={() => mode !== "test" && runCheck(row)} />
              </div>
              <div className="flex shrink-0 items-center gap-1 text-sm">
                {label && (
                  <span key={label.word} className={`study-enter rounded-md border px-2 py-1 ${label.tone}`}>
                    <span aria-hidden>{label.icon}</span> {label.word}
                  </span>
                )}
                {mode !== "test" && row.latex && (
                  <button type="button" className="min-h-11 rounded-md bg-ink px-3 text-white" onClick={() => runCheck(row)}>
                    Check this step
                  </button>
                )}
                <button
                  type="button"
                  className="min-h-11 min-w-11 rounded-md border border-line px-2"
                  aria-label={`Insert a line below line ${row.row}`}
                  title="Insert a line below"
                  onClick={() => pad.insertRowAfter(row.id)}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      <label className="mt-3 block text-sm text-muted">
        Scratch margin (not checked)
        <textarea value={scratch} onChange={(e) => setScratch(e.target.value)} rows={2} className="mt-1 block w-full rounded-md border border-line p-2 text-ink" />
      </label>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </section>
  );
}
