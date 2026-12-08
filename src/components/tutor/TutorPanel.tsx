"use client";

import { useEffect, useRef, useState } from "react";
import type { Mode, SessionEvent } from "@/lib/contracts";
import type { LanguageId } from "@/lib/i18n/languages";
import type { SessionBus } from "@/lib/session/bus";
import { classifyTurn } from "@/lib/tutor/classifier";
import type { GroundingSentence } from "@/lib/tutor/context";
import { createTutorController, type TutorController, type TutorProblem } from "@/lib/tutor/controller";
import { requestTutorReply } from "@/lib/tutor/tutor-client";
import { RecapCard } from "./RecapCard";

interface Entry {
  who: "student" | "tutor";
  text: string;
  note?: string;
}

/** The transcript is built from the session log. */
function transcript(events: SessionEvent[]): Entry[] {
  return events.flatMap((e): Entry[] => {
    const text = typeof e.payload.text === "string" ? e.payload.text : "";
    if (!text) return [];
    if (e.type === "transcript_final") return [{ who: "student", text }];
    if (e.type === "tutor_spoke") {
      const notes = [e.payload.fallback ? "offline reply" : "", e.payload.leak ? "leak flagged" : ""].filter(Boolean);
      return [{ who: "tutor", text, note: notes.join(", ") || undefined }];
    }
    return [];
  });
}

/** Sessions whose opening line was already given (survives React's dev double-mount). */
const startedSessions = new Set<string>();

/**
 * Tutor panel: transcript and chat box, in English. The Response Gate
 * decides whether the tutor replies; in a Test the tutor is off.
 */
export function TutorPanel({
  bus,
  events,
  problem,
  mode = "practice",
  subject = "calculus",
  grounding,
  onPracticeAction,
}: {
  bus: SessionBus;
  events: SessionEvent[];
  problem: TutorProblem;
  mode?: Mode;
  subject?: "calculus" | "algorithms";
  grounding?: GroundingSentence[];
  onPracticeAction?: (action: "next-problem" | "start-test" | "replay-lesson") => void;
}) {
  const [draft, setDraft] = useState("");
  const language: LanguageId = "en";
  const groundingRef = useRef(grounding);
  const problemRef = useRef(problem);
  const controllerRef = useRef<TutorController | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const entries = transcript(events);
  const complete = events.findLast((e) => e.type === "practice_complete");

  useEffect(() => {
    groundingRef.current = grounding;
  }, [grounding]);

  useEffect(() => {
    const controller = createTutorController({
      bus,
      problem: problemRef.current,
      mode,
      language: () => language,
      subject,
      grounding: () => groundingRef.current ?? [],
      classify: classifyTurn,
      reply: requestTutorReply,
    });
    controllerRef.current = controller;
    if (mode === "practice" && !startedSessions.has(bus.sessionId)) {
      startedSessions.add(bus.sessionId);
      controller.start();
    }
    const timer = setInterval(() => controller.tick(), 1000);
    return () => {
      clearInterval(timer);
      controller.dispose();
      controllerRef.current = null;
    };
    // subject is fixed for a page; the controller is rebuilt only for a new bus or mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus, mode]);

  // A new problem keeps the session (hint counts, solved problems) and resets the rest.
  useEffect(() => {
    const id = (p: TutorProblem) => p.id ?? p.latex;
    if (id(problem) === id(problemRef.current)) return;
    problemRef.current = problem;
    controllerRef.current?.nextProblem(problem);
  }, [problem]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [entries.length]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || mode === "test") return;
    bus.emit("transcript_final", { text, source: "chat", language });
    setDraft("");
  }

  if (mode === "test") {
    return (
      <section className="rounded-xl border border-line bg-surface p-4 text-sm text-muted" aria-label="Tutor">
        The tutor is off during the Test.
      </section>
    );
  }

  return (
    <section className="study-surface flex min-w-0 flex-col p-4" aria-label="Tutor">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Tutor</h2>
      </div>
      <ol ref={listRef} className="mb-3 max-h-80 min-h-32 space-y-2 overflow-y-auto text-sm" aria-live="polite">
        {entries.length === 0 && <li className="text-muted">Check a line or ask a question.</li>}
        {entries.map((entry, i) => (
          <li key={i} className={entry.who === "tutor" ? "" : "text-right"}>
            <span className={`inline-block rounded-lg px-3 py-2 ${entry.who === "tutor" ? "bg-paper" : "bg-primary text-on-primary"}`}>
              {entry.text}
            </span>
            {entry.note && <span className="ml-2 text-xs text-muted">({entry.note})</span>}
          </li>
        ))}
      </ol>
      {complete && <RecapCard payload={complete.payload} onAction={onPracticeAction} />}
      <form onSubmit={send} className="flex gap-2">
        <label className="sr-only" htmlFor="tutor-chat">
          Message the tutor
        </label>
        <input
          id="tutor-chat"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask the tutor…"
          className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        />
        <button type="submit" disabled={!draft.trim()} className="rounded-lg bg-primary px-3 py-2 text-sm text-on-primary disabled:opacity-40">
          Send
        </button>
      </form>
    </section>
  );
}
