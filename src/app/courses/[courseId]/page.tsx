import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseMapView } from "@/components/map/CourseMapView";
import { Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import { COURSES } from "@/lib/content";
import { SAMPLE_LINKS } from "@/lib/ingest/sample";
import { getSampleMap } from "@/lib/ingest/sample-cached";

export async function generateStaticParams() {
  return Object.keys(COURSES).map((courseId) => ({ courseId }));
}

export default function CourseMapPage({ params }: PageProps<"/courses/[courseId]">) {
  return (
    <Shell wide>
      <Suspense fallback={<StudyLoading>Loading the course map…</StudyLoading>}>
        <CourseMapContent params={params} />
      </Suspense>
    </Shell>
  );
}

async function CourseMapContent({ params }: Pick<PageProps<"/courses/[courseId]">, "params">) {
  const { courseId } = await params;
  const course = await getSampleMap(courseId);
  if (!course) notFound();
  const links = (SAMPLE_LINKS[courseId] ?? []).map((l) => l.url);

  return (
    <>
      <StudyHeading title={course.name}>
        Your units and topics, in syllabus order. Open a topic to watch, practice and take its Test.
      </StudyHeading>
      <CourseMapView
        base={course}
        links={links}
        note="Sample course: built from an invented packet of PDFs. Topic list from the sample outline; every source and page reference found in the PDFs' text."
      />
    </>
  );
}
