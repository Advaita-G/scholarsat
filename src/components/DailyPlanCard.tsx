import Link from "next/link";
import type { DailyPlan } from "@/lib/daily-plan";
import { HeaderCard } from "./ui";
import { IChevR } from "./icons";

/** Dashboard card: a short plan for today, built from what is due and what needs work. */
export function DailyPlanCard({ plan }: { plan: DailyPlan }) {
  return (
    <HeaderCard title="Today's plan" tone="gold" right={plan.steps.length > 0 ? <span>about {plan.minutes} min</span> : undefined} bodyClassName="p-5">
      {plan.steps.length ? (
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {plan.steps.map((s, i) => (
            <li key={s.id} className="min-w-0">
              <Link href={s.href} className="group flex items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-sm transition-colors hover:border-red-200 hover:bg-red-50/50">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-medium tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.title}</span>
                  <span className="block text-xs text-muted">{s.detail}</span>
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">{s.minutes} min</span>
                <IChevR className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">
          {plan.allDone ? "You've done today's plan. Nice work." : "Nothing is waiting. Pick a skill to practice, or take a mock test."}{" "}
          <Link href="/practice" className="text-red hover:underline">Choose practice</Link>
        </p>
      )}
    </HeaderCard>
  );
}
