import type { Source } from "@/lib/contracts";

const STATUS: Record<Source["status"], { word: string; icon: string; tone: string }> = {
  read: { word: "Read", icon: "✓", tone: "border-verified/30 bg-verified-bg text-verified" },
  "partly-read": { word: "Partly read", icon: "◐", tone: "border-revise/30 bg-revise-bg text-revise" },
  "couldnt-read": { word: "Couldn't read", icon: "✗", tone: "border-danger/30 bg-danger-bg text-danger" },
};

export function StatusBadge({ status }: { status: Source["status"] }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-xs ${s.tone}`}>
      <span aria-hidden>{s.icon}</span>
      {s.word}
    </span>
  );
}

/** Every source with its status; a source that wasn't read says why. */
export function SourceList({ sources, checking = [] }: { sources: Source[]; checking?: string[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {sources.map((s) => (
        <li key={s.id} className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {s.url ? (
              <a href={s.url} className="break-all text-primary underline" target="_blank" rel="noreferrer">
                {s.name}
              </a>
            ) : (
              <span className="break-words">{s.name}</span>
            )}
            <span className="ml-2 text-xs text-muted">
              {s.kind.replace("-", " ")}
              {s.pages ? `, ${s.pages} ${s.kind === "textbook-link" ? "sections" : "pages"}` : ""}
            </span>
            {s.reason && <p className="text-xs text-muted">{s.reason}</p>}
          </div>
          <StatusBadge status={s.status} />
        </li>
      ))}
      {checking.map((url) => (
        <li key={url} className="flex justify-between gap-2 text-muted">
          <span className="break-all">{url}</span>
          <span className="text-xs">Checking…</span>
        </li>
      ))}
    </ul>
  );
}
