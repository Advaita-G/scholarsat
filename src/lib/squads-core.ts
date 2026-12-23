/** Study squads: small groups of friends who keep each other going. Only names, streaks and counts are shared. Pure. */
import { streaks } from "./calendar";

export const SQUAD_MAX_MEMBERS = 12;
export const MAX_SQUADS_PER_USER = 10;

export const isSquadCode = (v: unknown): v is string => typeof v === "string" && /^[A-HJ-NP-Z2-9]{6}$/.test(v);

export function cleanSquadName(v: unknown) {
  return String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

/** "Maya Chen" becomes "Maya C." so a squad shows who is studying without showing full names. */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Student";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** A day counts for the squad when at least half the members (rounded up) answered a question. */
export function dayCounts(studied: number, members: number) {
  return members > 0 && studied >= Math.max(1, Math.ceil(members / 2));
}

export function squadStreak(memberDays: readonly ReadonlySet<number>[], today: number) {
  const members = memberDays.length;
  if (!members) return { current: 0, longest: 0 };
  const tally = new Map<number, number>();
  for (const days of memberDays) for (const d of days) tally.set(d, (tally.get(d) ?? 0) + 1);
  const good = new Set<number>();
  for (const [d, n] of tally) if (dayCounts(n, members)) good.add(d);
  return streaks(good, today);
}

export type SquadMemberView = { userId: number; name: string; me: boolean; today: number; streak: number; week: boolean[] };

export function memberView(m: { userId: number; name: string }, me: number, days: ReadonlyMap<number, number>, today: number): SquadMemberView {
  const set = new Set([...days].filter(([, n]) => n > 0).map(([d]) => d));
  return {
    userId: m.userId,
    name: shortName(m.name),
    me: m.userId === me,
    today: days.get(today) ?? 0,
    streak: streaks(set, today).current,
    week: Array.from({ length: 7 }, (_, i) => set.has(today - 6 + i)),
  };
}
