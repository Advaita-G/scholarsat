import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { classResults, getClass, teacherKeyOk } from "@/lib/classroom";
import { isClassCode } from "@/lib/classroom-core";
import { challengePath } from "@/lib/share";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ShareButton } from "@/components/ShareButton";
import { Badge, Card, LinkButton, PageTitle } from "@/components/ui";

// The teacher key is in the address, so keep it out of referrers and search results.
export const metadata: Metadata = { title: "Class results", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Results({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ key?: string }> }) {
  const code = (await params).code.toUpperCase();
  const key = (await searchParams).key ?? "";
  const cls = isClassCode(code) ? getClass(code) : null;
  if (!cls || !teacherKeyOk(code, key)) notFound();
  const r = classResults(code, cls.ids);
  const total = cls.ids.length;
  const hardPath = challengePath(r.hardest.map((h) => h.id), "Hardest class questions");

  return (
    <div>
      <AutoRefresh />
      <PageTitle
        title={cls.title}
        sub={`Class ${code} · ${total} questions · updates every few seconds`}
        action={<div className="flex gap-2"><ShareButton path={`/class/${code}`} title={cls.title} label="Copy student link" /><LinkButton variant="secondary" size="sm" href={`/api/class/${code}/csv?key=${key}`}>Download CSV</LinkButton></div>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-muted">Students joined</p><p className="text-[32px] leading-tight font-medium tabular-nums">{r.started}</p></Card>
        <Card><p className="text-sm text-muted">Finished</p><p className="text-[32px] leading-tight font-medium tabular-nums">{r.finished}</p></Card>
        <Card><p className="text-sm text-muted">Class average</p><p className="text-[32px] leading-tight font-medium tabular-nums">{r.average === null ? "None yet" : `${r.average}%`}</p></Card>
      </div>

      <Card className="mt-6">
        <h2 className="text-[17px] font-medium">Students</h2>
        {r.students.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nobody has answered yet. Send the student link: /class/{code}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-muted"><tr><th className="py-2 pr-4 font-medium">Name</th><th className="py-2 pr-4 font-medium">Progress</th><th className="py-2 pr-4 font-medium">Score</th><th className="py-2 font-medium">Avg time</th></tr></thead>
              <tbody>
                {r.students.map((s) => (
                  <tr key={s.id} className="border-t border-line">
                    <td className="py-2.5 pr-4 font-medium">{s.nickname}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{s.answered}/{total} {s.done && <Badge tone="ok">Done</Badge>}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{s.correct}/{total} ({total ? Math.round((s.correct / total) * 100) : 0}%)</td>
                    <td className="py-2.5 tabular-nums text-muted">{s.avgSec === null ? "—" : `${s.avgSec}s`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-medium">By question</h2>
          {hardPath && <LinkButton href={hardPath} variant="secondary" size="sm">Review the hardest ones</LinkButton>}
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {r.questions.map((q, i) => (
            <li key={q.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5 text-sm">
              <span className="font-medium">Question {i + 1}</span>
              <span className="tabular-nums text-muted">{q.n ? `${Math.round((q.right / q.n) * 100)}% right (${q.n})` : "No answers yet"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">Students are identified only by the name they typed. Nothing else is collected.</p>
      </Card>
    </div>
  );
}
