import Link from "next/link";
import { starRequired } from "@/lib/star-gate";
import { getUser } from "@/lib/auth";
import { BY_ID, counts } from "@/lib/bank";
import { MODULES } from "@/lib/tests";
import { TAXONOMY } from "@/lib/types";
import { LandingStudio } from "@/components/LandingStudio";
import { ScholarOpening } from "@/components/ScholarOpening";
import { LandingNav } from "@/components/LandingNav";
import { SiteAssistant } from "@/components/SiteAssistant";
import { ScrollMark } from "@/components/ScrollMark";
import "@/components/landing.css";

export const dynamic = "force-dynamic";

export default async function Landing({searchParams}: {searchParams: Promise<{motion?: string}>}) {
  const fullMotion = (await searchParams).motion === "full";
  const user = await getUser();
  const repo = process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/Codestarters-Foundation/scholarsat";
  const bank = counts();
  const question = BY_ID.get("ra970690e");
  if (!question?.passage || !question.choices) throw new Error("Featured transition question is missing");
  const skills = TAXONOMY.math.flatMap((d) => d.skills).length + TAXONOMY.rw.flatMap((d) => d.skills).length;
  const testQuestions = MODULES.reduce((n, m) => n + m.n, 0);
  const minutes = MODULES.reduce((n, m) => n + m.minutes, 0);
  return (
    <div className="lunar-home" data-full-motion={fullMotion || undefined}>
      <Link className="lunar-skip" href="/#passage">Skip to practice</Link>
      <ScrollMark />
      <ScholarOpening />
      <LandingNav signedIn={!!user} repo={repo} />
      <main className="practice-journey">
        <LandingStudio question={{ passage: question.passage, stem: question.stem, choices: question.choices,
          answer: question.answer, explanation: question.explanation }}
          study={{signedIn:!!user,modules:MODULES,counts:bank.bySkill,total:bank.total}} />
      </main>
      <footer className="lunar-footer measure">
        <div><strong>ScholarSAT</strong><span>Free SAT practice by <a href="https://codestarters.org">CodeStarters</a>.</span></div>
        <div className="footer-fine"><details><summary>Access &amp; costs</summary><p id="faq">{starRequired() ? "To practice, create a free account and star ScholarSAT on GitHub." : "Practice and vocabulary are free. A free account adds timed tests and saved progress."} AI costs depend on the provider you choose.</p></details><nav aria-label="Footer"><Link href="/tutor">AI tutor</Link><a href={repo}>GitHub</a><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></div>
      </footer>
      <SiteAssistant facts={{ requireStar: starRequired(), questions: bank.total, skills, testQuestions, testLength: `${Math.floor(minutes / 60)} h ${minutes % 60} min` }} />
    </div>
  );
}
