import Link from "next/link";
import type { ReactNode } from "react";
import { AccountLink } from "@/components/account/AccountLink";
import { StudyIcon } from "./StudyIcon";
import { ThemeToggle } from "./ThemeToggle";

export function Shell({ children, wide, active }: { children: ReactNode; wide?: boolean; active?: "library" | "plan" | "account" }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" className="site-brand">
            <span className="site-mark"><StudyIcon name="map" /></span>
            <span className="max-[440px]:sr-only">Course Cram</span>
          </Link>
          <nav aria-label="Main navigation" className="site-nav">
            <Link href="/" aria-current={active === "library" ? "page" : undefined}>
              Library
            </Link>
            <Link href="/dashboard" aria-current={active === "plan" ? "page" : undefined}>
              <StudyIcon name="calendar" className="size-4 max-[370px]:hidden" />
              Study plan
            </Link>
            <AccountLink active={active === "account"} />
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className={`page-in mx-auto w-full flex-1 px-4 py-6 sm:px-8 sm:py-10 ${wide ? "max-w-7xl" : "max-w-5xl"}`}>
        {children}
      </main>
    </div>
  );
}

export function StudyLoading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="study-surface study-loading">
      <span className="upload-spinner" aria-hidden="true" />
      {children}
    </div>
  );
}

export function Placeholder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-dashed border-line bg-surface p-6">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="space-y-2 text-sm text-muted">{children}</div>
    </section>
  );
}
