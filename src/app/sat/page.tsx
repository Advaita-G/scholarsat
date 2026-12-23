import Link from "next/link";
import type { Metadata } from "next";
import { counts } from "@/lib/bank";
import { allSkills } from "@/lib/skills";
import { SECTION_LABEL, TAXONOMY } from "@/lib/types";
import { PublicShell } from "@/components/PublicShell";

export const metadata: Metadata = {
  title: "Free SAT practice by skill",
  description: "Free SAT practice questions for every Reading and Writing and Math skill, with step-by-step explanations. No account needed.",
  alternates: { canonical: "/sat" },
};

export default function SatHub() {
  const c = counts();
  const skills = allSkills();
  return (
    <PublicShell>
      <h1 className="font-display text-4xl font-semibold">Free SAT practice by skill</h1>
      <p className="mt-3 max-w-2xl text-muted">{c.total.toLocaleString("en-US")} free questions across every Digital SAT skill. Pick one, try a few examples, then practice with instant explanations. No account needed.</p>
      {(["rw", "math"] as const).map((section) => (
        <section key={section} className="mt-10">
          <h2 className="font-display text-2xl font-semibold">{SECTION_LABEL[section]}</h2>
          {TAXONOMY[section].map((d) => (
            <div key={d.domain} className="mt-5">
              <h3 className="eyebrow text-gold-600">{d.domain}</h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {d.skills.map((name) => {
                  const e = skills.find((s) => s.skill === name && s.section === section)!;
                  return (
                    <li key={e.slug}>
                      <Link href={`/sat/${e.slug}`} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3 text-sm transition-colors hover:border-red-200 hover:bg-red-50/50">
                        <span className="font-medium">{name}</span>
                        <span className="shrink-0 tabular-nums text-muted">{(c.bySkill[name] ?? 0).toLocaleString("en-US")}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </PublicShell>
  );
}
