/** A study calendar from per-day answer counts. Days are UTC day numbers (ms / 86 400 000), like the rest of the app. */

export type CalCell = { day: number; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean; label: string };
export type Calendar = {
  /** columns are weeks (Monday first), each with 7 cells */
  weeks: CalCell[][];
  activeDays: number;
  total: number;
  currentStreak: number;
  longestStreak: number;
  /** month labels with the week index they start on */
  months: { label: string; week: number }[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 1970-01-01 was a Thursday, so with Monday = 0 the weekday of day number d is (d + 3) mod 7. */
export const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;

export function streaks(days: ReadonlySet<number>, today: number) {
  let longest = 0;
  for (const d of days) {
    if (days.has(d - 1)) continue; // only count from the start of a run
    let n = 0;
    while (days.has(d + n)) n++;
    longest = Math.max(longest, n);
  }
  let current = 0;
  let d = days.has(today) ? today : today - 1;
  while (days.has(d)) { current++; d--; }
  return { current, longest };
}

function level(count: number, max: number): CalCell["level"] {
  if (count <= 0) return 0;
  const r = count / Math.max(1, max);
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
}

export function buildCalendar(counts: ReadonlyMap<number, number>, today: number, weekCount = 12): Calendar {
  const startOfThisWeek = today - weekday(today);
  const first = startOfThisWeek - (weekCount - 1) * 7;
  const max = Math.max(1, ...[...counts.entries()].filter(([d]) => d >= first && d <= today).map(([, c]) => c));
  const weeks: CalCell[][] = [];
  const months: Calendar["months"] = [];
  let active = 0, total = 0, lastMonth = -1;
  for (let w = 0; w < weekCount; w++) {
    const col: CalCell[] = [];
    for (let i = 0; i < 7; i++) {
      const day = first + w * 7 + i;
      const future = day > today;
      const count = future ? 0 : counts.get(day) ?? 0;
      if (count > 0) { active++; total += count; }
      const date = new Date(day * 86_400_000);
      col.push({ day, count, future, level: level(count, max), label: `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}: ${count} answered` });
    }
    const m = new Date((first + w * 7) * 86_400_000).getUTCMonth();
    if (m !== lastMonth) { months.push({ label: MONTHS[m], week: w }); lastMonth = m; }
    weeks.push(col);
  }
  const s = streaks(new Set([...counts.entries()].filter(([, c]) => c > 0).map(([d]) => d)), today);
  return { weeks, activeDays: active, total, currentStreak: s.current, longestStreak: s.longest, months };
}
