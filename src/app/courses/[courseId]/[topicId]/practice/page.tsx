import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PracticeWorkspace } from "@/components/pad/PracticeWorkspace";
import { Placeholder, Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default function PracticePage({ params }: PageProps<"/courses/[courseId]/[topicId]/practice">) {
  return (
    <Shell wide>
      <Suspense fallback={<StudyLoading>Loading the practice workspace…</StudyLoading>}>
        <PracticeContent params={params} />
      </Suspense>
    </Shell>
  );
}

async function PracticeContent({ params }: Pick<PageProps<"/courses/[courseId]/[topicId]/practice">, "params">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const sessionId = `practice-${courseId}-${topicId}`;

  return (
    <>
      <StudyHeading title={found.topic.name} course={{ href: `/courses/${courseId}`, name: found.course.name, unit: found.unit.name }} />
      <TopicNav courseId={courseId} topicId={topicId} active="practice" />
      {topicId === "integration-by-parts" ? (
        <Suspense fallback={<StudyLoading>Loading the pad…</StudyLoading>}>
          <PracticeWorkspace sessionId={sessionId} />
        </Suspense>
      ) : (
        <Placeholder title="Practice">
          <p>Practice is built for integration by parts so far.</p>
        </Placeholder>
      )}
    </>
  );
}
