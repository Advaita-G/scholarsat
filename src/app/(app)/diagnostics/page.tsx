import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDiagnostics } from "@/lib/diagnostics";
import { CalculatorButton, DiagnosticsView } from "@/components/diagnostics/DiagnosticsView";
import { IRefresh } from "@/components/icons";

export const metadata: Metadata = { title: "Diagnostics" };
export const dynamic = "force-dynamic";

export default async function DiagnosticsPage() {
  const user = await requireUser();
  if (!user.onboarded_at) redirect("/onboarding");
  const d = getDiagnostics(user.id);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[30px] leading-tight font-medium tracking-[-0.01em]">Diagnostics</h1>
        <div className="flex flex-wrap items-center gap-3">
          <CalculatorButton />
          <Link href="/onboarding" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-ink-2 hover:text-ink">
            <IRefresh className="h-4 w-4" aria-hidden="true" /> Redo onboarding
          </Link>
        </div>
      </div>
      <DiagnosticsView {...d} goal={user.target_score} />
    </div>
  );
}
