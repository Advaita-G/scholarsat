import type { Metadata } from "next";
import { OfflinePractice } from "@/components/OfflinePractice";
import { PublicShell } from "@/components/PublicShell";

export const metadata: Metadata = { title: "Offline practice", robots: { index: false, follow: false } };

export default function Offline() {
  return (
    <PublicShell>
      <h1 className="font-display text-4xl font-semibold">Offline practice</h1>
      <p className="mt-3 max-w-2xl text-muted">No signal on the bus or at school? Download a pack while you are online, then practice anywhere. Open this page once while online so it is ready when you are not.</p>
      <div className="mt-8"><OfflinePractice /></div>
    </PublicShell>
  );
}
