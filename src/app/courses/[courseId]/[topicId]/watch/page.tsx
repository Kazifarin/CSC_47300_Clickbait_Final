import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IbpStoryVideo } from "@/components/lesson/story/StoryVideos";
import { OutsideLinks } from "@/components/lesson/OutsideLinks";
import { TopicSummaryView } from "@/components/lesson/TopicSummaryView";
import { WarmUp } from "@/components/lesson/WarmUp";
import { Placeholder, Shell, StudyLoading } from "@/components/ui/Shell";
import { StudyHeading } from "@/components/ui/StudyHeading";
import { TopicNav } from "@/components/ui/TopicNav";
import { builtTopics, findTopic } from "@/lib/content";
import { getSampleSummary } from "@/lib/ingest/sample-cached";
import { beatForSkill } from "@/lib/evaluator/feedback";
import { verifyLessonExample } from "@/lib/lesson/ibp-script";
import skills from "@/content/calc2/integration-by-parts/skills.json";

export async function generateStaticParams() {
  return builtTopics();
}

export default function WatchPage({ params }: PageProps<"/courses/[courseId]/[topicId]/watch">) {
  return (
    <Shell>
      <Suspense fallback={<StudyLoading>Loading the lesson…</StudyLoading>}>
        <WatchContent params={params} />
      </Suspense>
    </Shell>
  );
}

async function WatchContent({ params }: Pick<PageProps<"/courses/[courseId]/[topicId]/watch">, "params">) {
  const { courseId, topicId } = await params;
  const found = findTopic(courseId, topicId);
  if (!found) notFound();
  const isIbp = topicId === "integration-by-parts";
  const practiceHref = `/courses/${courseId}/${topicId}/practice`;
  const summary = await getSampleSummary(courseId, found.topic.name);

  return (
    <>
      <StudyHeading title={found.topic.name} course={{ href: `/courses/${courseId}`, name: found.course.name, unit: found.unit.name }} />
      <TopicNav courseId={courseId} topicId={topicId} active="watch" />
      <div className="grid gap-4">
        {isIbp && <WarmUp topicId={topicId} />}
        {isIbp ? (
          <IbpStoryVideo practiceHref={practiceHref} checked={verifyLessonExample()} />
        ) : (
          <Placeholder title="Lesson video">
            <p>Lesson videos are built for integration by parts so far.</p>
          </Placeholder>
        )}

        {isIbp && (
          <section aria-labelledby="replay-links" className="rounded-xl border border-line bg-surface p-5">
            <h2 id="replay-links" className="mb-2 text-base font-semibold">
              Jump to a step
            </h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {skills.skills.map((s) => (
                <li key={s.id}>
                  <Link href={`#beat-${beatForSkill(s.id)}`} className="flex min-h-11 items-center rounded-md border border-line px-3" data-skill={s.id}>
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {summary && <TopicSummaryView summary={summary.summary} sources={summary.sources} />}
        <OutsideLinks topicId={topicId} topicName={found.topic.name} courseName={found.course.name} />
      </div>
    </>
  );
}
