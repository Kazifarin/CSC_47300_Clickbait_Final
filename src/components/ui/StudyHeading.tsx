import Link from "next/link";
import type { ReactNode } from "react";

export function StudyHeading({
  title,
  course,
  children,
}: {
  title: string;
  course?: { href: string; name: string; unit: string };
  children?: ReactNode;
}) {
  return (
    <div className="study-heading">
      {course && (
        <p className="study-kicker">
          <Link href={course.href}>{course.name}</Link>
          <span className="mx-2 text-muted" aria-hidden="true">/</span>
          <span className="text-muted">{course.unit}</span>
        </p>
      )}
      <h1 className="study-title">{title}</h1>
      {children && <p className="max-w-2xl text-sm text-muted">{children}</p>}
    </div>
  );
}
