import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QUESTIONS } from "@/lib/bank";
import { allSkills, skillBySlug } from "@/lib/skills";
import { SECTION_LABEL, type Difficulty, type Question } from "@/lib/types";
import { PublicShell } from "@/components/PublicShell";
import { Passage } from "@/components/QuestionBody";
import { Rich } from "@/components/Rich";
import { Badge, DiffBadge, LinkButton } from "@/components/ui";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allSkills().map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const e = skillBySlug((await params).slug);
  if (!e) return {};
  const n = QUESTIONS.filter((q) => q.skill === e.skill).length;
  return {
    title: `Free SAT ${e.skill} practice questions`,
    description: `${n} free SAT ${SECTION_LABEL[e.section]} practice questions on ${e.skill}, with step-by-step explanations. No account needed.`,
    alternates: { canonical: `/sat/${e.slug}` },
  };
}

const LETTERS = ["A", "B", "C", "D"];

/** One short example per difficulty, favoring questions that need no long passage. */
function samples(skill: string): Question[] {
  const pool = QUESTIONS.filter((q) => q.skill === skill && !q.passage2);
  const out: Question[] = [];
  for (const d of ["E", "M", "H"] as Difficulty[]) {
    const pick = pool.filter((q) => q.difficulty === d).sort((a, b) => (a.passage?.length ?? 0) + a.stem.length - ((b.passage?.length ?? 0) + b.stem.length) || a.id.localeCompare(b.id))[0];
    if (pick) out.push(pick);
  }
  return out;
}

export default async function SkillPage({ params }: Params) {
  const e = skillBySlug((await params).slug);
  if (!e) notFound();
  const all = QUESTIONS.filter((q) => q.skill === e.skill);
  const by = { E: 0, M: 0, H: 0 } as Record<Difficulty, number>;
  for (const q of all) by[q.difficulty]++;
  const related = allSkills().filter((s) => s.domain === e.domain && s.slug !== e.slug);
  const practice = `/practice/play?section=${e.section}&skill=${encodeURIComponent(e.skill)}`;

  return (
    <PublicShell>
      <p className="eyebrow text-gold-600">{SECTION_LABEL[e.section]} · {e.domain}</p>
      <h1 className="mt-1 font-display text-4xl font-semibold">Free SAT {e.skill} practice</h1>
      <p className="mt-3 max-w-2xl text-muted">
        {all.length} free questions on {e.skill}: {by.E} easy, {by.M} medium and {by.H} hard. Try the examples below, then practice with instant feedback and an explanation for every question.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <LinkButton href={practice}>Practice {e.skill}</LinkButton>
        <LinkButton href={`${practice}&timed=1`} variant="secondary">Timed practice</LinkButton>
      </div>

      <h2 className="mt-12 font-display text-2xl font-semibold">Example questions</h2>
      <div className="mt-4 grid gap-8">
        {samples(e.skill).map((q, i) => (
          <article key={q.id} className="rounded-2xl border border-line p-5">
            <div className="flex items-center gap-2"><Badge>Example {i + 1}</Badge><DiffBadge d={q.difficulty} /></div>
            <div className="mt-4 grid gap-4">
              <Passage q={q} />
              <Rich text={q.stem} className="text-[17px] font-medium" />
              {q.choices && (
                <ol className="grid gap-2">
                  {q.choices.map((c, k) => (
                    <li key={k} className="flex gap-3 rounded-lg border border-line px-3.5 py-2.5"><span className="font-medium text-muted">{LETTERS[k]}</span><Rich text={c} as="span" /></li>
                  ))}
                </ol>
              )}
              {!q.choices && <p className="text-sm text-muted">Type-in answer: enter a number.</p>}
            </div>
            <details className="mt-4 rounded-xl bg-surface-2 p-4">
              <summary className="cursor-pointer font-medium">Show the answer and explanation</summary>
              <p className="mt-3 text-sm">Answer: <span className="font-medium">{q.answer}</span></p>
              <Rich text={q.explanation} className="mt-2 text-[15px]" />
            </details>
          </article>
        ))}
      </div>

      {related.length > 0 && (
        <>
          <h2 className="mt-12 font-display text-2xl font-semibold">More {e.domain} skills</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map((s) => <li key={s.slug}><Link href={`/sat/${s.slug}`} className="inline-block rounded-full border border-line px-3.5 py-1.5 text-sm hover:border-red-200 hover:bg-red-50/50">{s.skill}</Link></li>)}
          </ul>
        </>
      )}
    </PublicShell>
  );
}
