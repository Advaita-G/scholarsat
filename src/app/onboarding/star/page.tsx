import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { starConfig } from "@/lib/github-star";
import { STAR_STEP, starRequired, studyDestination } from "@/lib/star-gate";
import { StarStep } from "./StarStep";

export const metadata: Metadata = { title: "Star ScholarSAT", robots: { index: false } };

const messages = {
  missing: "We couldn’t find your star. Check that GitHub shows “Starred” and use that same account here.",
  cancelled: "You cancelled the GitHub check. You can try again when you’re ready.",
  expired: "This check expired. Start a new check to continue.",
  rate: "Too many checks. Please wait 15 minutes before trying again.",
  unavailable: "We couldn’t reach GitHub. Please try again in a moment.",
};

export default async function Star({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = studyDestination(typeof params.next === "string" ? params.next : null);
  if (!starRequired()) redirect(next);
  const user = await getUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(STAR_STEP + "?" + new URLSearchParams({ next })));
  if (db.prepare("SELECT 1 FROM users WHERE id = ? AND github_star_verified_at IS NOT NULL").get(user.id)) redirect(next);
  const error = params.error;
  const message = error && Object.hasOwn(messages, error) ? messages[error as keyof typeof messages] : undefined;
  return <StarStep next={next} configured={!!starConfig()} message={message} />;
}
