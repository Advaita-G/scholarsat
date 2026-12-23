import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { mySquads } from "@/lib/squads";
import { SquadForms } from "@/components/SquadForms";
import { Card, LinkButton, PageTitle } from "@/components/ui";
import { IChevR } from "@/components/icons";

export const metadata: Metadata = { title: "Study together" };

export default async function Together() {
  const user = await requireUser();
  const squads = mySquads(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Study together" sub="Squads for friends who keep each other going. Classroom for teachers and tutors." />
      <Card>
        <h2 className="text-[17px] font-medium">Squads</h2>
        <p className="mt-1 text-sm text-muted">Up to 12 people. Everyone sees first names, streaks and who has studied today. Nothing else is shared.</p>
        {squads.length > 0 && (
          <ul className="mt-4 grid gap-2">
            {squads.map((s) => (
              <li key={s.code}>
                <Link href={`/squads/${s.code}`} className="group flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 text-sm transition-colors hover:border-red-200 hover:bg-red-50/50">
                  <span className="font-medium">{s.name}</span>
                  <span className="flex items-center gap-2 text-muted">{s.members} member{s.members === 1 ? "" : "s"}<IChevR className="h-4 w-4" /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 border-t border-line pt-5"><SquadForms /></div>
      </Card>
      <Card className="mt-6">
        <h2 className="text-[17px] font-medium">Teaching a class?</h2>
        <p className="mt-1 text-sm text-muted">Make a question set, send students one link, and watch results come in. Students type a name and start. No accounts.</p>
        <div className="mt-4"><LinkButton href="/class/new" variant="secondary">Open classroom</LinkButton></div>
      </Card>
    </div>
  );
}
