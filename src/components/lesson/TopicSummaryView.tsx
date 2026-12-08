import type { Source } from "@/lib/contracts";
import type { TopicSummary } from "@/lib/ingest/summary";

/** Topic summary (F2.2): every sentence carries its source and page. */
export function TopicSummaryView({ summary, sources }: { summary: TopicSummary; sources: Source[] }) {
  const name = new Map(sources.map((s) => [s.id, s.name]));
  return (
    <section aria-labelledby="topic-summary" className="rounded-xl border border-line bg-surface p-5">
      <h2 id="topic-summary" className="mb-1 text-base font-semibold">
        From your materials
      </h2>
      <p className="mb-3 text-xs text-muted">
        {summary.mode === "quoted" ? "Sentences quoted from your materials." : "Summarized from your materials; each sentence was checked against its page."}
        {summary.removed > 0 && ` ${summary.removed} sentence${summary.removed === 1 ? "" : "s"} the pages didn't support ${summary.removed === 1 ? "was" : "were"} removed.`}
      </p>
      {summary.sentences.length === 0 ? (
        <p className="text-sm text-muted">Your materials don&apos;t cover this topic.</p>
      ) : (
        <p className="text-sm leading-relaxed">
          {summary.sentences.map((s, i) => (
            <span key={i}>
              {s.text}{" "}
              <cite className="whitespace-nowrap text-xs not-italic text-muted">
                [{name.get(s.sourceId) ?? s.sourceId}, p.{s.page}]
              </cite>{" "}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
