"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { currentUser, loadProfile, logOut } from "@/lib/account/client";
import type { Course } from "@/lib/contracts";
import { NEEDS_REVIEW_BELOW, scoreOf, type CourseEdits, type TopicAttempts } from "@/lib/study/plan";
import type { WarmUpRecord } from "@/lib/study/store";
import styles from "./account.module.css";
import { goTo } from "./LoginForm";

/** Topic and course names from the sample courses, so saved keys can be shown by name. */
export interface KnownNames {
  topics: Record<string, { name: string; href: string }>;
  courses: Record<string, string>;
}

type Profile = Awaited<ReturnType<typeof loadProfile>>;
type State = { kind: "loading" } | { kind: "logged-out" } | { kind: "error"; message: string } | { kind: "ready"; profile: Profile };

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const percent = (n: number) => `${Math.round(n * 100)}%`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Splits saved items by kind: "attempts:ibp" → { kind: "attempts", id: "ibp" }. */
function itemsOf<T>(data: Record<string, unknown>, kind: string): { id: string; value: T }[] {
  return Object.entries(data)
    .filter(([key, value]) => key.startsWith(`${kind}:`) && value != null)
    .map(([key, value]) => ({ id: key.slice(kind.length + 1), value: value as T }));
}

/**
 * The user profile page. Rendered in the browser (CSR): it asks /api/auth who
 * is logged in, then loads their saved data from /api/users/[username].
 */
export function ProfileView({ known }: { known: KnownNames }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    (async () => {
      const username = await currentUser();
      if (!username) return live && setState({ kind: "logged-out" });
      try {
        const profile = await loadProfile(username);
        if (live) setState({ kind: "ready", profile });
      } catch (err) {
        if (live) setState({ kind: "error", message: (err as Error).message });
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (state.kind === "loading") return <p className={styles.note}>Loading your profile…</p>;
  if (state.kind === "error") return <p className={styles.error}>{state.message}</p>;
  if (state.kind === "logged-out") {
    return (
      <section className={styles.section}>
        <p className="mb-3">Log in to see your profile and keep your progress on any computer.</p>
        <Link href="/login" className={`${styles.primary} inline-flex items-center`}>
          Log in or create an account
        </Link>
      </section>
    );
  }

  const { profile } = state;
  const data = profile.data;
  const uploaded = itemsOf<Course>(data, "course");
  const attempts = itemsOf<TopicAttempts>(data, "attempts").sort((a, b) => b.value.latest.at.localeCompare(a.value.latest.at));
  // Only courses the student actually changed (an untouched map saves empty edits).
  const edits = itemsOf<CourseEdits>(data, "edits").filter(
    ({ value }) => Object.keys(value.names ?? {}).length || Object.keys(value.order ?? {}).length || value.notOnExam?.length || value.examDate,
  );
  const warmUps = itemsOf<WarmUpRecord>(data, "warmup");
  const teachBacks = itemsOf<string>(data, "teachback");

  // Names for topics in the student's own uploaded course, on top of the sample ones.
  const topics = { ...known.topics };
  for (const { value: course } of uploaded) {
    for (const unit of course.units) for (const t of unit.topics) topics[t.id] ??= { name: t.name, href: "/my-course" };
  }
  const topicName = (id: string) => topics[id]?.name ?? id;
  const courseName = (id: string) => known.courses[id] ?? uploaded.find((c) => c.id === id || c.value.id === id)?.value.name ?? "Your uploaded course";
  const testsTaken = attempts.reduce((sum, a) => sum + a.value.count, 0);

  return (
    <div className="space-y-6">
      <section className={styles.banner} aria-label="Account">
        <span className={styles.avatar} aria-hidden="true">
          {profile.username.slice(0, 1)}
        </span>
        <div className={styles.bannerText}>
          <h2 className={styles.name}>{profile.username}</h2>
          <p className={styles.dates}>
            Member since {day(profile.createdAt)} · Last login {day(profile.lastLoginAt)}
            {profile.storage === "supabase" && " · Saved in Supabase"}
          </p>
        </div>
        <button
          type="button"
          className={styles.logout}
          onClick={async () => {
            await logOut();
            goTo("/login");
          }}
        >
          Log out
        </button>
      </section>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statNumber}>{testsTaken}</span>
          <span className={styles.statLabel}>Tests taken</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>{attempts.length}</span>
          <span className={styles.statLabel}>Topics tested</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>{uploaded.length}</span>
          <span className={styles.statLabel}>Courses uploaded</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>{warmUps.length}</span>
          <span className={styles.statLabel}>Warm-ups done</span>
        </div>
      </div>

      <section className={styles.section} aria-labelledby="my-tests">
        <h3 id="my-tests" className={styles.sectionTitle}>
          My Test results
        </h3>
        {attempts.length === 0 ? (
          <p className={styles.empty}>No Tests yet. Open a topic and take its Test; your score is saved here.</p>
        ) : (
          <ul className={styles.list}>
            {attempts.map(({ id, value }) => {
              const latest = scoreOf(value.latest);
              return (
                <li key={id} className={styles.row}>
                  <span>
                    <Link href={topics[id]?.href ?? "/dashboard"} className="font-semibold underline-offset-2 hover:underline">
                      {topicName(id)}
                    </Link>
                    <br />
                    <span className={styles.small}>
                      {value.count} {value.count === 1 ? "try" : "tries"} · first {percent(scoreOf(value.first))} · latest on {day(value.latest.at)}
                      {value.latest.level ? ` (${value.latest.level})` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={styles.bar} aria-hidden="true">
                      <span className={`${styles.barFill} ${latest < NEEDS_REVIEW_BELOW ? styles.low : ""}`} style={{ width: percent(latest) }} />
                    </span>
                    <strong>{percent(latest)}</strong>
                    <span className={styles.small}>
                      ({value.latest.earned}/{value.latest.possible})
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="my-courses">
        <h3 id="my-courses" className={styles.sectionTitle}>
          My courses and edits
        </h3>
        {uploaded.length === 0 && edits.length === 0 ? (
          <p className={styles.empty}>
            Nothing yet. <Link href="/" className="underline">Upload your class materials</Link> or edit a course map.
          </p>
        ) : (
          <ul className={styles.list}>
            {uploaded.map(({ id, value }) => (
              <li key={`course-${id}`} className={styles.row}>
                <span>
                  <Link href="/my-course" className="font-semibold underline-offset-2 hover:underline">
                    {value.name}
                  </Link>
                  <br />
                  <span className={styles.small}>
                    Uploaded · {plural(value.units.length, "unit")} · {plural(value.units.reduce((n, u) => n + u.topics.length, 0), "topic")} · {plural(value.sources.length, "file")}
                  </span>
                </span>
              </li>
            ))}
            {edits.map(({ id, value }) => {
              const renamed = Object.keys(value.names ?? {}).length;
              const moved = Object.keys(value.order ?? {}).length;
              const skipped = value.notOnExam?.length ?? 0;
              return (
                <li key={`edits-${id}`} className={styles.row}>
                  <span>
                    <strong>{courseName(id)}</strong>
                    <br />
                    <span className={styles.small}>
                      {moved} {moved === 1 ? "unit" : "units"} reordered · {renamed} renamed · {skipped} not on exam
                      {value.examDate ? ` · exam ${value.examDate}` : ""}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(warmUps.length > 0 || teachBacks.length > 0) && (
        <section className={styles.section} aria-labelledby="my-activity">
          <h3 id="my-activity" className={styles.sectionTitle}>
            Warm-ups and teach-backs
          </h3>
          <ul className={styles.list}>
            {warmUps.map(({ id, value }) => (
              <li key={`warm-${id}`} className={styles.row}>
                <span>Warm-up: {topicName(id)}</span>
                <span className={styles.small}>{"skipped" in value ? "Skipped" : `${value.correct} of ${value.total} right`}</span>
              </li>
            ))}
            {teachBacks.map(({ id, value }) => (
              <li key={`teach-${id}`} className={styles.row}>
                <span className="grid gap-1">
                  <span>In your own words: {topicName(id)}</span>
                  <q className={styles.quote}>{value}</q>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
