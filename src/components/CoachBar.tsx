import Link from "next/link";
import type { CoachMove } from "@/lib/coach";
import { LinkButton } from "./ui";
import { IArrowR } from "./icons";

/** The one thing to do right now. It changes after every session because it is built from live data. */
export function CoachBar({ move }: { move: CoachMove }) {
  return (
    <section aria-label="What to do now" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-bg p-5 shadow-card">
      <div className="min-w-0 flex-1 basis-72">
        <p className="eyebrow text-gold-600">Do this now</p>
        <h2 className="mt-1 text-[20px] leading-snug font-medium">{move.label}</h2>
        <p className="mt-1 text-sm text-muted">{move.why}</p>
        {move.after > 0 && <p className="mt-2 text-xs text-muted">{move.after} more step{move.after === 1 ? "" : "s"} after this in today&apos;s plan.</p>}
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <LinkButton href={move.href}>Start <IArrowR className="h-4 w-4" /></LinkButton>
        <Link href="/offline" prefetch={false} className="text-xs text-muted hover:text-ink hover:underline">Going offline? Get a practice pack</Link>
      </div>
    </section>
  );
}
