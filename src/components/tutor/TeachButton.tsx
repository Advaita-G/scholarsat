"use client";
import { IArrowR, IX } from "../icons";
import { MissReason } from "../MissReason";
import { setTutorOpen, useTutorOpenFor } from "@/lib/tutor-store";

/**
 * Sits in the result card after a question is checked. Opens the tutor tray for that question. After a wrong
 * answer from a signed-in student it also asks, optionally, why it was missed.
 */
export function TeachButton({ qid, correct = true, saved = false }: { qid: string; correct?: boolean; saved?: boolean }) {
  const open = useTutorOpenFor() === qid;
  return (
    <div className="desk-teach">
      {!correct && saved && <MissReason key={qid} qid={qid} />}
      <button type="button" className="desk-teach-button" aria-expanded={open} aria-controls="desk-tutor" onClick={() => setTutorOpen(open ? null : qid)}>
        {open ? <>Close tutor <IX /></> : <>Walk me through it <IArrowR /></>}
      </button>
    </div>
  );
}
