import Link from "next/link";
import type { ScorePath } from "@/lib/score-path";
import { Badge, Card } from "./ui";
import { ITarget } from "./icons";

const STATUS: Record<ScorePath["status"], { label: string; tone: "neutral" | "ok" | "gold" | "bad" } | null> = {
  "no-goal": null, "no-data": null, "no-date": null, past: null,
  reached: { label: "At goal", tone: "ok" },
  "on-track": { label: "On track", tone: "ok" },
  stretch: { label: "Stretch", tone: "gold" },
  behind: { label: "Steep climb", tone: "bad" },
};

/** Dashboard card: estimated score against the goal, and the pace that closes the gap. */
export function ScorePathCard({ path, source }: { path: ScorePath; source: "test" | "practice" | null }) {
  const st = STATUS[path.status];
  const { current, goal } = path;
  const pct = current !== null && goal ? Math.max(0, Math.min(1, (current - 400) / Math.max(1, goal - 400))) : 0;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-[17px] font-medium"><ITarget className="h-4 w-4 text-red" /> Score path</h2>
        {st && <Badge tone={st.tone}>{st.label}</Badge>}
      </div>
      <p className="mt-3 text-[22px] leading-tight font-medium">{path.headline}</p>
      <p className="mt-1 text-sm text-muted">{path.detail}</p>
      {current !== null && goal !== null && (
        <div className="mt-4">
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Estimated ${current}, goal ${goal}`}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(pct * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
            <span>Now {current}{source === "test" ? " (latest mock test)" : source === "practice" ? " (from practice)" : ""}</span>
            <span>Goal {goal}</span>
          </div>
        </div>
      )}
      {path.trend !== null && (
        <p className="mt-3 text-sm text-muted">
          Mock tests: <span className={`font-medium tabular-nums ${path.trend >= 0 ? "text-ok" : "text-bad"}`}>{path.trend >= 0 ? "+" : ""}{path.trend}</span> over your last few.
        </p>
      )}
      {(path.status === "no-goal" || path.status === "no-date") && (
        <Link href="/settings" className="mt-3 inline-block text-sm text-red hover:underline">Open settings</Link>
      )}
    </Card>
  );
}
