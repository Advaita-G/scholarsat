import Link from "next/link";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MODULES, moduleCorrect, type TestState } from "@/lib/tests";
import { LinkButton, PageTitle } from "@/components/ui";
import { StartTestButton } from "@/components/StartTestButton";

export const metadata: Metadata = { title: "Practice Tests" };

type Row = { id: number; state: string; started_at: number; finished_at: number | null; score_rw: number | null; score_math: number | null };

function ModPill({ n, correct, total }: { n: number; correct: number; total: number }) {
  return (
    <span className="flex flex-1 items-center justify-between rounded-lg bg-red-50 px-2.5 py-1.5 text-[12px] text-red">
      <span className="font-medium">Mod {n}</span>
      <span className="tabular-nums">{total ? `${correct}/${total}` : "–"}</span>
    </span>
  );
}

function SectionRow({ name, score, mods }: { name: string; score: string | number; mods: [{ correct: number; total: number }, { correct: number; total: number }] }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{name}</span>
        <span className="font-medium tabular-nums">{score}</span>
      </div>
      <div className="mt-1.5 flex gap-2">
        <ModPill n={1} correct={mods[0].correct} total={mods[0].total} />
        <ModPill n={2} correct={mods[1].correct} total={mods[1].total} />
      </div>
    </div>
  );
}

export default async function Tests() {
  const user = await getUser();
  const rows = user
    ? (db.prepare("SELECT id, state, started_at, finished_at, score_rw, score_math FROM tests WHERE user_id = ? ORDER BY id ASC").all(user.id) as Row[])
    : [];
  return (
    <div>
      <PageTitle
        title="Practice Tests"
        sub="Full-length SAT mock exams to track your progress. 2 hours 14 minutes, 98 questions, and module 2 adapts to how you do on module 1."
        action={user ? <StartTestButton label="New test" /> : <LinkButton href="/signup" size="lg">Create a free account</LinkButton>}
      />
      {rows.length === 0 && (
        <section aria-labelledby="inside" className="overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
          <h2 id="inside" className="px-5 pb-4 pt-5 text-[20px] font-medium sm:px-7">What you will do</h2>
          <ol>
            {MODULES.map((m, i) => (
              <li key={i} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-3 border-t border-line px-5 py-4 sm:px-7">
                <span className="text-[20px] font-medium tabular-nums text-red">{i + 1}</span>
                <span className="font-medium">{m.section === "rw" ? "Reading and Writing" : "Math"}{i % 2 === 1 && <span className="block text-sm font-normal text-muted">Easier or harder, based on part {i}</span>}</span>
                <span className="grid gap-x-8 text-right text-sm tabular-nums sm:grid-cols-[7rem_4rem]"><span>{m.n} questions</span><span>{m.minutes} min</span></span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((t, i) => {
          const n = i + 1;
          const mc = moduleCorrect(JSON.parse(t.state) as TestState);
          const done = !!t.finished_at;
          const total = (t.score_rw ?? 0) + (t.score_math ?? 0);
          return (
            <article key={t.id} className="overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
              <div className={`border-t-4 px-5 pb-2 pt-3 ${done ? "border-red-700 bg-accent-fill" : "border-gold-700 bg-gold-fill"}`}>
                <p className="text-[30px] leading-none font-medium tracking-tight text-white">TEST {n}</p>
              </div>
              <p className="eyebrow flex justify-between bg-inverse px-5 py-1 text-white/90">
                <span>SAT mock exam</span>
                <span>{new Date(t.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
              </p>
              <div className="p-5">
                <p className="eyebrow text-center text-muted">Your total score</p>
                <p className={`mt-1 text-center text-[44px] leading-none font-medium tabular-nums ${done ? "text-ink" : "text-faint"}`}>{done ? total : "–"}</p>
                <p className="mt-1 text-center text-xs text-faint">400–1600</p>
                <div className="mt-4 grid gap-3 text-sm">
                  <SectionRow name="Reading and Writing" score={done ? (t.score_rw ?? "–") : "–"} mods={[mc[0], mc[1]]} />
                  <SectionRow name="Math" score={done ? (t.score_math ?? "–") : "–"} mods={[mc[2], mc[3]]} />
                </div>
                <div className="mt-4">
                  {done
                    ? <LinkButton href={`/tests/${t.id}/report`} className="w-full uppercase tracking-[0.06em]">Review test</LinkButton>
                    : <LinkButton href={`/tests/${t.id}`} variant="gold" className="w-full uppercase tracking-[0.06em]">Resume test</LinkButton>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-8 text-xs text-muted">
        Want the official tests too? College Board&apos;s full-length practice tests are free in the{" "}
        <Link className="font-medium text-red hover:underline" href="https://bluebook.collegeboard.org/" target="_blank" rel="noopener noreferrer">Bluebook app</Link>.
      </p>
    </div>
  );
}
