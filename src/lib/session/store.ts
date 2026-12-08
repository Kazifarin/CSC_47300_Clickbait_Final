import { del, get, update } from "idb-keyval";
import { SessionEvent } from "@/lib/contracts";
import type { SessionBus } from "./bus";

/**
 * Session state lives in the browser for the demo (IndexedDB via idb-keyval)
 * plus server memory. No accounts, no database. Audio is never stored.
 *
 * The event log is append-only: events are only ever added, in the order they
 * were published, and never rewritten. It is the evidence base for feedback,
 * replay and the eval harness.
 *
 * TODO(A/D): course, lines, verdicts and Test attempts (first and latest).
 */
export const STORAGE_KEYS = {
  course: (courseId: string) => `course:${courseId}`,
  session: (sessionId: string) => `session:${sessionId}`,
  attempts: (topicId: string) => `attempts:${topicId}`,
} as const;

/** Append one event to the session's log. Appends to one session are applied in call order. */
export function appendEvent(event: SessionEvent): Promise<void> {
  return update<SessionEvent[]>(STORAGE_KEYS.session(event.sessionId), (log) => [...(log ?? []), event]);
}

/** Load a session's log, oldest first. Entries that no longer match the schema are skipped. */
export async function loadEvents(sessionId: string): Promise<SessionEvent[]> {
  const stored = (await get<unknown[]>(STORAGE_KEYS.session(sessionId))) ?? [];
  return stored.flatMap((raw) => {
    const parsed = SessionEvent.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export function clearEvents(sessionId: string): Promise<void> {
  return del(STORAGE_KEYS.session(sessionId));
}

/**
 * Save every event published on the bus. Returns an unsubscribe function and
 * a `flushed` promise for the most recent write (useful in tests).
 */
export function persistBus(bus: SessionBus, onError: (err: unknown) => void = console.error) {
  let last: Promise<void> = Promise.resolve();
  const unsubscribe = bus.subscribe("*", (event) => {
    last = appendEvent(event).catch(onError);
  });
  return { unsubscribe, flushed: () => last };
}
