import { describe, expect, it } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { PadController } from "@/lib/pad/pad-controller";

function setup() {
  const bus = createBus("pad");
  const log: SessionEvent[] = [];
  bus.subscribe("*", (e) => log.push(e));
  const pad = new PadController({ bus, problemLatex: "\\int x e^{2x}\\,dx", rows: 4 });
  const ids = () => pad.getRows().map((r) => r.id);
  return { pad, log, ids, types: () => log.map((e) => e.type) };
}

describe("typed pad rows (M2.1)", () => {
  it("typed lines check against the checker, with the rows above as context", () => {
    const { pad, ids } = setup();
    const [a, b, c, d] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = 2e^{2x}");
    pad.setTyped(c, "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx");
    expect(pad.checkRow(a)?.status).toBe("verified");
    expect(pad.checkRow(b)).toMatchObject({ status: "needs-revision", reasonCode: "ibp_v" });
    expect(pad.checkRow(c)?.status).toBe("verified");
    pad.setTyped(d, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C");
    expect(pad.checkRow(d)?.status).toBe("verified");
  });

  it("editing a line clears its label and every label below it", () => {
    const { pad, ids } = setup();
    const [a, b, c] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = \\tfrac12 e^{2x}");
    pad.setTyped(c, "= \\tfrac12 x e^{2x} - \\int \\tfrac12 e^{2x}\\,dx");
    [a, b, c].forEach((id) => pad.checkRow(id));
    expect(pad.getRows().slice(0, 3).map((r) => r.status)).toEqual(["verified", "verified", "verified"]);
    pad.setTyped(b, "du = dx,\\ v = e^{2x}");
    expect(pad.getRows().slice(0, 3).map((r) => r.status)).toEqual(["verified", undefined, undefined]);
  });

  it("publishes pad events the tutor can use, and marks the final line", () => {
    const { pad, ids, log, types } = setup();
    const [a] = ids();
    pad.setTyped(a, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C");
    pad.checkRow(a);
    pad.setTyped(a, "= \\tfrac12 x e^{2x} - \\tfrac14 e^{2x}");
    expect(types()).toEqual(["line_committed", "check_requested", "verdict", "line_edited", "line_committed"]);
    expect(log[2].payload).toMatchObject({ status: "verified", final: true, revision: 0 });
    expect(log[4].payload).toMatchObject({ revision: 1, source: "typed", confirmed: true });
  });
});

describe("pad hardening (M3.2)", () => {
  it("inserting a line clears labels below it and renumbers rows", () => {
    const { pad, ids } = setup();
    const [a, b] = ids();
    pad.setTyped(a, "u = x,\\ dv = e^{2x}\\,dx");
    pad.setTyped(b, "du = dx,\\ v = \\tfrac12 e^{2x}");
    pad.checkRow(a);
    pad.checkRow(b);
    pad.insertRowAfter(a);
    const rows = pad.getRows();
    expect(rows.map((r) => r.row)).toEqual([1, 2, 3, 4, 5]);
    expect(rows[0].status).toBe("verified");
    expect(rows[2]).toMatchObject({ id: b, status: undefined });
  });

  it("adds a spare row when the last one is used, and hands non-empty lines to the Test", () => {
    const { pad, ids } = setup();
    const all = ids();
    pad.setTyped(all[3], "= 1");
    pad.ensureSpareRow();
    expect(pad.getRows()).toHaveLength(5);
    expect(pad.answerLines()).toEqual([{ id: all[3], latex: "= 1" }]);
  });
});
