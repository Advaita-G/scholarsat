import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { BY_ID } from "@/lib/bank";
import { db } from "@/lib/db";
import { MISS_REASONS } from "@/lib/miss-reasons";
import { reasonsByQuestion } from "@/lib/miss-store";
import { statusSets } from "@/lib/stats";
import { SECTION_LABEL, DIFFICULTY_LABEL, type Section } from "@/lib/types";
import { PageTitle } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { Rich } from "@/components/Rich";
import "@/components/notebook.css";

export const metadata: Metadata = { title: "Mistake notebook" };

const LIMIT = 60;

/** Every question the student currently has wrong, with their answer, the right answer and the explanation. Made to print. */
export default async function Notebook({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const section: Section | null = sp.section === "rw" || sp.section === "math" ? sp.section : null;
  const st = statusSets(user.id);
  const mine = db
    .prepare("SELECT a.question_id AS id, a.response AS response FROM attempts a JOIN (SELECT MAX(id) mid FROM attempts WHERE user_id = ? GROUP BY question_id) l ON l.mid = a.id WHERE a.user_id = ? AND a.correct = 0")
    .all(user.id, user.id) as { id: string; response: string }[];
  const response = new Map(mine.map((r) => [r.id, r.response]));
  const reasons = reasonsByQuestion(db, user.id);
  const all = [...st.incorrect].map((id) => BY_ID.get(id)).filter((q): q is NonNullable<typeof q> => !!q).filter((q) => !section || q.section === section);
  const shown = all.slice(0, LIMIT);
  const date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const tab = (href: string, text: string, on: boolean) => (
    <Link href={href} className={`rounded-full border px-3 py-1 text-[13px] ${on ? "border-red bg-red-50 text-red" : "border-line text-muted hover:text-ink"}`} aria-current={on ? "true" : undefined}>{text}</Link>
  );

  return (
    <div className="notebook">
      <div className="print:hidden">
        <PageTitle title="Mistake notebook" sub="Your wrong answers with the explanations, in one place. Print it or save it as a PDF to study offline." action={<PrintButton />} />
        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Section">
          {tab("/review/notebook", `All ${st.incorrect.size}`, !section)}
          {tab("/review/notebook?section=rw", SECTION_LABEL.rw, section === "rw")}
          {tab("/review/notebook?section=math", SECTION_LABEL.math, section === "math")}
        </div>
      </div>
      <div className="notebook-head">
        <h1>ScholarSAT mistake notebook</h1>
        <p>{user.name} · {date} · {all.length} question{all.length === 1 ? "" : "s"}{all.length > LIMIT ? ` (first ${LIMIT} shown)` : ""}</p>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">Nothing to put in the notebook. Questions you answer wrong show up here.</p>
      ) : (
        <ol className="notebook-list">
          {shown.map((q, i) => {
            const mineAnswer = response.get(q.id);
            const reason = reasons.get(q.id);
            return (
              <li key={q.id} className="notebook-item">
                <div className="notebook-meta">
                  <strong>{i + 1}. {q.skill}</strong>
                  <span>{SECTION_LABEL[q.section]} · {q.domain} · {DIFFICULTY_LABEL[q.difficulty]}</span>
                </div>
                {q.passage && <Rich text={q.passage} className="notebook-passage" />}
                {q.passage2 && <Rich text={q.passage2} className="notebook-passage" />}
                {q.table && (
                  <table className="notebook-table">
                    {q.table.caption && <caption>{q.table.caption}</caption>}
                    <thead><tr>{q.table.headers.map((h, k) => <th key={k}>{h}</th>)}</tr></thead>
                    <tbody>{q.table.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
                  </table>
                )}
                <Rich text={q.stem} className="notebook-stem" />
                {q.choices && (
                  <ul className="notebook-choices">
                    {q.choices.map((c, k) => {
                      const letter = "ABCD"[k];
                      return (
                        <li key={letter} data-right={letter === q.answer || undefined} data-mine={letter === mineAnswer || undefined}>
                          <span>{letter}.</span> <Rich text={c} as="span" />
                          {letter === q.answer && <b> ✓ correct</b>}
                          {letter === mineAnswer && letter !== q.answer && <b> ✗ your answer</b>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {!q.choices && <p className="notebook-line">Your answer: <b>{mineAnswer ?? "—"}</b> · Correct answer: <b>{q.answer}</b></p>}
                {reason && <p className="notebook-line">Why you missed it: <b>{MISS_REASONS.find((r) => r.id === reason)?.label}</b></p>}
                <div className="notebook-expl"><b>Explanation</b><Rich text={q.explanation} /></div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
