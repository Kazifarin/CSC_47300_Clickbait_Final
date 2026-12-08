import { notFound } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { SessionDevPanel } from "@/components/session/SessionDevPanel";

/** Development-only check for the event bus and session store (ticket R1.1). */
export default function SessionDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Shell>
      <h1 className="mb-1 text-2xl font-semibold">Session event log</h1>
      <p className="mb-4 text-sm text-muted">Publish events from the stub pad and tutor, then reload: the log is kept in IndexedDB.</p>
      <SessionDevPanel />
    </Shell>
  );
}
