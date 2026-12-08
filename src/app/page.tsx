import Link from "next/link";
import { UploadMaterials } from "@/components/map/UploadMaterials";
import { Shell } from "@/components/ui/Shell";
import { StarField } from "@/components/ui/StarField";
import { StudyIcon } from "@/components/ui/StudyIcon";
import { COURSES } from "@/lib/content";

const sampleTopic = "/courses/calc2/integration-by-parts";
const stages = [
  { id: "watch", label: "Watch", summary: "Follow a worked example" },
  { id: "practice", label: "Practice", summary: "Check your steps with a tutor" },
  { id: "test", label: "Test", summary: "Find out what to review" },
] as const;

export default function Home() {
  return (
    <Shell wide active="library">
      <section className="home-hero" aria-labelledby="home-title">
        <StarField />
        <div className="hero-copy">
          <h1 id="home-title">Know what to{" "}<em>study next.</em></h1>
          <p>Turn your syllabus, notes, and problem sets into a study plan for your class.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link href="#upload" className="hero-action">
              <StudyIcon name="upload" className="size-4" />
              Add your materials
            </Link>
            <Link href="#sample-courses" className="hero-secondary">Explore samples <span aria-hidden="true">↓</span></Link>
          </div>
        </div>

        <div className="hero-map">
          <div className="hero-orbit" aria-hidden="true" />
          <div className="hero-route">
            <div className="route-label"><StudyIcon name="map" className="size-4" /> Sample study route</div>
            <h2>Integration by parts</h2>
            <ol className="route-stops">
              {stages.map(({ id, label, summary }) => (
                <li key={id}>
                  <Link href={`${sampleTopic}/${id}`}>
                    <span className="route-marker"><StudyIcon name={id} className="size-[18px]" /></span>
                    <span className="min-w-0"><strong>{label}</strong><span>{summary}</span></span>
                    <StudyIcon name="arrow" className="motion-arrow ml-auto size-4 shrink-0" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className="home-workspace mt-6 grid items-start gap-6 lg:grid-cols-[1.08fr_1fr]">
        <UploadMaterials />
        <section id="sample-courses" className="sample-library" aria-labelledby="samples-title">
          <h2 id="samples-title" className="section-title">Sample courses</h2>
          <p className="mb-5 text-sm text-muted">Start studying without uploading anything.</p>
          <ul className="grid gap-3">
            {Object.values(COURSES).map((course) => {
              const calculus = course.subject === "calculus";
              return (
                <li key={course.id}>
                  <Link href={`/courses/${course.id}`} className="sample-link">
                    <span className={`sample-icon ${calculus ? "sample-icon-math" : "sample-icon-code"}`}>
                      <StudyIcon name={calculus ? "integral" : "code"} className="size-6" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{course.name.replace(" (sample course)", "")}</span>
                      <span className="mt-1 block text-sm text-muted">{calculus ? "Integration by parts" : "Heapsort"} · {course.units.length} units</span>
                    </span>
                    <StudyIcon name="arrow" className="motion-arrow ml-auto size-5 shrink-0 text-primary" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Shell>
  );
}
