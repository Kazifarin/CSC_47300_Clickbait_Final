"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StudyIcon } from "@/components/ui/StudyIcon";
import type { Course, Source } from "@/lib/contracts";
import { saveCourse, saveEdits } from "@/lib/study/store";
import { NO_EDITS } from "@/lib/study/plan";
import { SourceList } from "./SourceList";

export const MY_COURSE_ID = "mine";

/**
 * Upload (F1.1 → F1.2): files and links go to /api/ingest, which reports
 * each source's status; the readable text goes to /api/map. The finished map
 * is kept in this browser only.
 */
export function UploadMaterials() {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "reading" | "mapping" | "error">("idle");
  const [sources, setSources] = useState<Source[]>([]);
  const [message, setMessage] = useState("");

  const submit = async (form: FormData) => {
    setStage("reading");
    setMessage("");
    try {
      const ingest = await fetch("/api/ingest", { method: "POST", body: form });
      if (!ingest.ok) throw new Error(ingest.status === 413 ? "Up to 8 files and 10 links at a time." : "The materials couldn't be uploaded.");
      const { sources: read, pages } = (await ingest.json()) as { sources: Source[]; pages: unknown[] };
      setSources(read);
      setStage("mapping");
      const examDate = String(form.get("examDate") ?? "") || undefined;
      const map = await fetch("/api/map", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseId: MY_COURSE_ID, sources: read, pages, examDate }),
      });
      const body = (await map.json()) as { course?: Course; mode?: string; message?: string };
      if (!map.ok || !body.course) throw new Error(body.message ?? "The course map couldn't be built.");
      await saveCourse(body.course);
      await saveEdits(MY_COURSE_ID, { ...NO_EDITS, examDate });
      router.push(`/my-course?mode=${body.mode ?? "model"}`);
    } catch (err) {
      setStage("error");
      setMessage((err as Error).message);
    }
  };

  const busy = stage === "reading" || stage === "mapping";
  return (
    <section id="upload" aria-labelledby="upload-title" className="study-surface p-5 sm:p-6">
      <h2 id="upload-title" className="section-title">Build a course map</h2>
      <p className="mb-5 text-sm text-muted">Add your syllabus, notes, problem sets, or open textbook links.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(new FormData(e.currentTarget));
        }}
        aria-busy={busy}
        className="grid gap-4 text-sm"
      >
        <label className="upload-field">
          <span className="flex items-center gap-2 font-semibold"><StudyIcon name="upload" className="size-4" /> Course files</span>
          <input name="files" type="file" multiple accept=".pdf,.txt,application/pdf,text/plain" className="upload-input" aria-describedby="upload-types" />
          <span id="upload-types" className="text-xs text-muted">PDF or TXT · up to 8 files, 15 MB each</span>
        </label>
        <label className="grid gap-1.5">
          <span className="font-medium">Resource links <span className="font-normal text-muted">(optional)</span></span>
          <textarea name="links" rows={2} className="study-field resize-y" placeholder="Paste one URL per line" />
        </label>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="grid w-fit gap-1.5">
            <span className="font-medium">Exam date <span className="font-normal text-muted">(optional)</span></span>
            <input name="examDate" type="date" className="study-field min-h-11" />
          </label>
          <button disabled={busy} className="study-action">
            {busy && <span className="upload-spinner" aria-hidden="true" />}
            {stage === "reading" ? "Reading materials…" : stage === "mapping" ? "Building map…" : "Build my course map"}
            {!busy && <StudyIcon name="arrow" className="motion-arrow size-4" />}
          </button>
        </div>
      </form>
      <p role="status" className="sr-only">{stage === "reading" ? "Reading your materials" : stage === "mapping" ? "Building your course map" : ""}</p>
      {sources.length > 0 && (
        <div className="mt-4">
          <SourceList sources={sources} />
        </div>
      )}
      {message && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {message}
        </p>
      )}
    </section>
  );
}
