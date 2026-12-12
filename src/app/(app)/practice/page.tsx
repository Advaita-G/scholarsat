import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { QUESTIONS } from "@/lib/bank";
import { statusSets } from "@/lib/stats";
import type { Difficulty } from "@/lib/types";
import { PracticeFilters, type SkillInfo } from "@/components/PracticeFilters";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage({ searchParams }: { searchParams: Promise<{ section?: string; topic?: string; collection?: string }> }) {
  const sp = await searchParams;
  const user = await getUser();
  const stats = user ? statusSets(user.id) : null;

  const workshop = sp.collection === "skill-workshop";
  const skills: Record<string, SkillInfo> = {};
  for (const q of QUESTIONS) {
    if (workshop && q.collection !== "skill-workshop") continue;
    const s = (skills[q.skill] ??= { total: 0, fresh: 0, byDiff: { E: 0, M: 0, H: 0 } as Record<Difficulty, number>, answered: 0, correct: 0, wrong: 0 });
    s.total++;
    if(q.collection === "skill-workshop") s.fresh++;
    s.byDiff[q.difficulty]++;
    if (stats?.answered.has(q.id)) {
      s.answered++;
      if (stats.incorrect.has(q.id)) s.wrong++; else s.correct++;
    }
  }

  return (
    <>
      <form action="/practice/search" role="search" className="mb-5 flex items-center gap-2">
        <label htmlFor="bank-search" className="sr-only">Search the question bank</label>
        <input id="bank-search" name="q" type="search" maxLength={120} placeholder="Search all questions by topic or word"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-bg px-4 text-[16px] text-ink placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red" />
        <button type="submit" className="min-h-11 rounded-xl border border-line-strong bg-bg px-4 text-[15px] font-medium text-ink hover:bg-surface">Search</button>
      </form>
      <PracticeFilters key={sp.section === "rw" ? "rw" : "math"} section={sp.section === "rw" ? "rw" : "math"} topic={sp.topic} workshop={workshop} skills={skills} signedIn={!!user} />
    </>
  );
}
