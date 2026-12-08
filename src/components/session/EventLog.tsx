"use client";

import type { SessionEvent } from "@/lib/contracts";

/**
 * Development-only panel listing a session's events as they arrive, newest
 * last. Pages render it only when NODE_ENV is not "production".
 */
export function EventLog({ events, loaded, onClear }: { events: SessionEvent[]; loaded: boolean; onClear?: () => void }) {
  const start = events[0]?.at ?? 0;
  return (
    <section className="min-w-0 rounded-xl border border-line bg-surface p-4" aria-label="Session event log">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          Event log <span className="font-normal text-muted">({loaded ? `${events.length} events` : "loading…"})</span>
        </h2>
        {onClear && (
          <button type="button" onClick={onClear} className="text-xs text-muted underline">
            Clear log
          </button>
        )}
      </div>
      <ol className="max-h-80 space-y-1 overflow-y-auto font-mono text-xs">
        {events.map((e, i) => (
          <li key={`${e.at}-${i}`} className="flex gap-3">
            <span className="w-14 shrink-0 text-right text-muted">+{((e.at - start) / 1000).toFixed(1)}s</span>
            <span className="w-36 shrink-0 font-semibold">{e.type}</span>
            <span className="min-w-0 truncate text-muted">{Object.keys(e.payload).length ? JSON.stringify(e.payload) : ""}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
