import { Suspense } from "react";
import { MyCourse } from "@/components/map/MyCourse";
import { Shell } from "@/components/ui/Shell";

export default function MyCoursePage() {
  return (
    <Shell wide>
      <Suspense fallback={<p className="text-sm text-muted">Loading your course…</p>}>
        <MyCourse />
      </Suspense>
    </Shell>
  );
}
