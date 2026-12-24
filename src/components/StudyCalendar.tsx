import type { Calendar } from "@/lib/calendar";
import { Card } from "./ui";

const DAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

/** The last 12 weeks, one square per day. Darker means more questions answered. Plain markup, no script. */
export function StudyCalendar({ cal }: { cal: Calendar }) {
  const fill = (level: number) => (level === 0 ? "var(--surface-2)" : `color-mix(in srgb, var(--gold) ${[0, 28, 52, 76, 100][level]}%, var(--surface-2))`);
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-medium">Study calendar</h2>
        <span className="text-xs text-muted">Last 12 weeks</span>
      </div>
      <div className="mt-3 overflow-x-auto pb-1">
        <div className="inline-flex gap-[3px]" role="img" aria-label={`${cal.activeDays} days studied in the last 12 weeks, ${cal.total} questions answered`}>
          <div className="mr-1 grid grid-rows-[16px_repeat(7,14px)] gap-[3px] text-[10px] leading-[14px] text-muted" aria-hidden="true">
            <span />
            {DAYS.map((d, i) => <span key={i}>{d}</span>)}
          </div>
          {cal.weeks.map((w, wi) => (
            <div key={wi} className="grid grid-rows-[16px_repeat(7,14px)] gap-[3px]">
              <span className="text-[10px] leading-4 text-muted" aria-hidden="true">{cal.months.find((m) => m.week === wi)?.label ?? ""}</span>
              {w.map((c) => (
                <span key={c.day} title={c.future ? undefined : c.label} className="block h-[14px] w-[14px] rounded-[3px]" style={{ background: c.future ? "transparent" : fill(c.level) }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-surface-2 py-2.5"><dt className="text-xs text-muted">Days studied</dt><dd className="text-lg tabular-nums">{cal.activeDays}</dd></div>
        <div className="rounded-xl bg-surface-2 py-2.5"><dt className="text-xs text-muted">Questions</dt><dd className="text-lg tabular-nums">{cal.total}</dd></div>
        <div className="rounded-xl bg-surface-2 py-2.5"><dt className="text-xs text-muted">Longest streak</dt><dd className="text-lg tabular-nums">{cal.longestStreak}</dd></div>
      </dl>
    </Card>
  );
}
