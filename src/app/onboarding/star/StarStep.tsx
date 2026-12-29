"use client";
import { useState } from "react";
import Link from "next/link";
import { IGithub, ILock, IStar } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { STAR_REPO } from "@/lib/star-gate";
import styles from "./star.module.css";

export function StarStep({ next, configured, message }: { next: string; configured: boolean; message?: string }) {
  const [opened, setOpened] = useState(false);
  const [checking, setChecking] = useState(false);
  const repo = "https://github.com/" + STAR_REPO;
  const verify = "/api/github/star?" + new URLSearchParams({ next });
  return (
    <div className={styles.sky}>
      <div aria-hidden="true" className={styles.lunar}><div className={styles.light} /></div>
      <header>
        <Logo size={36} light />
        <Link href="/settings" prefetch={false}>Account settings</Link>
      </header>
      <main>
        <h1>Star us on<br />GitHub</h1>
        {opened ? (
          <p>See <strong><IStar /> Starred</strong>? Verify with that GitHub account.</p>
        ) : (
          <p>Please tap <strong><IStar /> Star</strong>, then come back to verify.</p>
        )}
        {!configured ? (
          <p role="alert">Star checks are unavailable right now. Please come back later.</p>
        ) : (
          <>
            {message && <p role="alert">{message}</p>}
            <div className={styles.actions}>
              <a className={opened ? styles.secondary : styles.primary} href={repo} target="_blank"
                rel="noopener noreferrer" onClick={() => setOpened(true)}>
                {!opened && <IGithub className="size-[22px]" />} {opened ? "Reopen GitHub" : "Open GitHub"}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a className={opened ? styles.primary : styles.secondary} href={verify}
                onClick={() => setChecking(true)} aria-busy={checking}>
                {opened && <IGithub className="size-[22px]" />}
                {checking ? "Checking…" : opened ? "Verify my star" : "Already starred?"}
              </a>
            </div>
            <small><ILock className="size-4" /> Stars are public. We only check once.</small>
          </>
        )}
      </main>
    </div>
  );
}
