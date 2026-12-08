import type { VerdictStatus } from "@/lib/contracts";
import type { SessionBus } from "@/lib/session/bus";
import { applyLine, checkIbpLine, classifyLine, contextForProblem } from "@/lib/checker/calculus/ibp";
import type { CheckResult } from "@/lib/checker/types";

/**
 * The pad's rows and their check labels (M2.1, M3.2). One row is one
 * step. Everything the student does is published on the session bus, so the
 * tutor controller and the event log see the same thing as the screen.
 *
 * Rules:
 *   - Editing a row clears its label and every label below it (later steps
 *     were checked against the old line).
 *   - Check this step runs the checker with the rows above as context.
 */
export interface PadRow {
  id: string;
  row: number;
  source: "ink" | "typed";
  latex: string;
  revision: number;
  confidence: number;
  confirmed: boolean;
  status?: VerdictStatus;
  reasonCode?: string;
  skillId?: string;
}

export type CheckFn = (problemLatex: string, rowsAbove: string[], latex: string) => CheckResult;

/** The integration-by-parts checker, with the rows above as context. */
export const ibpCheck: CheckFn = (problemLatex, rowsAbove, latex) => {
  let ctx = contextForProblem(problemLatex);
  for (const l of rowsAbove) ctx = applyLine(ctx, l);
  return checkIbpLine(ctx, latex);
};

export interface PadControllerOptions {
  bus: SessionBus;
  problemLatex: string;
  rows?: number;
  check?: CheckFn;
  /** Mode "test" never shows labels: rows are only collected for scoring. */
  showLabels?: boolean;
  /** Prefix for row IDs, e.g. the problem ID. */
  idPrefix?: string;
}

let nextId = 0;
/** Row IDs: unique within a page load (no clock or randomness, so prerendering stays stable). */
const newId = (prefix: string) => `${prefix}-${(nextId++).toString(36)}`;

export class PadController {
  private rows: PadRow[];
  private listeners = new Set<() => void>();
  private readonly check: CheckFn;
  private snapshot: PadRow[];

  constructor(private readonly opts: PadControllerOptions) {
    this.check = opts.check ?? ibpCheck;
    this.rows = Array.from({ length: opts.rows ?? 6 }, (_, i) => this.blank(i + 1));
    this.snapshot = this.rows;
  }

  private blank(row: number): PadRow {
    return { id: newId(this.opts.idPrefix ?? "row"), row, source: "typed", latex: "", revision: 0, confidence: 1, confirmed: true };
  }

  /** For useSyncExternalStore. */
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getRows = (): PadRow[] => this.snapshot;

  private changed() {
    this.rows.forEach((r, i) => (r.row = i + 1));
    this.snapshot = this.rows.map((r) => ({ ...r }));
    this.listeners.forEach((fn) => fn());
  }

  private index(id: string): number {
    const i = this.rows.findIndex((r) => r.id === id);
    if (i < 0) throw new Error(`no row ${id}`);
    return i;
  }

  /** Clears the labels of this row and every row below it. */
  private clearLabelsFrom(i: number) {
    for (const r of this.rows.slice(i)) {
      r.status = undefined;
      r.reasonCode = undefined;
      r.skillId = undefined;
    }
  }

  private commit(i: number, next: Pick<PadRow, "source" | "latex" | "confidence" | "confirmed">) {
    const r = this.rows[i];
    const edited = r.latex !== "" || r.revision > 0;
    if (r.latex === next.latex && r.source === next.source && r.confirmed === next.confirmed) return;
    if (edited) {
      r.revision++;
      this.opts.bus.emit("line_edited", { lineId: r.id, row: r.row, revision: r.revision });
    }
    Object.assign(r, next);
    this.clearLabelsFrom(i);
    this.opts.bus.emit("line_committed", {
      lineId: r.id,
      row: r.row,
      revision: r.revision,
      source: r.source,
      latex: r.latex,
      confidence: r.confidence,
      confirmed: r.confirmed,
    });
    this.changed();
  }

  /** A typed row's value changed (the math field's input). */
  setTyped(id: string, latex: string) {
    this.commit(this.index(id), { source: "typed", latex: latex.trim(), confidence: 1, confirmed: true });
  }

  /** "Check this step". Returns the result, or undefined when the row can't be checked yet. */
  checkRow(id: string): CheckResult | undefined {
    const i = this.index(id);
    const r = this.rows[i];
    if (!r.latex) return undefined;
    this.opts.bus.emit("check_requested", { lineId: r.id, row: r.row, revision: r.revision, source: "button" });
    if (!r.confirmed) {
      // The tutor's gate asks the student to confirm the reading first.
      this.opts.bus.emit("verdict", { lineId: r.id, revision: r.revision, status: "cant-read", readingConfirmed: false });
      return undefined;
    }
    const above = this.rows.slice(0, i).filter((x) => x.latex && x.confirmed).map((x) => x.latex);
    const result = this.check(this.opts.problemLatex, above, r.latex);
    const final = result.status === "verified" && classifyLine(r.latex) === "final";
    if (this.opts.showLabels !== false) {
      r.status = result.status;
      r.reasonCode = result.reasonCode;
      r.skillId = result.skillId;
    }
    this.opts.bus.emit("verdict", { lineId: r.id, revision: r.revision, ...result, final, readingConfirmed: true });
    this.changed();
    return result;
  }

  /** Inserts an empty row below `id` (or at the top). Labels below it are cleared. */
  insertRowAfter(id?: string) {
    const i = id ? this.index(id) + 1 : 0;
    this.rows.splice(i, 0, this.blank(i + 1));
    this.clearLabelsFrom(i);
    this.changed();
  }

  /** Adds a row at the bottom when the last one is used. */
  ensureSpareRow() {
    if (this.rows.at(-1)?.latex) {
      this.rows.push(this.blank(this.rows.length + 1));
      this.changed();
    }
  }

  /** Lines as the Test scorer takes them: confirmed, non-empty rows in order. */
  answerLines(): { id: string; latex: string }[] {
    return this.rows.filter((r) => r.latex && r.confirmed).map((r) => ({ id: r.id, latex: r.latex }));
  }
}
