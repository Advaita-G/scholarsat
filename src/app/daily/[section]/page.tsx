import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDailyPolls } from "@/lib/daily";
import { DailyFullscreen } from "@/components/DailyFullscreen";

export const metadata: Metadata = { title: "Daily question" };
export const dynamic = "force-dynamic";

/** Full-screen daily question (outside the app shell, like the practice player). */
export default async function DailyPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section !== "math" && section !== "rw") notFound();
  const user = await requireUser();
  if (!user.onboarded_at) redirect("/onboarding");
  const polls = getDailyPolls(user.id);
  return <DailyFullscreen key={`${polls.math.day}-${section}`} initial={polls} section={section} dayNo={polls.math.day - 20400} />;
}
