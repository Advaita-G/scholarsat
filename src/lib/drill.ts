/** Picks a short practice set from a student's weakest skills. Pure: safe on server and client. */
import type { Section } from "./types";

export type DrillQuestion = { id: string; skill: string; section: Section; family?: string };
export type SkillStat = { section: Section; seen: number; correct: number };

export type Drill = { ids: string[]; skills: string[]; title: string };

/**
 * The weakest skills are those with at least `minSeen` answers and the lowest accuracy. Within a skill, questions the
 * student missed come first, then ones they have not tried, then ones they got right. The result alternates between
 * skills so a set never feels like one long block.
 */
export function weakDrill(
  bySkill: Record<string, SkillStat>,
  questions: readonly DrillQuestion[],
  state: { answered: ReadonlySet<string>; incorrect: ReadonlySet<string> },
  opts: { skills?: number; perSkill?: number; minSeen?: number; random?: () => number } = {},
): Drill | null {
  const { skills = 3, perSkill = 4, minSeen = 3, random = Math.random } = opts;
  const weak = Object.entries(bySkill)
    .filter(([, s]) => s.seen >= minSeen)
    .map(([skill, s]) => ({ skill, acc: s.correct / s.seen }))
    .sort((a, b) => a.acc - b.acc || a.skill.localeCompare(b.skill))
    .slice(0, skills);
  if (!weak.length) return null;

  const rank = (id: string) => (state.incorrect.has(id) ? 0 : state.answered.has(id) ? 2 : 1);
  const lists = weak.map((w) => {
    const pool = questions.filter((q) => q.skill === w.skill);
    const jitter = new Map(pool.map((q) => [q.id, random()]));
    const seenFamilies = new Set<string>();
    const picked: string[] = [];
    for (const q of pool.slice().sort((a, b) => rank(a.id) - rank(b.id) || jitter.get(a.id)! - jitter.get(b.id)!)) {
      if (q.family && seenFamilies.has(q.family)) continue; // don't serve near-twins back to back
      if (q.family) seenFamilies.add(q.family);
      picked.push(q.id);
      if (picked.length === perSkill) break;
    }
    return picked;
  });

  const ids: string[] = [];
  for (let i = 0; i < perSkill; i++) for (const l of lists) if (l[i]) ids.push(l[i]);
  if (!ids.length) return null;
  return { ids, skills: weak.map((w) => w.skill), title: "Weakest skills" };
}

export function drillHref(d: Drill, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ ids: d.ids.join(","), title: d.title, ...extra });
  return `/practice/play?${p}`;
}
