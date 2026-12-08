"use client";

import { useEffect, useState } from "react";
import type { LinkCard } from "@/lib/ingest/links";

/** Outside links (F3.1): fetched and opened by the server when the section loads. */
export function OutsideLinks({ topicId, topicName, courseName }: { topicId: string; topicName: string; courseName: string }) {
  const [state, setState] = useState<{ links: LinkCard[]; mode: string } | "loading" | "error">("loading");

  useEffect(() => {
    let live = true;
    fetch("/api/links", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topicId, topicName, courseName }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => live && setState(d))
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, [topicId, topicName, courseName]);

  return (
    <section aria-labelledby="outside-links" className="rounded-xl border border-line bg-surface p-5">
      <h2 id="outside-links" className="mb-1 text-base font-semibold">
        Outside links
      </h2>
      {state === "loading" ? (
        <p className="text-sm text-muted">Opening each link to check it works…</p>
      ) : state === "error" ? (
        <p className="text-sm text-muted">The links couldn&apos;t be checked right now.</p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted">
            {state.mode === "search" ? "From a web search, limited to open sites." : "From a short reviewed list of open sites."} Each link was opened just now to confirm it works.
          </p>
          {state.links.length === 0 ? (
            <p className="text-sm text-muted">None of the links could be opened right now.</p>
          ) : (
            <ul className="space-y-3">
              {state.links.map((l) => (
                <li key={l.url} className="text-sm">
                  <a href={l.url} target="_blank" rel="noreferrer" className="font-medium text-primary underline">
                    {l.title}
                  </a>
                  <span className="ml-2 text-xs text-muted">
                    {l.site} · {l.type === "pdf" ? "PDF" : "web page"} · about {l.minutes} min · checked {l.checkedAt}
                  </span>
                  <p className="text-muted">{l.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
