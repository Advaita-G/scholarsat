import type { Question, Section } from "./types";

export type SearchHit = { q: Question; score: number };

const stripMath = (s: string) => s.replace(/\\\(|\\\)|\\[a-zA-Z]+|[{}^_$]/g, " ");
const norm = (s: string) => stripMath(s).toLowerCase().replace(/\s+/g, " ").trim();

/** Words to look for. Quoted text stays together as one phrase, everything else splits on spaces. */
export function searchTerms(query: string): string[] {
  const terms: string[] = [];
  const rest = query.replace(/"([^"]+)"/g, (_, phrase: string) => { terms.push(norm(phrase)); return " "; });
  for (const w of norm(rest).split(" ")) if (w.length > 1 || /\d/.test(w)) terms.push(w);
  return [...new Set(terms.filter(Boolean))].slice(0, 6);
}

/**
 * Finds questions where every term appears somewhere in the question. Matches in the skill or domain
 * count most, then the question stem, then the passage, choices and table. Answers and explanations
 * are never searched, so a result list cannot leak them.
 */
export function searchQuestions(pool: Question[], query: string, opts: { section?: Section; limit?: number } = {}): SearchHit[] {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const hits: SearchHit[] = [];
  for (const q of pool) {
    if (opts.section && q.section !== opts.section) continue;
    const label = norm(`${q.skill} ${q.domain}`);
    const stem = norm(q.stem);
    const body = norm([q.passage, q.passage2, ...(q.choices ?? []), q.table ? `${q.table.caption ?? ""} ${q.table.headers.join(" ")} ${q.table.rows.flat().join(" ")}` : ""].filter(Boolean).join(" "));
    let score = 0;
    let all = true;
    for (const t of terms) {
      const s = (label.includes(t) ? 6 : 0) + (stem.includes(t) ? 3 : 0) + (body.includes(t) ? 1 : 0);
      if (!s) { all = false; break; }
      score += s;
    }
    if (all) hits.push({ q, score });
  }
  hits.sort((a, b) => b.score - a.score || a.q.id.localeCompare(b.q.id));
  return hits.slice(0, opts.limit ?? 50);
}

/** A short plain-text preview of a question for a result row. */
export function snippet(q: Question, max = 170): string {
  const raw = (q.passage ? `${q.passage} ${q.stem}` : q.stem).replace(/_{4,}/g, " ~~~~ ");
  const flat = norm(raw).replace(/~~~~/g, "____");
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}...` : flat;
}
