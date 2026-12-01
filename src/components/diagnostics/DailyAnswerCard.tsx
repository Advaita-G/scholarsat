"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DailyPollData } from "@/lib/daily";
import type { DailyReveal } from "@/lib/daily-answer";
import { SECTION_LABEL, type Section } from "@/lib/types";
import { Choices, Passage } from "../QuestionBody";
import { Rich } from "../Rich";
import { Badge, Button, HeaderCard } from "../ui";
import { ICheckCircle } from "../icons";
import { useDailyCountdown } from "../use-daily-countdown";

const SECTIONS: Section[] = ["math", "rw"];

type Props = {
  polls: Record<Section, DailyPollData>;
  reveals: Record<Section, DailyReveal | null>;
};

export function DailyAnswerCard({ polls, reveals }: Props) {
  const router = useRouter();
  const [section, setSection] = useState<Section>("math");
  const [answers, setAnswers] = useState<Record<Section, { poll: DailyPollData; reveal: DailyReveal | null }>>({
    math: { poll: polls.math, reveal: reveals.math },
    rw: { poll: polls.rw, reveal: reveals.rw },
  });
  const [picks, setPicks] = useState<Record<Section, string>>({ math: "", rw: "" });
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState("");

  const { poll, reveal } = answers[section];
  const { countdown, expired } = useDailyCountdown(poll.resetsAt);
  const rolledOver = expired || stale;
  const { question } = poll;
  const pick = poll.mine ?? picks[section];

  async function submit() {
    if (!pick || poll.mine || busy || rolledOver) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/daily/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ section, choice: pick, day: poll.day }),
      });
      if (response.status === 409) {
        setStale(true);
        router.refresh();
        return;
      }
      if (response.status === 401) {
        setError("Your session ended. Sign in again to submit your answer.");
        return;
      }
      if (!response.ok) throw new Error();
      const answer = (await response.json()) as (typeof answers)[Section];
      setAnswers((previous) => ({ ...previous, [section]: answer }));
    } catch {
      setError("Could not save your answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <HeaderCard
      tone="gold"
      title="Daily questions"
      right={countdown && !rolledOver && <span>New in {countdown}</span>}
      bodyClassName="p-4 sm:p-5"
    >
      <div role="group" aria-label="Daily question subject" className="flex flex-wrap gap-x-4 border-b border-line">
        {SECTIONS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={section === s}
            aria-controls="daily-exercise"
            disabled={busy}
            onClick={() => { setSection(s); setError(""); }}
            className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-1 text-sm font-medium ${section === s ? "border-red text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
          >
            {SECTION_LABEL[s]}
            {answers[s].poll.mine !== null && <>
              <ICheckCircle aria-hidden="true" className="h-4 w-4 text-ok-500" />
              <span className="sr-only"> answered</span>
            </>}
          </button>
        ))}
      </div>

      <section key={question.id} id="daily-exercise" aria-label={SECTION_LABEL[section] + " daily question"} className="mt-5 grid gap-4">
        <Passage q={question} />
        <div className="text-[16px] font-medium text-ink"><Rich text={question.stem} /></div>
        <Choices
          q={question}
          selected={pick}
          onSelect={(choice) => setPicks((previous) => ({ ...previous, [section]: choice }))}
          disabled={poll.mine !== null || busy || rolledOver}
          reveal={poll.mine !== null ? { answer: reveal?.answer ?? null, dist: poll.counts } : null}
        />

        {rolledOver ? (
          <div><Button onClick={() => router.refresh()}>Load today’s questions</Button></div>
        ) : poll.mine === null && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button onClick={submit} disabled={!pick || busy}>{busy ? "Saving…" : "Submit answer"}</Button>
            <span className="text-sm text-ink-2">You can submit once per subject each day.</span>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        {reveal && (
          <div className="border-t border-line pt-4" role="status">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={reveal.correct ? "ok" : "bad"}>{reveal.correct ? "Correct" : "Not quite"}</Badge>
              <span className="text-sm font-medium text-ink">The answer is {reveal.answer}.</span>
              <span className="text-sm tabular-nums text-ink-2">{poll.total.toLocaleString()} {poll.total === 1 ? "person" : "people"} answered</span>
            </div>
            <div className="mt-3 text-[16px] leading-relaxed text-ink"><Rich text={reveal.explanation} /></div>
          </div>
        )}
      </section>
    </HeaderCard>
  );
}
