"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TAXONOMY, SECTION_LABEL, type Section, type Difficulty } from "@/lib/types";
import "./practice.css";
import "./study-desk.css";
import { Button } from "./ui";
import { Owl } from "./Owl";
import { IArrowR, ICheck } from "./icons";

export type SkillInfo = { total: number; fresh: number; byDiff: Record<Difficulty, number>; answered: number; correct: number; wrong: number };

const LEVELS: [Difficulty, string][] = [["E", "Easy"], ["M", "Medium"], ["H", "Hard"]];
const LENGTHS: [string, string][] = [["10", "10"], ["20", "20"], ["0", "All"]];
const n = (v: number) => v.toLocaleString("en-US");

export function PracticeFilters({
  section,
  topic,
  workshop,
  skills,
  signedIn = false,
}: {
  section: Section;
  topic?: string;
  workshop: boolean;
  signedIn?: boolean;
  skills: Record<string, SkillInfo>;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [choosing, setChoosing] = useState(false);
  const [limit, setLimit] = useState("10");
  const catalog = (s: Section, t?: string, fresh = workshop) => {
    const params = new URLSearchParams({ section: s });
    if (t) params.set("topic", t);
    if (fresh) params.set("collection", "skill-workshop");
    return "/practice?" + params;
  };
  const domains = TAXONOMY[section];
  const active = domains.find(group => group.domain === topic) ?? domains[0];
  const info = (name: string) => skills[name];
  const sum = (names: string[], pick: (s: SkillInfo) => number) => names.reduce((total, name) => total + (info(name) ? pick(info(name)) : 0), 0);
  const subjectCount = (s: Section) => sum(TAXONOMY[s].flatMap(d => d.skills), s => s.total);
  const topicTotal = sum(active.skills, s => s.total);
  const topicFresh = sum(active.skills, s => s.fresh);
  const answered = sum(active.skills, s => s.answered);
  const correct = sum(active.skills, s => s.correct);
  const most = Math.max(1, ...active.skills.flatMap(name => LEVELS.map(([d]) => info(name)?.byDiff[d] ?? 0)));
  const allOn = active.skills.every(skill => selected.has(skill));
  const selectedCount = [...selected].reduce((a, k) => a + (info(k)?.total ?? 0), 0);

  const go = (p: Record<string, string>) => {
    const q = new URLSearchParams({ section, topic: active.domain, status: "all", limit, ...(workshop ? { collection: "skill-workshop" } : {}), ...p });
    router.push(`/practice/play?${q}`);
  };
  const toggle = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelected(next);
  };
  const lengthLabel = limit === "0" ? "all" : limit;

  return (
    <div className="practice-index pb-24">
      <header className="pi-head">
        <h1>Practice</h1>
        <nav className="pi-subjects" aria-label="Practice subject">
          {(["math", "rw"] as const).map(sec => (
            <Link key={sec} href={catalog(sec)} prefetch={false} scroll={false} aria-current={section === sec ? "page" : undefined}>
              {SECTION_LABEL[sec]} <span>{n(subjectCount(sec))}</span>
            </Link>
          ))}
        </nav>
        <Link href="/tutor" prefetch={false} className="pi-tutor"><Owl size={30} /> AI tutor <IArrowR /></Link>
      </header>

      <div className="pi-spread">
        <nav className="pi-topics" aria-label="Topics">
          <h2>Topics</h2>
          <label className="compact-topic">Topic
            <select value={active.domain} onChange={e => router.push(catalog(section, e.target.value), { scroll: false })}>
              {domains.map(group => <option key={group.domain}>{group.domain}</option>)}
            </select>
          </label>
          {domains.map(group => (
            <Link key={group.domain} scroll={false} prefetch={false} href={catalog(section, group.domain)} aria-current={group === active ? "true" : undefined}>
              <span>{group.domain}</span>
              <small aria-hidden="true">{group.skills.length} skills</small>
            </Link>
          ))}
          <button type="button" className="new-set" onClick={() => go({ topic: "" })}>
            Mixed {SECTION_LABEL[section]} set <IArrowR />
          </button>
        </nav>

        <section key={active.domain + workshop} className="pi-topic" id="practice-skills" tabIndex={-1} aria-labelledby="active-topic">
          <header className="pi-topic-head">
            <h2 id="active-topic">{active.domain}</h2>
            <div className="pi-start">
              <div className="pi-length" role="radiogroup" aria-label="Set length">
                {LENGTHS.map(([value, label]) => (
                  <button key={value} type="button" role="radio" aria-checked={limit === value} onClick={() => setLimit(value)}>{label}</button>
                ))}
              </div>
              <Button onClick={() => go({ domain: active.domain })}>{lengthLabel === "all" ? "Start all" : `Start ${lengthLabel} questions`} <IArrowR className="h-4 w-4" /></Button>
            </div>
          </header>

          <dl className="pi-stats">
            <div><dt>Questions</dt><dd>{n(topicTotal)}</dd></div>
            <div><dt>Skills</dt><dd>{active.skills.length}</dd></div>
            {!workshop && topicFresh > 0 && <div><dt>New questions</dt><dd>{n(topicFresh)}</dd></div>}
            {signedIn && <div><dt>You got right</dt><dd>{answered ? `${Math.round(correct / answered * 100)}%` : "–"}<small>{answered ? ` of ${n(answered)}` : ""}</small></dd></div>}
          </dl>

          <div className="pi-tools">
            <nav aria-label="Question collection" className="pi-collection">
              <Link scroll={false} prefetch={false} aria-current={!workshop ? "page" : undefined} href={catalog(section, active.domain, false)}>Full library</Link>
              <Link scroll={false} prefetch={false} aria-current={workshop ? "page" : undefined} href={catalog(section, active.domain, true)}>New questions</Link>
            </nav>
            <button type="button" className="pi-choose" aria-pressed={choosing} onClick={() => { setChoosing(!choosing); setSelected(new Set()); }}>
              {choosing ? "Cancel selection" : "Select multiple skills"}
            </button>
          </div>

          <table className="pi-skills" data-choosing={choosing}>
            <thead>
              <tr>
                <th scope="col">
                  {choosing
                    ? <button type="button" className="select-domain" aria-pressed={allOn} onClick={() => {
                        const next = new Set(selected);
                        active.skills.forEach(skill => allOn ? next.delete(skill) : next.add(skill));
                        setSelected(next);
                      }}><span className="skill-check" aria-hidden="true">{allOn && <ICheck />}</span>{allOn ? "Deselect all" : "Select all skills"}</button>
                    : "Skill"}
                </th>
                {LEVELS.map(([d, label]) => <th key={d} scope="col" className="pi-level">{label}</th>)}
                {signedIn && <th scope="col" className="pi-record">Your record</th>}
              </tr>
            </thead>
            <tbody>
              {active.skills.map(skill => {
                const s = info(skill);
                const on = selected.has(skill);
                return (
                  <tr key={skill} data-on={on || undefined}>
                    <th scope="row">
                      <button className={choosing ? "skill-select" : "skill-start"} aria-pressed={choosing ? on : undefined}
                        onClick={() => choosing ? toggle(skill) : go({ skill })}>
                        {choosing && <span className="skill-check" aria-hidden="true">{on && <ICheck />}</span>}
                        <span className="pi-skill-name">{skill}
                          <small>{n(s?.total ?? 0)} questions{!workshop && s?.fresh ? ` · ${n(s.fresh)} new` : ""}</small>
                        </span>
                        {!choosing && <IArrowR />}
                      </button>
                    </th>
                    {LEVELS.map(([d, label]) => {
                      const count = s?.byDiff[d] ?? 0;
                      return (
                        <td key={d} className="pi-level" data-level={d}>
                          <button disabled={!count || choosing} onClick={() => go({ skill, difficulty: d })} aria-label={`Practice ${n(count)} ${label.toLowerCase()} ${skill} questions`}>
                            <span className="pi-level-label" aria-hidden="true">{label}</span>
                            <b>{n(count)}</b>
                            <i aria-hidden="true"><i style={{ width: `${count / most * 100}%` }} /></i>
                          </button>
                        </td>
                      );
                    })}
                    {signedIn && (
                      <td className="pi-record">
                        {s?.answered
                          ? <span><b>{s.correct}</b> of {s.answered} right{s.wrong ? <em>{s.wrong} missed</em> : null}</span>
                          : <span>Not started</span>}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {selected.size > 0 && (
        <div className="pi-selection" role="region" aria-label="Selected skills">
          <p><b>{selected.size} skill{selected.size === 1 ? "" : "s"}</b> · {n(selectedCount)} questions</p>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>Clear</Button>
          <Button onClick={() => go({ skills: [...selected].join("|") })} disabled={!selectedCount}>Practice selected</Button>
        </div>
      )}
    </div>
  );
}
