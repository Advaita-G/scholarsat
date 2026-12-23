import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { squadView } from "@/lib/squads";
import { isSquadCode } from "@/lib/squads-core";
import { weekday } from "@/lib/calendar";
import { JoinSquadButton, LeaveSquadButton } from "@/components/SquadForms";
import { ShareButton } from "@/components/ShareButton";
import { Badge, Card, HeaderCard, PageTitle } from "@/components/ui";
import { IFireSolid } from "@/components/icons";

export const metadata: Metadata = { title: "Squad", robots: { index: false, follow: false } };

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

export default async function SquadPage({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  const user = await requireUser();
  const v = isSquadCode(code) ? squadView(code, user.id) : null;
  if (!v) notFound();
  if (!v.member) {
    return (
      <div className="mx-auto max-w-md">
        <Card className="text-center">
          <p className="eyebrow text-gold-600">You&apos;re invited</p>
          <h1 className="mt-1 text-[24px] leading-tight font-medium">{v.name}</h1>
          <p className="mt-1 text-sm text-muted">{v.members} member{v.members === 1 ? "" : "s"}. Members see each other&apos;s first names, streaks and daily activity.</p>
          <div className="mt-5 flex justify-center"><JoinSquadButton code={code} /></div>
        </Card>
      </div>
    );
  }
  const todayNo = Math.floor(Date.now() / 86_400_000);
  return (
    <div>
      <PageTitle title={v.name} sub={`Code ${code} · ${v.members} member${v.members === 1 ? "" : "s"}`} action={<ShareButton path={`/squads/${code}`} text={`Join my ScholarSAT study squad, code ${code}.`} title={v.name} label="Invite friends" />} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-muted">Squad streak</p><p className="flex items-center gap-2 text-[32px] leading-tight font-medium tabular-nums"><IFireSolid className="h-7 w-7 text-gold-600" />{v.streak.current}</p><p className="text-xs text-muted">days in a row · best {v.streak.longest}</p></Card>
        <Card><p className="text-sm text-muted">Studied today</p><p className="text-[32px] leading-tight font-medium tabular-nums">{v.studiedToday}/{v.members}</p><p className="text-xs text-muted">A day counts when half the squad studies</p></Card>
        <Card><p className="text-sm text-muted">Your streak</p><p className="text-[32px] leading-tight font-medium tabular-nums">{v.people.find((p) => p.me)?.streak ?? 0}</p><p className="text-xs text-muted">days in a row</p></Card>
      </div>
      <HeaderCard title="This week" tone="gold" className="mt-6" bodyClassName="p-5">
        <ul className="grid gap-3">
          {v.people.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="min-w-0 font-medium">{m.name}{m.me && <span className="ml-2"><Badge>You</Badge></span>}</span>
              <span className="flex items-center gap-3">
                <span className="flex gap-1" aria-label="Last 7 days">
                  {m.week.map((on, i) => (
                    <span key={i} title={on ? "Studied" : "Did not study"} className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${on ? "bg-ok-fill text-white" : "bg-surface-2 text-muted"}`}>{DAYS[weekday(todayNo - 6 + i)]}</span>
                  ))}
                </span>
                <span className="w-16 text-right tabular-nums text-muted">{m.streak} day{m.streak === 1 ? "" : "s"}</span>
              </span>
            </li>
          ))}
        </ul>
      </HeaderCard>
      <div className="mt-6"><LeaveSquadButton code={code} /></div>
    </div>
  );
}
