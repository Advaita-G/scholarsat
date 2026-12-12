import Link from "next/link";
import type { Metadata } from "next";
import { QUESTIONS } from "@/lib/bank";
import { searchQuestions, snippet } from "@/lib/search";
import { SECTION_LABEL, type Section } from "@/lib/types";
import { Button, DiffBadge, EmptyState, LinkButton, PageTitle } from "@/components/ui";
import { IArrowR } from "@/components/icons";

export const metadata: Metadata = { title: "Search questions" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; section?: string }> }) {
  const sp = await searchParams;
  const query = (sp.q ?? "").slice(0, 120);
  const section: Section | undefined = sp.section === "math" || sp.section === "rw" ? sp.section : undefined;
  const hits = query.trim() ? searchQuestions(QUESTIONS, query, { section, limit: 50 }) : [];
  const setIds = hits.slice(0, 20).map((h) => h.q.id).join(",");
  const setHref = `/practice/play?${new URLSearchParams({ ids: setIds, title: `Search: ${query.trim().slice(0, 40)}` })}`;

  return (
    <div className="animate-rise">
      <PageTitle title="Search questions" sub="Find questions by topic, skill or any word in the question." action={<LinkButton href="/practice" variant="secondary">Back to practice</LinkButton>} />
      <form action="/practice/search" role="search" className="flex flex-wrap items-center gap-2">
        <label htmlFor="q" className="sr-only">Search the question bank</label>
        <input id="q" name="q" type="search" defaultValue={query} maxLength={120} placeholder="Try “percent”, “transitions” or “parabola”"
          className="min-h-11 min-w-0 flex-1 basis-64 rounded-xl border border-line-strong bg-bg px-4 text-[16px] text-ink placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red" />
        <label htmlFor="section" className="sr-only">Section</label>
        <select id="section" name="section" defaultValue={section ?? ""} className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-[15px] text-ink">
          <option value="">Both sections</option>
          <option value="math">Math</option>
          <option value="rw">Reading and Writing</option>
        </select>
        <Button type="submit">Search</Button>
      </form>

      {!query.trim() ? (
        <p className="mt-8 text-[15px] text-muted">Search covers every question in the bank. Put quotes around a phrase to match it exactly.</p>
      ) : hits.length === 0 ? (
        <div className="mt-8"><EmptyState title="No questions match">Try fewer words, or a broader topic such as “ratios” or “verbs”.</EmptyState></div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-muted" aria-live="polite">{hits.length === 50 ? "Top 50 matches" : `${hits.length} ${hits.length === 1 ? "match" : "matches"}`}</p>
            <LinkButton href={setHref} size="sm">Practice the top {Math.min(20, hits.length)} <IArrowR className="h-4 w-4" /></LinkButton>
          </div>
          <ul className="mt-3 grid gap-2.5">
            {hits.map(({ q }) => (
              <li key={q.id}>
                <Link href={`/practice/play?${new URLSearchParams({ ids: q.id, title: q.skill })}`}
                  className="block rounded-2xl border border-line bg-bg p-4 shadow-card transition-colors hover:border-line-strong hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red">
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    <span className="font-medium text-ink">{q.skill}</span>
                    <span aria-hidden="true">·</span><span>{SECTION_LABEL[q.section]}</span>
                    <DiffBadge d={q.difficulty} className="ml-auto" />
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{snippet(q)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
