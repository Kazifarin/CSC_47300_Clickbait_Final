"use client";

import { useEffect, useMemo, useState } from "react";
import type { SessionEvent } from "@/lib/contracts";
import { createBus, type SessionBus } from "./bus";
import { loadEvents, persistBus } from "./store";

/**
 * One bus per session id for the whole page, so the pad, tutor panel and
 * event log on the same page all share it.
 */
const buses = new Map<string, SessionBus>();

export function getBus(sessionId: string): SessionBus {
  let bus = buses.get(sessionId);
  if (!bus) {
    bus = createBus(sessionId);
    persistBus(bus);
    buses.set(sessionId, bus);
  }
  return bus;
}

/**
 * The session's bus plus its full event log: events saved before the page
 * loaded, followed by every event published since.
 */
export function useSession(sessionId: string): { bus: SessionBus; events: SessionEvent[]; loaded: boolean } {
  const bus = useMemo(() => getBus(sessionId), [sessionId]);
  const [state, setState] = useState<{ sessionId: string; stored: SessionEvent[] | null; live: SessionEvent[] }>({
    sessionId,
    stored: null,
    live: [],
  });

  useEffect(() => {
    let cancelled = false;
    // Events published while the stored log loads are already being saved, so
    // they may also appear in the loaded log; drop those duplicates.
    const live: SessionEvent[] = [];
    const unsubscribe = bus.subscribe("*", (event) => {
      live.push(event);
      setState((s) => (s.sessionId === sessionId ? { ...s, live: [...s.live, event] } : s));
    });
    loadEvents(sessionId).then((stored) => {
      if (cancelled) return;
      const isLive = (e: SessionEvent) => live.some((l) => l.at === e.at && l.type === e.type);
      setState({ sessionId, stored: stored.filter((e) => !isLive(e)), live: [...live] });
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [bus, sessionId]);

  const current = state.sessionId === sessionId ? state : { stored: null, live: [] };
  return {
    bus,
    events: [...(current.stored ?? []), ...current.live],
    loaded: current.stored !== null,
  };
}
