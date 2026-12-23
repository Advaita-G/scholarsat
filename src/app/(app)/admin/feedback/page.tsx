import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { BY_ID } from "@/lib/bank";
import { db } from "@/lib/db";
import { FEEDBACK_KINDS, isAdminEmail, openFeedback, resolveFeedback } from "@/lib/feedback";
import { Button, Card, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Question reports", robots: { index: false, follow: false } };

async function resolve(form: FormData) {
  "use server";
  const u = await requireUser();
  if (!isAdminEmail(u.email)) return;
  resolveFeedback(db, String(form.get("id") ?? ""));
  revalidatePath("/admin/feedback");
}

/** Visible only to the emails listed in the ADMIN_EMAILS setting. Everyone else gets a 404. */
export default async function AdminFeedback() {
  const user = await requireUser();
  if (!isAdminEmail(user.email)) notFound();
  const groups = openFeedback(db);
  const label = (k: string) => FEEDBACK_KINDS.find((x) => x.id === k)?.label ?? k;
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Question reports" sub={`${groups.length} question${groups.length === 1 ? "" : "s"} with open reports, most reported first`} />
      {groups.length === 0 && <Card><p className="text-sm text-muted">No open reports.</p></Card>}
      <div className="grid gap-4">
        {groups.map((g) => {
          const q = BY_ID.get(g.questionId);
          return (
            <Card key={g.questionId}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{g.questionId} <span className="text-muted">· {g.reports} report{g.reports === 1 ? "" : "s"}</span></p>
                  {q && <p className="mt-1 text-sm text-muted">{q.skill} · answer key: <span className="font-medium text-ink">{q.answer}</span></p>}
                  {q && <p className="mt-2 line-clamp-3 text-sm">{q.stem}</p>}
                </div>
                <form action={resolve}><input type="hidden" name="id" value={g.questionId} /><Button type="submit" variant="secondary" size="sm">Mark fixed</Button></form>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 text-xs text-muted">{Object.entries(g.kinds).map(([k, n]) => <li key={k} className="rounded-full bg-surface-2 px-2.5 py-1">{label(k)}: {n}</li>)}</ul>
              {g.notes.length > 0 && <ul className="mt-3 grid gap-1.5 text-sm">{g.notes.map((n, i) => <li key={i} className="rounded-lg border border-line px-3 py-2">{n}</li>)}</ul>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
