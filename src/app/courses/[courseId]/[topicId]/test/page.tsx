import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Placeholder, Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import { TopicNav } from "@/components/ui/TopicNav";
import { TestRunner } from "@/components/test/TestRunner";
import { builtTopics, findTopic } from "@/lib/content";

export async function generateStaticParams() {
  return builtTopics();
}

export default function TestPage({ params }: PageProps<"/courses/[courseId]/[topicId]/test">) {
  return (
    <Shell wide>
      <Suspense fallback={<StudyLoading>Loading the test…</StudyLoading>}>
        <TestContent params={params} />
      </Suspense>
    </Shell>
  );
}

async function TestContent({ params }: Pick<PageProps<"/courses/[courseId]/[topicId]/test">, "params">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();

  return (
    <>
      <StudyHeading title={found.topic.name} course={{ href: `/courses/${courseId}`, name: found.course.name, unit: found.unit.name }} />
      <TopicNav courseId={courseId} topicId={topicId} active="test" />
      <div className="grid gap-4">
        {topicId === "integration-by-parts" ? (
          <TestRunner topicName={found.topic.name} courseName={found.course.name} />
        ) : (
          <Placeholder title="Test">
            <p>The Test is built for integration by parts so far.</p>
          </Placeholder>
        )}
      </div>
    </>
  );
}
