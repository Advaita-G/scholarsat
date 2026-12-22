/** Links and text a student can share. Nothing here needs an account or a server. Pure. */

export const MAX_SHARED_QUESTIONS = 40;

/** A path to the practice player with an exact set of questions; anyone can open it, signed in or not. */
export function challengePath(ids: readonly string[], title = "Challenge") {
  const clean = [...new Set(ids.filter((id) => /^[a-z0-9]{3,16}$/i.test(id)))].slice(0, MAX_SHARED_QUESTIONS);
  if (!clean.length) return null;
  return `/practice/play?${new URLSearchParams({ ids: clean.join(","), title: title.slice(0, 60) })}`;
}

export function progressText(p: { answered: number; correct: number; streak: number; estimate: number | null; goal: number | null }) {
  const acc = p.answered ? Math.round((p.correct / p.answered) * 100) : 0;
  const parts = [`${p.answered} SAT questions answered on ScholarSAT (${acc}% right)`];
  if (p.streak > 1) parts.push(`${p.streak}-day streak`);
  if (p.estimate !== null) parts.push(`estimated ${p.estimate}${p.goal ? ` toward a ${p.goal} goal` : ""}`);
  return parts.join(" · ") + ". Free, no account needed to try it.";
}
