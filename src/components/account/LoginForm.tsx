"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { currentUser, logIn, logOut, signUp } from "@/lib/account/client";
import styles from "./account.module.css";

/**
 * A full page load after logging in or out, not a client-side jump: pages the
 * browser fetched while logged out were redirected to /login, and a full load
 * makes every page ask the server again with the new login cookie.
 */
export function goTo(path: string) {
  window.location.assign(path);
}

/** Where to go after logging in: the page the student asked for (?next=/...), or the upload page. */
function nextPage(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/** Username + password form. "Log in" for an existing account, "Create account" for a new one. */
export function LoginForm() {
  const [loggedInAs, setLoggedInAs] = useState<string | null | undefined>(undefined);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    currentUser().then(setLoggedInAs);
  }, []);

  async function submit(action: "login" | "signup") {
    setBusy(true);
    setError(null);
    const result = action === "login" ? await logIn(username, password) : await signUp(username, password);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    goTo(nextPage());
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pressed = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    submit(pressed === "signup" ? "signup" : "login");
  }

  if (loggedInAs === undefined) return <p className={styles.note}>Checking…</p>;

  if (loggedInAs) {
    return (
      <div className={styles.loginCard}>
        <p>
          You&apos;re logged in as <strong>{loggedInAs}</strong>.
        </p>
        <div className={styles.buttons}>
          <Link href="/" className={`${styles.primary} inline-flex items-center`}>
            Go to my courses
          </Link>
          <Link href="/profile" className={`${styles.secondary} inline-flex items-center`}>
            My profile
          </Link>
          <button
            type="button"
            className={styles.secondary}
            onClick={async () => {
              await logOut();
              goTo("/login");
            }}
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.loginCard} onSubmit={onSubmit} aria-describedby="login-note">
      <label className={styles.field}>
        Username
        <input
          className={styles.input}
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9_]+"
        />
        <span className={styles.hint}>3 to 20 letters, numbers or _</span>
      </label>
      <label className={styles.field}>
        Password
        <input
          className={styles.input}
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          maxLength={100}
        />
        <span className={styles.hint}>At least 6 characters</span>
      </label>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.buttons}>
        <button type="submit" value="login" className={styles.primary} disabled={busy}>
          {busy ? "Please wait…" : "Log in"}
        </button>
        <button type="submit" value="signup" className={styles.secondary} disabled={busy}>
          Create account
        </button>
      </div>
      <p id="login-note" className={styles.note}>
        Your Test results, course maps and edits are saved to your account, so they follow you to any computer.
      </p>
    </form>
  );
}
