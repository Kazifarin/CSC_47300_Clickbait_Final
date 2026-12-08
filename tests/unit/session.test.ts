import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { SessionEvent } from "@/lib/contracts";
import { createBus } from "@/lib/session/bus";
import { appendEvent, clearEvents, loadEvents, persistBus } from "@/lib/session/store";

const SESSION = "test-session";

describe("session bus", () => {
  it("delivers events to type subscribers and to '*' in publish order", () => {
    const bus = createBus(SESSION);
    const penEvents: string[] = [];
    const all: string[] = [];
    bus.subscribe("pen_down", (e) => penEvents.push(e.type));
    bus.subscribe("*", (e) => all.push(e.type));

    bus.emit("pen_down", { row: 1 });
    bus.emit("pen_up", { row: 1 });
    bus.emit("check_requested", { lineId: "l1" });

    expect(penEvents).toEqual(["pen_down"]);
    expect(all).toEqual(["pen_down", "pen_up", "check_requested"]);
  });

  it("delivers events published inside a handler after the current event", () => {
    const bus = createBus(SESSION);
    const log: string[] = [];
    bus.subscribe("verdict", () => bus.emit("gate_decision", { action: "label_only" }));
    bus.subscribe("*", (e) => log.push(e.type));
    bus.emit("verdict", { status: "verified" });
    expect(log).toEqual(["verdict", "gate_decision"]);
  });

  it("stops delivering after unsubscribe", () => {
    const bus = createBus(SESSION);
    const seen: string[] = [];
    const off = bus.subscribe("*", (e) => seen.push(e.type));
    bus.emit("pen_down");
    off();
    bus.emit("pen_up");
    expect(seen).toEqual(["pen_down"]);
  });

  it("rejects events that don't match the SessionEvent schema", () => {
    const bus = createBus(SESSION);
    const bad = { at: 1, sessionId: SESSION, type: "pen_dwn", payload: {} } as unknown as SessionEvent;
    expect(() => bus.publish(bad)).toThrow();
  });

  it("rejects events for another session", () => {
    const bus = createBus(SESSION);
    expect(() => bus.publish({ at: 1, sessionId: "other", type: "pen_down", payload: {} })).toThrow();
  });
});

describe("session store", () => {
  beforeEach(() => clearEvents(SESSION));

  it("returns events in publish order after a reload", async () => {
    let t = 1000;
    const bus = createBus(SESSION, () => t++);
    const { flushed } = persistBus(bus);

    const types = ["session_started", "pen_down", "pen_up", "line_committed", "check_requested", "verdict", "tutor_spoke"] as const;
    for (const type of types) bus.emit(type, { n: t });
    await flushed();

    // "Reload": a fresh bus for the same session, reading only from storage.
    const reloaded = await loadEvents(SESSION);
    expect(reloaded.map((e) => e.type)).toEqual(types);
    expect(reloaded.map((e) => e.at)).toEqual([1000, 1001, 1002, 1003, 1004, 1005, 1006]);

    // Appending after the reload keeps the earlier log.
    const bus2 = createBus(SESSION, () => t++);
    const persisted2 = persistBus(bus2);
    bus2.emit("tutor_interrupted");
    await persisted2.flushed();
    expect((await loadEvents(SESSION)).map((e) => e.type)).toEqual([...types, "tutor_interrupted"]);
  });

  it("keeps order when appends are not awaited one by one", async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => appendEvent({ at: i, sessionId: SESSION, type: "typing", payload: { i } })),
    );
    expect((await loadEvents(SESSION)).map((e) => e.at)).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });

  it("returns an empty log for an unknown session", async () => {
    expect(await loadEvents("never-seen")).toEqual([]);
  });
});
