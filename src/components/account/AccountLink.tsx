"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACCOUNT_CHANGED, currentUser } from "@/lib/account/client";

/** The header link: "Log in" when logged out, your username (to your profile) when logged in. */
export function AccountLink({ active }: { active?: boolean }) {
  const [username, setUsername] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const check = () => currentUser().then((name) => live && setUsername(name));
    check();
    window.addEventListener(ACCOUNT_CHANGED, check);
    return () => {
      live = false;
      window.removeEventListener(ACCOUNT_CHANGED, check);
    };
  }, []);

  if (username === undefined) return null; // still checking
  return (
    <Link href={username ? "/profile" : "/login"} className="site-account" aria-current={active ? "page" : undefined}>
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </svg>
      <span className="max-w-32 truncate max-[540px]:sr-only">{username ?? "Log in"}</span>
    </Link>
  );
}
