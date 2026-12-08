import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import type { Course } from "@/lib/contracts";
import { COURSES } from "@/lib/content";
import { getSampleMap } from "@/lib/ingest/sample-cached";

export default function DashboardPage() {
  return (
    <Shell active="plan">
      <StudyHeading title="Study plan">
        Track which topics you&apos;ve tested and plan what to study before your exam.
      </StudyHeading>
      <Suspense fallback={<StudyLoading>Loading your study plan…</StudyLoading>}>
        <DashboardContent />
      </Suspense>
    </Shell>
  );
}

async function DashboardContent() {
  const samples = (await Promise.all(Object.keys(COURSES).map((id) => getSampleMap(id)))).filter((c): c is Course => !!c);
  return <Dashboard samples={samples} />;
}
