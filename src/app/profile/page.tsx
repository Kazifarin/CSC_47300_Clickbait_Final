import { Suspense } from "react";
import { ProfileView, type KnownNames } from "@/components/account/ProfileView";
import { Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import type { Course } from "@/lib/contracts";
import { COURSES } from "@/lib/content";
import { getSampleMap } from "@/lib/ingest/sample-cached";

/** /profile: the logged-in user's profile and everything saved to their account. */
export default function ProfilePage() {
  return (
    <Shell active="account">
      <StudyHeading title="My profile">Your account and the progress saved to it.</StudyHeading>
      <Suspense fallback={<StudyLoading>Loading your profile…</StudyLoading>}>
        <ProfileContent />
      </Suspense>
    </Shell>
  );
}

/** Looks up the sample courses' names once on the server; the profile itself loads in the browser. */
async function ProfileContent() {
  const samples = (await Promise.all(Object.keys(COURSES).map((id) => getSampleMap(id)))).filter((c): c is Course => !!c);
  const known: KnownNames = { topics: {}, courses: {} };
  for (const course of samples) {
    known.courses[course.id] = course.name;
    for (const unit of course.units) {
      for (const t of unit.topics) {
        known.topics[t.id] = { name: t.name, href: t.built ? `/courses/${course.id}/${t.id}/test` : `/courses/${course.id}` };
      }
    }
  }
  return <ProfileView known={known} />;
}
