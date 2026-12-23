"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { gradeResponse } from "@/lib/grade";
import { MAX_QUEUE, PACK_KEY, QUEUE_KEY, parsePack, parseQueue, shouldRetry, type Pack, type QueuedAnswer } from "@/lib/offline-pack";
import { SECTION_LABEL } from "@/lib/types";
import { Choices, Passage, SprInput } from "./QuestionBody";
import { Rich } from "./Rich";
import { Button, Card } from "./ui";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

/** Practice that works with no connection. Download a pack while online; answers sync the next time you are online. */
export function OfflinePractice() {
  const [pack, setPack] = useState<Pack | null>(null);
  const [queue, setQueue] = useState<QueuedAnswer[]>([]);
  const [online, setOnline] = useState(true);
  const [ready, setReady] = useState(false);
  const [idx, setIdx] = useState(0);
  const [resp, setResp] = useState("");
  const [shown, setShown] = useState<{ correct: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const start = useRef(Date.now());
  const syncing = useRef(false);

  const saveQueue = useCallback((q: QueuedAnswer[]) => { setQueue(q); write(QUEUE_KEY, JSON.stringify(q)); }, []);

  const sync = useCallback(async () => {
    if (syncing.current || !navigator.onLine) return;
    const pending = parseQueue(read(QUEUE_KEY));
    if (!pending.length) return;
    syncing.current = true;
    const left: QueuedAnswer[] = [];
    for (const a of pending) {
      try {
        const r = await fetch("/api/attempt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: a.id, response: a.response, timeMs: a.timeMs }) });
        if (!r.ok && shouldRetry(r.status)) left.push(a);
      } catch { left.push(a); }
    }
    syncing.current = false;
    saveQueue(left);
  }, [saveQueue]);

  useEffect(() => {
    setPack(parsePack(read(PACK_KEY)));
    setQueue(parseQueue(read(QUEUE_KEY)));
    setOnline(navigator.onLine);
    setReady(true);
    const up = () => { setOnline(true); void sync(); };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    void sync();
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, [sync]);

  async function download(section: "rw" | "math") {
    setBusy(true); setMessage("");
    try {
      const r = await fetch(`/api/offline-pack?section=${section}&n=40`);
      if (!r.ok) throw new Error();
      const data = await r.json();
      const p = parsePack(JSON.stringify(data));
      if (!p) throw new Error();
      if (!write(PACK_KEY, JSON.stringify(p))) { setMessage("This device has no room to save the pack."); return; }
      setPack(p); setIdx(0); setResp(""); setShown(null); start.current = Date.now();
    } catch { setMessage("Could not download the pack. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  if (!ready) return null;

  const q = pack?.questions[idx];
  const done = pack && idx >= pack.questions.length;

  function check() {
    if (!q || !resp || shown) return;
    const correct = gradeResponse(q, resp);
    setShown({ correct });
    saveQueue([...queue, { id: q.id, response: resp.slice(0, 20), timeMs: Math.min(3_600_000, Date.now() - start.current), at: Date.now() }].slice(-MAX_QUEUE));
    void sync();
  }
  function next() { setIdx((i) => i + 1); setResp(""); setShown(null); start.current = Date.now(); }

  return (
    <div className="grid gap-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-medium">Offline practice pack</h2>
            <p className="mt-1 text-sm text-muted">
              {pack ? `${pack.questions.length} ${SECTION_LABEL[pack.section]} questions saved on this device.` : "Download 40 questions to practice with no connection."} {online ? "You are online." : "You are offline."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={!online || busy} onClick={() => download("rw")}>{pack?.section === "rw" ? "Refresh" : "Get"} Reading and Writing pack</Button>
            <Button variant="secondary" size="sm" disabled={!online || busy} onClick={() => download("math")}>{pack?.section === "math" ? "Refresh" : "Get"} Math pack</Button>
          </div>
        </div>
        {message && <p role="alert" className="mt-3 text-sm text-bad">{message}</p>}
        {queue.length > 0 && <p className="mt-3 text-sm text-muted" role="status">{queue.length} answer{queue.length === 1 ? "" : "s"} waiting to sync. {online ? "Syncing now. Answers count toward your progress when you are signed in." : "They send when you are back online."}</p>}
      </Card>

      {pack && done && (
        <Card className="text-center">
          <h2 className="text-[20px] font-medium">Pack finished</h2>
          <p className="mt-1 text-sm text-muted">Get a fresh pack when you are online, or start this one again.</p>
          <div className="mt-4 flex justify-center"><Button onClick={() => { setIdx(0); setResp(""); setShown(null); }}>Start again</Button></div>
        </Card>
      )}

      {pack && q && (
        <Card>
          <p className="eyebrow text-gold-600">Question {idx + 1} of {pack.questions.length} · {q.skill}</p>
          <div className="mt-4 grid gap-5">
            <Passage q={q} />
            <Rich text={q.stem} className="text-[17px] font-medium" />
            {q.type === "mcq"
              ? <Choices q={q} selected={resp} onSelect={setResp} disabled={!!shown} reveal={shown ? { answer: q.answer } : null} />
              : <SprInput value={resp} onChange={setResp} disabled={!!shown} reveal={shown ? { answer: q.answer, correct: shown.correct } : null} />}
          </div>
          {shown && (
            <div className="mt-5 rounded-xl bg-surface-2 p-4" role="status">
              <p className="font-medium">{shown.correct ? "Correct" : `Not quite. The answer is ${q.answer}.`}</p>
              <Rich text={q.explanation} className="mt-2 text-[15px]" />
            </div>
          )}
          <div className="mt-5 flex gap-2">
            {!shown ? <Button onClick={check} disabled={!resp}>Check</Button> : <Button onClick={next}>{idx + 1 >= pack.questions.length ? "Finish" : "Next"}</Button>}
          </div>
        </Card>
      )}
    </div>
  );
}
