import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { BY_ID } from "@/lib/bank";
import { statusSets } from "@/lib/stats";
import { db } from "@/lib/db";
import { MISS_REASONS, isMissReason, patternAdvice } from "@/lib/miss-reasons";
import { reasonCounts, reasonsByQuestion } from "@/lib/miss-store";
import { challengePath } from "@/lib/share";
import { ShareButton } from "@/components/ShareButton";
import { SECTION_LABEL } from "@/lib/types";
import { Badge, Card, DiffBadge, EmptyState, HeaderCard, LinkButton, PageTitle } from "@/components/ui";
import { IBookmark, IChevR, IRefresh } from "@/components/icons";

export const metadata: Metadata = { title: "Review" };

export default async function Review({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const st = statusSets(user.id);
  const missedAll = [...st.incorrect].map((id) => BY_ID.get(id)).filter(Boolean).map((q) => q!);
  const reasons = reasonsByQuestion(db, user.id);
  const filter = sp.reason === "none" || isMissReason(sp.reason) ? sp.reason : null;
  const missed = filter ? missedAll.filter((q) => (filter === "none" ? !reasons.has(q.id) : reasons.get(q.id) === filter)) : missedAll;
  const tally = (id: string) => missedAll.filter((q) => reasons.get(q.id) === id).length;
  const untagged = missedAll.filter((q) => !reasons.has(q.id)).length;
  const advice = patternAdvice(reasonCounts(db, user.id).counts);
  const label = (id: string) => MISS_REASONS.find((r) => r.id === id)?.label ?? id;
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-[13px] ${active ? "border-red bg-red-50 text-red" : "border-line text-muted hover:text-ink"}`;
  const share = challengePath(missed.map((q) => q.id), "Mistake challenge");
  const saved = [...st.bookmarks].map((id) => BY_ID.get(id)).filter(Boolean).map((q) => q!);

  const List = ({ items }: { items: typeof missed }) => (
    <div className="max-h-[540px] overflow-y-auto scroll-thin">
      <ul className="divide-y divide-line">
        {items.slice(0, 100).map((q) => (
          <li key={q.id}>
            <Link href={`/practice/play?ids=${q.id}&title=Review`} className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium group-hover:text-red">{q.skill}</p>
                <p className="text-xs text-muted">{SECTION_LABEL[q.section]} · {q.domain}{reasons.has(q.id) && items === missed ? <> · <span className="text-ink-2">{label(reasons.get(q.id)!)}</span></> : null}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2"><DiffBadge d={q.difficulty} /><IChevR className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" /></div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div>
      <PageTitle title="Review" sub="Turn mistakes into points. Missed questions stay here until you get them right." />
      {missedAll.length > 0 && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-[62ch]">
              <h2 className="text-[17px] font-medium">Mistake log</h2>
              {advice ? (
                <p className="mt-1 text-sm text-ink-2">
                  <Badge tone="gold">{label(advice.reason)}</Badge> is behind {Math.round(advice.share * 100)}% of the misses you tagged. {advice.tip}
                </p>
              ) : (
                <p className="mt-1 text-sm text-muted">After a wrong answer, tap why you missed it. A few of those and this shows your pattern, with a tip.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton size="sm" variant="secondary" href="/review/notebook">Mistake notebook</LinkButton>
              {share && <ShareButton path={share} title="ScholarSAT challenge" text="Try the questions I missed:" label="Challenge a friend" />}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter missed questions by reason">
            <Link href="/review" className={chip(!filter)} aria-current={!filter ? "true" : undefined}>All {missedAll.length}</Link>
            {MISS_REASONS.map((r) => (
              <Link key={r.id} href={`/review?reason=${r.id}`} className={chip(filter === r.id)} aria-current={filter === r.id ? "true" : undefined}>{r.label} {tally(r.id)}</Link>
            ))}
            {untagged > 0 && <Link href="/review?reason=none" className={chip(filter === "none")} aria-current={filter === "none" ? "true" : undefined}>No reason {untagged}</Link>}
          </div>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <HeaderCard
          title={<>Missed questions <span className="ml-1 text-white/75 tabular-nums">{missed.length}</span></>}
          right={missed.length > 0 && <LinkButton size="sm" variant="secondary" href={`/practice/play?ids=${missed.slice(0, 50).map((q) => q.id).join(",")}&title=${encodeURIComponent("Mistake review")}`}>Retry all</LinkButton>}
          bodyClassName=""
        >
          {missed.length ? <List items={missed} /> : <EmptyState icon={<IRefresh />} title="Nothing to fix yet">Questions you answer incorrectly show up here.</EmptyState>}
        </HeaderCard>
        <HeaderCard
          tone="gold"
          title={<>Saved questions <span className="ml-1 text-white/75 tabular-nums">{saved.length}</span></>}
          right={saved.length > 0 && <LinkButton size="sm" variant="secondary" href={`/practice/play?ids=${saved.slice(0, 50).map((q) => q.id).join(",")}&title=Saved`}>Practice saved</LinkButton>}
          bodyClassName=""
        >
          {saved.length ? <List items={saved} /> : <EmptyState icon={<IBookmark />} title="No saved questions">Tap &ldquo;Save&rdquo; on any question to keep it here for later.</EmptyState>}
        </HeaderCard>
      </div>
    </div>
  );
}
