"use client";
import { useState } from "react";
import Link from "next/link";
import { IGithub, IStar } from "@/components/icons";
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
      <header>
        <Logo size={36} light />
        <Link href="/settings" prefetch={false}>Account settings</Link>
      </header>
      <main>
        <h1>Star ScholarSAT</h1>
        <p>To continue, please select <strong><IStar /> Star</strong> on GitHub.<br />Then come back here to verify it.</p>
        {!configured ? (
          <p role="alert">Star checks are unavailable right now. Please come back later.</p>
        ) : (
          <>
            {message && <p role="alert">{message}</p>}
            <div className={styles.actions}>
              <a className={opened ? styles.secondary : styles.primary} href={repo} target="_blank"
                rel="noopener noreferrer" onClick={() => setOpened(true)}>
                <IGithub className="size-[22px]" /> {opened ? "Reopen GitHub" : "Open GitHub"}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a className={opened ? styles.primary : styles.secondary} href={verify}
                onClick={() => setChecking(true)} aria-busy={checking}>
                {checking ? "Connecting to GitHub…" : opened ? "Verify my star" : "Already starred? Verify now"}
              </a>
            </div>
            <small>Stars are public. We only check once.</small>
          </>
        )}
      </main>
    </div>
  );
}
