"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Course } from "@/lib/contracts";
import { loadCourse } from "@/lib/study/store";
import { StudyHeading } from "@/components/ui/StudyHeading";
import { CourseMapView } from "./CourseMapView";
import { MY_COURSE_ID } from "./UploadMaterials";

const NOTES: Record<string, string> = {
  model: "Built by the model from your materials. Every page reference was checked against the page's text; topics with none say so.",
  outline: "Built without a model, from the Unit and Week lines of your syllabus. Page references were found by searching your materials' text.",
};

/** The map built from the student's own uploads, kept in this browser. */
export function MyCourse() {
  const mode = useSearchParams().get("mode") ?? "model";
  const [course, setCourse] = useState<Course | null | undefined>(undefined);

  useEffect(() => {
    loadCourse(MY_COURSE_ID).then((c) => setCourse(c ?? null));
  }, []);

  if (course === undefined) return <p className="text-sm text-muted">Loading your course…</p>;
  if (course === null)
    return (
      <p className="text-sm">
        No course yet. <Link href="/" className="text-primary underline">Upload your materials</Link> first.
      </p>
    );
  return (
    <>
      <StudyHeading title={course.name}>
        Your units and topics, in syllabus order. Open a topic to watch, practice and take its Test.
      </StudyHeading>
      <CourseMapView base={course} note={NOTES[mode] ?? NOTES.model} />
    </>
  );
}
