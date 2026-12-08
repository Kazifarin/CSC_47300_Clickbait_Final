import { notFound } from "next/navigation";
import { Shell } from "@/components/ui/Shell";
import { TutorDevPanel } from "@/components/tutor/TutorDevPanel";

/** Development-only check for the chat tutor and gate (tickets R2.1, R2.2). */
export default function TutorDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Shell>
      <h1 className="mb-1 text-2xl font-semibold">Chat tutor</h1>
      <p className="mb-4 text-sm text-muted">
        Run the scripted pad in order. A wrong line gets one question; the fixed line gets a label only. Without
        GEMINI_API_KEY the tutor uses its offline replies and keyword classifier.
      </p>
      <TutorDevPanel />
    </Shell>
  );
}
