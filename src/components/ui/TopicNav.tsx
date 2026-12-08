import Link from "next/link";
import { StudyIcon } from "./StudyIcon";

const STAGES = { watch: "Watch", practice: "Practice", test: "Test" } as const;

export function TopicNav({ courseId, topicId, active }: { courseId: string; topicId: string; active: keyof typeof STAGES }) {
  return (
    <nav aria-label="Study stages" className="topic-nav">
      {(Object.keys(STAGES) as (keyof typeof STAGES)[]).map((s) => (
        <Link
          key={s}
          href={`/courses/${courseId}/${topicId}/${s}`}
          aria-current={s === active ? "page" : undefined}
        >
          <StudyIcon name={s} className="size-4 shrink-0" />
          {STAGES[s]}
        </Link>
      ))}
    </nav>
  );
}
