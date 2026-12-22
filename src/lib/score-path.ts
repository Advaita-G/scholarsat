/** Where a student stands against their goal score, and what pace closes the gap. Pure: safe on server and client. */

export type PathStatus = "no-goal" | "no-data" | "reached" | "on-track" | "stretch" | "behind" | "no-date" | "past";

export type ScorePath = {
  current: number | null;
  goal: number | null;
  gap: number | null;
  daysLeft: number | null;
  /** points to gain per week to land on the goal by test day */
  perWeek: number | null;
  status: PathStatus;
  /** change between the last two mock tests (or first and last of the last three), if there are two or more */
  trend: number | null;
  headline: string;
  detail: string;
};

/** Gains students can usually sustain: up to about this many points a week is on track, up to the next is a stretch. */
export const ON_TRACK_PER_WEEK = 15;
export const STRETCH_PER_WEEK = 30;

export function daysBetween(iso: string, now: Date) {
  const start = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - start) / 86_400_000);
}

export function scorePath(input: { current: number | null; goal: number | null; testDate: string | null; history?: number[]; now?: Date }): ScorePath {
  const now = input.now ?? new Date();
  const h = (input.history ?? []).filter((n) => Number.isFinite(n));
  const trend = h.length >= 2 ? h[h.length - 1] - h[Math.max(0, h.length - 3)] : null;
  const daysLeft = input.testDate && /^\d{4}-\d{2}-\d{2}$/.test(input.testDate) ? daysBetween(input.testDate, now) : null;
  const base = { current: input.current, goal: input.goal, daysLeft, trend, perWeek: null as number | null, gap: null as number | null };

  if (input.goal === null) return { ...base, status: "no-goal", headline: "Set a goal score", detail: "Pick a target in Settings and this card shows the pace to reach it." };
  if (input.current === null) return { ...base, status: "no-data", headline: `Goal: ${input.goal}`, detail: "Answer about 10 questions in each section, or take a mock test, and your estimated score appears here." };

  const gap = input.goal - input.current;
  if (gap <= 0) return { ...base, gap, status: "reached", headline: "You're at your goal", detail: `Your estimate is ${input.current}, at or above ${input.goal}. Keep it there, or raise the goal.` };
  if (daysLeft === null) return { ...base, gap, status: "no-date", headline: `${gap} points to go`, detail: "Add your test date in Settings to see how many points a week you need." };
  if (daysLeft < 0) return { ...base, gap, status: "past", headline: `${gap} points to go`, detail: "Your test date has passed. Pick the next date in Settings." };

  const weeks = Math.max(1, daysLeft / 7);
  const perWeek = Math.round((gap / weeks) * 10) / 10;
  const status: PathStatus = perWeek <= ON_TRACK_PER_WEEK ? "on-track" : perWeek <= STRETCH_PER_WEEK ? "stretch" : "behind";
  const pace = `${perWeek % 1 === 0 ? perWeek : perWeek.toFixed(1)} points a week for ${weeks < 2 ? "the next week" : `${Math.round(weeks)} weeks`}`;
  const detail =
    status === "on-track" ? `That's ${pace}, a pace most students can keep.`
    : status === "stretch" ? `That's ${pace}. Doable with steady daily work.`
    : `That's ${pace}, which is steep. Consider a later test date or a closer first goal.`;
  return { ...base, gap, perWeek, status, headline: `${gap} points to go`, detail };
}
