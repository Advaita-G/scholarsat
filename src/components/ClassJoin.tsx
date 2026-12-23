"use client";
import { useEffect, useState } from "react";
import { PracticePlayer } from "./PracticePlayer";
import { Button, Card } from "./ui";
import { Owl } from "./Owl";

type Item = { id: string; difficulty: "E" | "M" | "H"; section: "rw" | "math" };
type Me = { studentId: string; nickname: string };

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const keyFor = (code: string) => `ss_class_${code}`;

/** A student opens the class link, types a name (no account) and works through the set. */
export function ClassJoin({ code, title, items, signedIn, defaultName }: { code: string; title: string; items: Item[]; signedIn: boolean; defaultName: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(keyFor(code));
      if (raw) {
        const m = JSON.parse(raw) as Me;
        if (m?.studentId && m?.nickname) setMe(m);
      }
    } catch {}
    setReady(true);
  }, [code]);

  function join(e: React.FormEvent) {
    e.preventDefault();
    const nickname = name.replace(/\s+/g, " ").trim().slice(0, 24);
    if (!nickname) return;
    const m = { studentId: newId(), nickname };
    try { localStorage.setItem(keyFor(code), JSON.stringify(m)); } catch {}
    setMe(m);
  }

  if (!ready) return null;
  if (me) return <PracticePlayer items={items} signedIn={signedIn} title={title} backHref={`/class/${code}`} classroom={{ code, ...me }} />;
  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="text-center">
        <div className="flex justify-center"><Owl size={72} mood="celebrate" /></div>
        <p className="eyebrow mt-4 text-gold-600">Class {code}</p>
        <h1 className="mt-1 text-[24px] leading-tight font-medium">{title}</h1>
        <p className="mt-1 text-sm text-muted">{items.length} questions. No account needed. Your teacher sees your name and score.</p>
        <form onSubmit={join} className="mt-5 grid gap-3 text-left">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required autoComplete="nickname" className="rounded-lg border border-line-strong bg-bg px-3 py-2.5 text-base" placeholder="First name and last initial" />
          </label>
          <Button type="submit">Start</Button>
        </form>
      </Card>
    </div>
  );
}
