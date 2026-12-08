import { SessionEvent, type SessionEventType } from "@/lib/contracts";

/**
 * Typed event bus for one Practice or Test session. The pad, the checker, the
 * microphone and the tutor publish here; the gate, the observer and the
 * session store subscribe. Handlers run synchronously, in publish order.
 *
 * In development every event is validated against the SessionEvent schema, so
 * a misspelled type or a bad payload fails loudly instead of being ignored by
 * the gate.
 */

export type EventHandler = (event: SessionEvent) => void;

export interface SessionBus {
  readonly sessionId: string;
  /** Publish a complete event. */
  publish(event: SessionEvent): SessionEvent;
  /** Build and publish an event for this session, stamped with the current time. */
  emit(type: SessionEventType, payload?: Record<string, unknown>): SessionEvent;
  /** Listen to one event type, or "*" for all. Returns an unsubscribe function. */
  subscribe(type: SessionEventType | "*", handler: EventHandler): () => void;
}

const validate = process.env.NODE_ENV !== "production";

export function createBus(sessionId: string, now: () => number = Date.now): SessionBus {
  const handlers = new Map<SessionEventType | "*", Set<EventHandler>>();
  // Events published from inside a handler wait until the current event has
  // reached every handler, so all subscribers (and the log) see one order.
  const queue: SessionEvent[] = [];
  let dispatching = false;

  function deliver(event: SessionEvent) {
    // Copy the sets so a handler can unsubscribe while being called.
    for (const handler of [...(handlers.get(event.type) ?? [])]) handler(event);
    for (const handler of [...(handlers.get("*") ?? [])]) handler(event);
  }

  const bus: SessionBus = {
    sessionId,

    publish(event) {
      const checked = validate ? SessionEvent.parse(event) : event;
      if (checked.sessionId !== sessionId) {
        throw new Error(`Event for session ${checked.sessionId} published on bus ${sessionId}`);
      }
      queue.push(checked);
      if (dispatching) return checked;
      dispatching = true;
      try {
        while (queue.length) deliver(queue.shift()!);
      } finally {
        dispatching = false;
        queue.length = 0;
      }
      return checked;
    },

    emit(type, payload = {}) {
      return bus.publish({ at: now(), sessionId, type, payload });
    },

    subscribe(type, handler) {
      let set = handlers.get(type);
      if (!set) handlers.set(type, (set = new Set()));
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    },
  };

  return bus;
}
