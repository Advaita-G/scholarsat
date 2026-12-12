import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getUser } from "@/lib/auth";
import { counts, dailyQuestion, QUESTIONS } from "@/lib/bank";
import { rich } from "@/lib/render";
import { MODULES } from "@/lib/tests";
import { DIFFICULTY_LABEL, SECTION_LABEL, TAXONOMY, type Difficulty, type Section } from "@/lib/types";
import { VOCAB } from "@/data/vocab";
import "@/components/landing-page.css";
import { Logo } from "@/components/Logo";
import { Owl } from "@/components/Owl";
import { LandingNav } from "@/components/LandingNav";
import { LandingShowcase } from "@/components/LandingShowcase";
import { LandingTry, type TryItem } from "@/components/LandingTry";
import { SiteAssistant } from "@/components/SiteAssistant";
import { CountUp, Reveal } from "@/components/Reveal";
import { btn, LinkButton, Ring } from "@/components/ui";
import { IArrowR, ICheckCircle, IFireSolid, ISparkle, IXCircle } from "@/components/icons";

export const dynamic = "force-dynamic";

const REPO = process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/Codestarters-Foundation/scholarsat";
const CODESTARTERS = "https://codestarters.org";
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const idx = (i: number) => ({ "--i": i }) as CSSProperties;

const FAQ = [
  ["Is ScholarSAT really free?", "Yes. Every question, every practice test and every feature is free, with no trial and no premium tier. The project is open source, so anyone can read the code and run their own copy."],
  ["Are these official College Board questions?", "No. ScholarSAT's questions are written for this project and follow the published structure of the digital SAT: the same domains, skills and question formats. For official material, use College Board's free Bluebook tests."],
  ["How are the math answers checked?", "Math answers are computed by the program, not typed by hand. Type-in answers accept any equivalent form, so 0.5, .5 and 1/2 are all marked correct."],
  ["How does the AI tutor work, and what does it cost?", "The tutor gives hints and explanations for the question you are on. It uses your own connection, either a ChatGPT plan or a provider API key, so ScholarSAT never charges you. Standard worked explanations are always free and need no AI."],
  ["How accurate is the predicted score?", "It is an estimate from your accuracy across ScholarSAT questions and mock tests, weighted by difficulty. Use it to track direction, and use official Bluebook tests for the most realistic benchmark."],
  ["Do I need an account?", "No. You can practice right away. A free account adds progress tracking, mistake review, a daily plan and full-length practice tests."],
  ["Who runs ScholarSAT?", "CodeStarters, a student-led nonprofit that makes computer science and AI accessible to every young student. It is open source and contributions are welcome on GitHub."],
] as const;

const SAMPLE_IDS = ["m30ee0293", "r9980c71a", "m7cf3173b"];
const STEPS = [
  ["Take a baseline test", "Start with a full-length adaptive mock test to see where you stand in every domain."],
  ["Practice your weak spots", "Your dashboard points you to the skills that will raise your score fastest. Drill them in focused sets."],
  ["Review and repeat", "Revisit every mistake with a full explanation, then retest to see your score climb."],
] as const;

function sampleItems(): TryItem[] {
  const picked = SAMPLE_IDS.map((id) => QUESTIONS.find((q) => q.id === id)).filter((q) => q !== undefined);
  const pool = picked.length ? picked : QUESTIONS.filter((q) => q.type === "mcq" && !q.table && !q.passage2 && q.difficulty === "M").slice(0, 3);
  return pool
    .filter((q) => q.type === "mcq" && q.choices && !q.table)
    .map((q) => ({
      id: q.id,
      topic: `${q.section === "math" ? "Math" : "Reading and Writing"}, ${q.domain}`,
      difficulty: DIFFICULTY_LABEL[q.difficulty],
      passageHtml: q.passage ? rich(q.passage) : undefined,
      stemHtml: rich(q.stem),
      choicesHtml: q.choices!.map((c) => rich(c)),
      answer: q.answer,
      explanationHtml: rich(q.explanation),
    }));
}

const WRAP = "mx-auto max-w-[1200px] px-5 sm:px-10";
const H2 = "text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-ink sm:text-[42px]";

function Hl({ children }: { children: ReactNode }) {
  return <span className="text-red">{children}</span>;
}
function Tag({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-4 inline-block rounded-md bg-red-50 px-2.5 py-1 text-red">{children}</p>;
}
function SectionHead({ tag, title, children, actions }: { tag: string; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <Tag>{tag}</Tag>
        <h2 className={`${H2} max-w-[22ch]`}>{title}</h2>
        {children && <p className="mt-4 max-w-[58ch] text-[17px] leading-[1.6] text-ink-2">{children}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
    </Reveal>
  );
}

/** Feature card: a small product visual on a tinted stage, then a title and one line. */
function Tile({ title, children, visual, i = 0 }: { title: string; children: ReactNode; visual: ReactNode; i?: number }) {
  return (
    <div style={idx(i)} className="lp-stagger lp-lift flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex min-h-[240px] flex-1 items-center justify-center p-6 sm:p-8">{visual}</div>
      <div className="border-t border-line bg-bg p-5 sm:p-6">
        <h3 className="text-[18px] font-medium text-ink">{title}</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{children}</p>
      </div>
    </div>
  );
}

export default async function Landing() {
  const user = await getUser();
  const c = counts();
  const items = sampleItems();
  const skillCount = TAXONOMY.math.flatMap((d) => d.skills).length + TAXONOMY.rw.flatMap((d) => d.skills).length;
  const testQuestions = MODULES.reduce((n, m) => n + m.n, 0);
  const testMinutes = MODULES.reduce((n, m) => n + m.minutes, 0);
  const testLength = `${Math.floor(testMinutes / 60)} h ${testMinutes % 60} min`;
  const byDiff = { E: 0, M: 0, H: 0 } as Record<Difficulty, number>;
  for (const q of QUESTIONS) byDiff[q.difficulty]++;
  const maxDiff = Math.max(byDiff.E, byDiff.M, byDiff.H, 1);
  const daily = { math: dailyQuestion("math"), rw: dailyQuestion("rw") };
  const word = VOCAB[1] ?? VOCAB[0];
  const missed = ["Systems of two linear equations in two variables", "Percentages", "Transitions"].filter((s) => c.bySkill[s]);
  const primaryHref = user ? "/dashboard" : "/signup";
  const primaryLabel = user ? "Open dashboard" : "Create free account";

  return (
    <div className="bg-bg text-[15px] text-ink">
      <a className="lp-skip" href="#main">Skip to content</a>
      <LandingNav signedIn={Boolean(user)} repo={REPO} />
      <main id="main">
        {/* Hero */}
        <section className={`${WRAP} pt-12 sm:pt-16`}>
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div>
              <p className="lp-in eyebrow inline-block rounded-md bg-red-50 px-2.5 py-1 text-red">Free digital SAT practice</p>
              <h1 className="lp-in mt-5 text-[46px] leading-[1.02] font-medium tracking-[-0.035em] sm:text-[72px]" style={delay(80)}>
                <span className="text-red">Free</span> SAT prep that helps you improve.
              </h1>
            </div>
            <div className="lp-in lg:pb-2" style={delay(180)}>
              <p className="max-w-[46ch] text-[18px] leading-[1.55] text-ink-2">
                {c.total.toLocaleString()} questions with worked explanations, full-length adaptive mock tests, mistake review and an AI tutor. No trial, no paywall, no card.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <LinkButton href={primaryHref} size="lg">{primaryLabel} <IArrowR className="h-4 w-4" /></LinkButton>
                <LinkButton href="/practice" variant="secondary" size="lg">Practice without an account</LinkButton>
              </div>
            </div>
          </div>
          <div className="lp-in mt-12 sm:mt-14" style={delay(300)}>
            <LandingShowcase />
          </div>
        </section>

        {/* Numbers, counted from the bank */}
        <section className="mt-20 bg-inverse text-white sm:mt-28">
          <div className={`${WRAP} py-14 sm:py-20`}>
            <Reveal>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
                {([
                  [c.total, "practice questions, each with a worked explanation"],
                  [skillCount, "skills covered, the same ones the digital SAT tests"],
                  [testQuestions, `questions in every mock test, timed at ${testLength}`],
                  ["$0", "for all of it, with no trial and no paid plan"],
                ] as [number | string, string][]).map(([n, l], i) => (
                  <div key={l} style={idx(i)} className="lp-stagger flex flex-col-reverse gap-3">
                    <dt className="max-w-[26ch] text-[15px] leading-snug text-white/75">{l}</dt>
                    <dd className={`text-[48px] leading-none font-medium tracking-[-0.03em] tabular-nums sm:text-[64px] ${i === 3 ? "text-gold" : "text-white"}`}>
                      {typeof n === "number" ? <CountUp to={n} /> : n}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </section>

        {/* Question bank */}
        <section id="bank" className="scroll-mt-20">
          <div className={`${WRAP} py-20 sm:py-28`}>
            <SectionHead tag="Question bank" title={<>One bank for <Hl>every skill</Hl> on the test</>}
              actions={<LinkButton href="/practice" variant="secondary">Open the question bank <IArrowR className="h-4 w-4" /></LinkButton>}>
              Sorted the way the digital SAT is sorted: two sections, eight domains, {skillCount} skills. Pick one skill and drill it, or mix a whole domain.
            </SectionHead>
            <Reveal className="mt-10 grid gap-4 lg:grid-cols-3">
              {(["math", "rw"] as Section[]).map((sec, si) => {
                const max = Math.max(...TAXONOMY[sec].map((d) => c.byDomain[d.domain] ?? 0), 1);
                return (
                  <div key={sec} style={idx(si)} className="lp-stagger overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                    <div className={`flex items-baseline justify-between gap-4 border-t-4 px-5 py-3 text-white ${sec === "math" ? "border-red-700 bg-accent-fill" : "border-gold-700 bg-gold-fill"}`}>
                      <h3 className="text-[17px] font-medium">{SECTION_LABEL[sec]}</h3>
                      <p className="shrink-0 text-[13px] text-white/90 tabular-nums">{c.bySection[sec].toLocaleString()} questions</p>
                    </div>
                    <ul className="grid gap-2.5 p-4">
                      {TAXONOMY[sec].map((d) => {
                        const n = c.byDomain[d.domain] ?? 0;
                        return (
                          <li key={d.domain} className="rounded-xl border border-line bg-bg p-3.5">
                            <div className="flex items-baseline justify-between gap-4">
                              <span className="font-medium text-ink">{d.domain}</span>
                              <span className="text-muted tabular-nums">{n.toLocaleString()}</span>
                            </div>
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                              <div className={`lp-bar h-full rounded-full ${sec === "math" ? "bg-red" : "bg-gold"}`} style={{ width: `${Math.max(3, (n / max) * 100)}%` }} />
                            </div>
                            <p className="mt-2 text-[13px] text-muted">{d.skills.length} {d.skills.length === 1 ? "skill" : "skills"}</p>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              <div style={idx(2)} className="lp-stagger grid gap-4">
                <div className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
                  <h3 className="text-[17px] font-medium text-ink">Three difficulty levels</h3>
                  <div className="mt-5 flex h-24 items-end gap-3">
                    {(["E", "M", "H"] as Difficulty[]).map((d) => (
                      <div key={d} className="flex h-full flex-1 flex-col justify-end">
                        <div className={`lp-bar rounded-lg ${d === "E" ? "bg-gold-100" : d === "M" ? "bg-gold" : "bg-red"}`} style={{ height: `${(byDiff[d] / maxDiff) * 100}%` }} />
                      </div>
                    ))}
                  </div>
                  <dl className="mt-3 flex gap-3">
                    {(["E", "M", "H"] as Difficulty[]).map((d) => (
                      <div key={d} className="flex-1">
                        <dt className="text-[13px] text-muted">{DIFFICULTY_LABEL[d]}</dt>
                        <dd className="font-medium text-ink tabular-nums">{byDiff[d].toLocaleString()}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
                  <h3 className="text-[17px] font-medium text-ink">Any equivalent answer counts</h3>
                  <ul className="mt-4 grid gap-2">
                    {["0.5", ".5", "1/2"].map((v) => (
                      <li key={v} className="flex items-center justify-between rounded-xl border border-line bg-bg px-4 py-2">
                        <span className="font-mono text-[16px] text-ink">{v}</span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ok"><ICheckCircle className="h-4 w-4" /> Correct</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Try a question */}
        {items.length > 0 && (
          <section id="try" className="scroll-mt-20 border-y border-line bg-surface">
            <div className={`${WRAP} grid items-start gap-x-14 gap-y-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]`}>
              <Reveal>
                <Tag>Live question</Tag>
                <h2 className={`${H2} max-w-[14ch]`}>Answer one <Hl>right now</Hl></h2>
                <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">These come straight from the bank. Pick an answer and you get what every question gives you:</p>
                <ul className="mt-6 grid max-w-[46ch] gap-3 text-[16px] text-ink">
                  {["Marked the moment you answer", "A step-by-step explanation, right or wrong", "No account, no email"].map((t) => (
                    <li key={t} className="flex items-start gap-3"><ICheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-red" /> {t}</li>
                  ))}
                </ul>
              </Reveal>
              <Reveal delay={120}><LandingTry items={items} /></Reveal>
            </div>
          </section>
        )}

        {/* AI tutor */}
        <section id="tutor" className="scroll-mt-20">
          <div className={`${WRAP} grid items-center gap-x-14 gap-y-10 py-20 sm:py-28 lg:grid-cols-2`}>
            <Reveal>
              <Tag>AI tutor</Tag>
              <h2 className={`${H2} max-w-[16ch]`}>A hint when you are stuck, <Hl>an explanation</Hl> when you are not</h2>
              <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.6] text-ink-2">
                The tutor reads the exact question on your screen. It nudges you toward the idea first, then walks through the answer after you commit. It runs on your own connection, so it costs nothing to use ScholarSAT.
              </p>
              <div className="mt-6"><LinkButton href="/tutor" variant="secondary">Try the tutor <IArrowR className="h-4 w-4" /></LinkButton></div>
            </Reveal>
            <Reveal delay={120}>
              <div className="overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
                <div className="flex items-center gap-2 border-t-4 border-red-700 bg-accent-fill px-5 py-3 text-white"><ISparkle className="h-4 w-4" /><p className="text-[15px] font-medium">AI tutor</p></div>
                <div className="grid gap-3 p-5 text-[15px] leading-relaxed">
                  <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-surface-2 px-4 py-2.5 text-ink">I don&apos;t get why the answer isn&apos;t A.</p>
                  <p className="max-w-[92%] rounded-2xl rounded-bl-md bg-red-50 px-4 py-3 text-ink">Look at the second sentence. It names one culture and gives a specific example. Which transition tells the reader that an example is coming?</p>
                  <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-surface-2 px-4 py-2.5 text-ink">So it narrows down to Babylon?</p>
                  <p className="max-w-[92%] rounded-2xl rounded-bl-md bg-red-50 px-4 py-3 text-ink">Yes. The passage moves from several cultures to one, so the transition has to mark that shift.</p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Mock tests */}
        <section id="tests" className="scroll-mt-20 border-t border-line">
          <div className={`${WRAP} py-20 sm:py-28`}>
            <SectionHead tag="Mock tests" title={<>Sit the full test before <Hl>test day</Hl></>}
              actions={<LinkButton href="/tests" variant="secondary">See the practice tests <IArrowR className="h-4 w-4" /></LinkButton>}>
              {testQuestions} questions in {testLength}, timed, with two modules per section. Module 2 adapts to how you did on module 1, just like test day.
            </SectionHead>
            <Reveal className="mt-10 rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <ol className="grid gap-2 md:flex">
                {MODULES.map((m, i) => (
                  <li key={i} style={{ flexGrow: m.minutes, ...idx(i) }} className={`lp-stagger rounded-xl border p-5 md:basis-0 ${m.section === "rw" ? "border-gold-100 bg-gold-50" : "border-red-100 bg-red-50"}`}>
                    <div className={`h-1.5 w-10 rounded-full ${m.section === "rw" ? "bg-gold" : "bg-red"}`} />
                    <p className="mt-4 text-[13px] text-muted">{SECTION_LABEL[m.section]}</p>
                    <p className="text-[19px] font-medium text-ink">Module {(i % 2) + 1}</p>
                    <p className="mt-8 font-mono text-[36px] leading-none text-ink tabular-nums">{m.minutes}:00</p>
                    <p className="mt-2 text-[14px] text-muted tabular-nums">{m.n} questions{i % 2 ? ", adaptive" : ""}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
            <h3 className="sr-only">How it works</h3>
            <Reveal className="mt-4">
              <ol className="grid overflow-hidden rounded-2xl border border-line md:grid-cols-3">
                {STEPS.map(([t, d], i) => (
                  <li key={t} style={idx(i)} className={`lp-stagger p-6 ${i ? "border-t border-line md:border-l md:border-t-0" : ""}`}>
                    <p className="grid h-8 w-8 place-items-center rounded-lg bg-red-50 font-mono text-[14px] text-red">{i + 1}</p>
                    <p className="mt-4 text-[18px] font-medium text-ink">{t}</p>
                    <p className="mt-1.5 leading-relaxed text-muted">{d}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        {/* Tools a free account adds */}
        <section id="tools" className="scroll-mt-20 border-t border-line">
          <div className={`${WRAP} py-20 sm:py-28`}>
            <SectionHead tag="Free account" title={<>Sign up and it <Hl>keeps track</Hl> for you</>}
              actions={!user && <LinkButton href="/signup">Create free account <IArrowR className="h-4 w-4" /></LinkButton>}>
              You can practice right away. A free account saves your progress and adds four tools.
            </SectionHead>
            <Reveal className="mt-10 grid gap-4 md:grid-cols-2">
              <Tile title="Mistake review" i={0} visual={
                <ul className="grid w-full max-w-md gap-2">
                  {missed.map((s) => (
                    <li key={s} className="flex items-center gap-3 rounded-xl border border-line bg-bg px-4 py-3.5">
                      <IXCircle className="h-5 w-5 shrink-0 text-bad" />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{s}</span>
                      <span className="shrink-0 rounded-lg bg-red-50 px-2.5 py-1 text-[13px] font-medium text-red">Retry</span>
                    </li>
                  ))}
                </ul>
              }>Every question you miss is saved automatically, then brought back on a spaced schedule until it sticks.</Tile>
              <Tile title="Predicted score" i={1} visual={
                <div className="flex w-full max-w-sm items-center gap-6 rounded-2xl border border-line bg-bg p-5">
                  <Ring value={0.725} size={104} stroke={10} label="1270" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-muted">Example estimate</p>
                    {([["Math, 650", 0.81, "bg-red"], ["Reading and Writing, 620", 0.775, "bg-gold"]] as const).map(([l, v, cls]) => (
                      <div key={l} className="mt-3">
                        <p className="truncate text-[13px] text-ink">{l}</p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className={`lp-bar h-full rounded-full ${cls}`} style={{ width: `${v * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              }>An estimated score that updates as you practice, with a breakdown by section and domain.</Tile>
              <Tile title="Daily questions and streaks" i={2} visual={
                <div className="grid w-full max-w-md gap-2">
                  {(["math", "rw"] as Section[]).map((sec) => (
                    <div key={sec} className={`flex items-center justify-between gap-4 rounded-xl px-4 py-3.5 ${sec === "math" ? "bg-red-50" : "bg-gold-50"}`}>
                      <div className="min-w-0">
                        <p className={`text-[13px] ${sec === "math" ? "text-red" : "text-gold-700"}`}>Today, {SECTION_LABEL[sec]}</p>
                        <p className="truncate text-[15px] font-medium text-ink">{daily[sec].skill.length > 36 ? daily[sec].domain : daily[sec].skill}</p>
                      </div>
                      <span className="shrink-0 text-[13px] font-medium text-ink">Solve</span>
                    </div>
                  ))}
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-line bg-bg px-4 py-3">
                    <span className="text-gold-600"><IFireSolid className="h-5 w-5" /></span>
                    <span className="mr-auto text-[14px] text-ink">Your streak</span>
                    {[1, 1, 1, 1, 1, 0, 0].map((on, k) => <span key={k} className={`h-2.5 w-2.5 rounded-full ${on ? "bg-gold" : "bg-surface-2"}`} />)}
                  </div>
                </div>
              }>Two fresh questions every day keep your skills sharp and your streak alive.</Tile>
              <Tile title="Vocabulary flashcards" i={3} visual={
                <div className="relative w-full max-w-sm">
                  <div className="absolute inset-x-4 -bottom-2 h-full rounded-2xl border border-line bg-bg" aria-hidden="true" />
                  <div className="relative rounded-2xl border border-line bg-bg p-6 text-center">
                    <p className="text-[34px] font-medium tracking-[-0.02em] text-ink">{word.word}</p>
                    <p className="mt-0.5 text-[13px] italic text-muted">{word.pos}</p>
                    <p className="mt-5 border-t border-line pt-5 text-[16px] text-ink-2">{word.def}</p>
                  </div>
                </div>
              }>High-value words with clear definitions and example sentences. Track what you have mastered.</Tile>
            </Reveal>
          </div>
        </section>

        {/* Made by CodeStarters */}
        <section className="border-t border-line">
          <div className={`${WRAP} py-20 sm:py-24`}>
            <Reveal className="grid items-center gap-8 rounded-3xl border border-line bg-surface p-8 sm:p-12 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-12">
              <div className="grid h-24 w-24 place-items-center rounded-2xl border border-line bg-bg sm:h-28 sm:w-28">
                <Image src="/codestarters-logo.png" alt="CodeStarters logo" width={72} height={72} className="h-16 w-16 sm:h-[72px] sm:w-[72px]" />
              </div>
              <div>
                <h2 className="text-[28px] leading-[1.1] font-medium tracking-[-0.02em] text-ink sm:text-[36px]">Made by <Hl>CodeStarters</Hl></h2>
                <p className="mt-3 max-w-[62ch] text-[17px] leading-[1.6] text-muted">ScholarSAT is built by CodeStarters, a student-led nonprofit that makes computer science and AI accessible to every young student.</p>
              </div>
              <a href={CODESTARTERS} target="_blank" rel="noopener noreferrer" className={`${btn("secondary", "lg")} justify-self-start`}>Visit codestarters.org <IArrowR className="h-4 w-4" /></a>
            </Reveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line">
          <div className={`${WRAP} grid gap-x-16 gap-y-8 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]`}>
            <Reveal><Tag>FAQ</Tag><h2 className={H2}>Questions, <Hl>answered</Hl></h2></Reveal>
            <Reveal delay={100} className="border-b border-line">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group border-t border-line [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[17px] font-medium text-ink">
                    {q}
                    <span aria-hidden="true" className="shrink-0 text-[22px] leading-none font-normal text-muted transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[62ch] pb-5 leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        {/* Closing call to action */}
        <section className={`${WRAP} pb-20 sm:pb-28`}>
          <Reveal className="relative grid overflow-hidden rounded-3xl bg-accent-fill text-white lg:grid-cols-2">
            <div className="pattern-grid pointer-events-none absolute inset-0 text-white/[0.07]" />
            <div className="relative p-8 sm:p-14">
              <div className="grid h-[88px] w-[88px] place-items-center rounded-2xl bg-bg"><Owl size={64} /></div>
              <h2 className="mt-8 max-w-[14ch] text-[34px] leading-[1.05] font-medium tracking-[-0.02em] sm:text-[48px]">Your next point starts with one question.</h2>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={primaryHref} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-bg px-6 py-3 text-[15px] font-medium text-red hover:bg-gold-50">
                  {user ? "Back to practice" : "Create your free account"} <IArrowR className="h-4 w-4" />
                </Link>
                <Link href="/practice" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-6 py-3 text-[15px] font-medium text-white hover:bg-white/10">Practice without an account</Link>
              </div>
            </div>
            <div className="relative hidden min-h-[380px] lg:block" aria-hidden="true">
              <Image src="/landing/dashboard.webp" alt="" width={2200} height={1375} sizes="900px" className="absolute left-0 top-14 w-[900px] max-w-none rounded-tl-xl border border-black/20 shadow-[0_-8px_60px_rgb(0_0_0/0.28)]" />
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="overflow-hidden border-t border-line">
        <div className={`${WRAP} grid gap-10 py-14 text-sm text-muted md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]`}>
          <div>
            <Logo size={30} />
            <a href={CODESTARTERS} target="_blank" rel="noopener noreferrer" className="mt-4 flex w-fit items-center gap-2 text-[13px] font-medium text-ink hover:text-red">
              <Image src="/codestarters-logo.png" alt="" width={22} height={22} className="h-[22px] w-[22px]" /> A CodeStarters tool
            </a>
            <p className="mt-3 max-w-sm text-xs leading-relaxed">SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, ScholarSAT. All ScholarSAT questions are original.</p>
          </div>
          <nav aria-label="Practice" className="grid content-start gap-1">
            <p className="mb-2 font-medium text-ink">Practice</p>
            <Link href="/practice" className="py-1.5 hover:text-ink">Practice</Link>
            <Link href="/tutor" className="py-1.5 hover:text-ink">AI tutor</Link>
            <Link href="/tests" className="py-1.5 hover:text-ink">Practice Tests</Link>
            <Link href="/vocab" className="py-1.5 hover:text-ink">Vocabulary</Link>
            <Link href="/resources" className="py-1.5 hover:text-ink">Resources</Link>
          </nav>
          <nav aria-label="Account" className="grid content-start gap-1">
            <p className="mb-2 font-medium text-ink">Account</p>
            <Link href="/signup" className="py-1.5 hover:text-ink">Create free account</Link>
            <Link href="/login" className="py-1.5 hover:text-ink">Log in</Link>
          </nav>
          <nav aria-label="Project" className="grid content-start gap-1">
            <p className="mb-2 font-medium text-ink">Project</p>
            <a href={REPO} className="py-1.5 hover:text-ink" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href={CODESTARTERS} className="py-1.5 hover:text-ink" target="_blank" rel="noopener noreferrer">CodeStarters</a>
            <Link href="/privacy" className="py-1.5 hover:text-ink">Privacy</Link>
            <Link href="/terms" className="py-1.5 hover:text-ink">Terms</Link>
          </nav>
        </div>
      </footer>
      <SiteAssistant facts={{ questions: c.total, skills: skillCount, testQuestions, testLength }} />
    </div>
  );
}
