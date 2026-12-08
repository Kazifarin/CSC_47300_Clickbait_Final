"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Course, Source } from "@/lib/contracts";
import { scoreOf, type TopicAttempts } from "@/lib/study/plan";
import { loadAttempts } from "@/lib/study/store";
import { SourceList } from "./SourceList";

/** Where a built topic's pages live (an uploaded map reuses the sample course's built topics). */
export const BUILT_HOME: Record<string, string> = { "integration-by-parts": "calc2" };

/**
 * Course map (F2.1): units and topics in syllabus order, each topic's
 * citations, the student's Test score for it, and every source's status.
 */
export function CourseMapView({ base, links = [], note }: { base: Course; links?: string[]; note?: string }) {
  const [attempts, setAttempts] = useState<Record<string, TopicAttempts | undefined>>({});
  const [linkSources, setLinkSources] = useState<Source[] | null>(links.length ? null : []);

  useEffect(() => {
    let live = true;
    const built = base.units.flatMap((u) => u.topics.filter((t) => t.built).map((t) => t.id));
    Promise.all(built.map(async (id) => [id, await loadAttempts(id)] as const)).then((rows) => live && setAttempts(Object.fromEntries(rows)));
    return () => {
      live = false;
    };
  }, [base]);

  // Links are read now, on the server, so their status is current.
  useEffect(() => {
    if (!links.length) return;
    let live = true;
    fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ links }) })
      .then((r) => r.json())
      .then((d: { sources: Source[] }) => live && setLinkSources(d.sources))
      .catch(() => live && setLinkSources(links.map((url) => ({ id: url, kind: "textbook-link", name: url, url, status: "couldnt-read", reason: "The check didn't finish. Try again." }))));
    return () => {
      live = false;
    };
  }, [links]);

  const sourceName = useMemo(() => new Map([...base.sources, ...(linkSources ?? [])].map((s) => [s.id, s.name])), [base.sources, linkSources]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        {note && <p className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-muted">{note}</p>}
        <ol className="space-y-6">
          {base.units.map((unit, ui) => (
            <li key={unit.id} className="study-surface p-4 sm:p-5">
              <h2 className="map-unit-title text-lg font-semibold">
                <span className="map-unit-name mb-1 block">Unit {ui + 1}</span>
                {unit.name}
              </h2>
              <ul className="divide-y divide-line">
                {unit.topics.map((t) => {
                  const a = attempts[t.id];
                  return (
                    <li key={t.id} className="map-topic flex flex-wrap items-start gap-x-3 gap-y-1 py-3" data-topic={t.id}>
                      <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-[40%]">
                        {t.built ? (
                          <Link href={`/courses/${BUILT_HOME[t.id] ?? base.id}/${t.id}/watch`} className="font-medium text-primary underline">
                            {t.name}
                          </Link>
                        ) : (
                          <span className="font-medium">{t.name}</span>
                        )}
                        <p className="mt-1 text-xs break-words text-muted">
                          {t.coveredByMaterials ? (
                            <>Sources: {t.citations.map((c) => `${sourceName.get(c.sourceId) ?? c.sourceId}${c.page ? ` p.${c.page}` : ""}`).join("; ")}</>
                          ) : (
                            <span className="rounded bg-amber-50 px-1 text-amber-900">Not found in your materials</span>
                          )}
                        </p>
                      </div>
                      <span className="mt-2 text-xs text-muted">{a ? `Tested: ${Math.round(scoreOf(a.latest) * 100)}%` : t.built ? "Not started" : "Lesson coming soon"}</span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
      <aside className="min-w-0 space-y-3">
        <section className="study-surface p-4">
          <h2 className="mb-3 text-base font-semibold">Your materials</h2>
          <SourceList sources={[...base.sources, ...(linkSources ?? [])]} checking={linkSources ? [] : links} />
        </section>
      </aside>
    </div>
  );
}
