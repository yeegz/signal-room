// The trainee's journal: only what you have recorded so far, split into four tabs so each
// opens on one kind of thing. Opens any time with J (or the Journal button), even over a pop-up.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sheet, Rich } from './common';
import { useGame } from '../store';
import { interviewNotes, IV_NAMES, IV_JOBS, IV_ACCENT, type Who } from './Interview';
import { tagSeen } from './panels/Devices';
import { fmt } from '@shared/time';

/** Identifiers worth writing down, pulled from the records you have actually read. */
const KINDS: Array<{ label: string; re: RegExp }> = [
  { label: 'Asset tags', re: /\bUA-\d{4}\b/g },
  { label: 'PC names', re: /\b[A-Z]{3,5}-WS-\d{4}\b/g },
  { label: 'Devices', re: /\b(?:SM-[A-Z0-9]+|iPhone \d+)\b/g },
  { label: 'Sessions', re: /\bS-[A-Z0-9]{3}\b/g },
  { label: 'IP addresses', re: /\b\d{1,3}(?:\.\d{1,3}){3}\b/g },
  { label: 'Web addresses', re: /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.example\b/g },
  { label: 'Files', re: /\b[\w-]+\.(?:zip|js|exe)\b/gi },
];

type Tab = 'findings' | 'people' | 'did' | 'log';

export function Journal() {
  const open = useGame((s) => s.journalOpen);
  const v = useGame((s) => s.view);
  const [tab, setTab] = useState<Tab>('findings');
  if (!open || !v) return null;
  const close = () => useGame.getState().set({ journalOpen: false });

  const notes = interviewNotes();
  const people = (['rin', 'amina', 'daniel'] as Who[]).filter((p) => (v.interviewed ?? []).includes(p) || notes.some((n) => n.from === p));
  // tags are kept per page load; only trust them once this run has checked the PC
  const checked = v.evidence.some((e) => e.id === 'E-EDR-01');
  const tag = checked && v.subjectInfo?.asset && tagSeen.has(v.subjectInfo.asset) ? v.subjectInfo.asset : undefined;
  const text = v.evidence.map((e) => e.body.lines.join('\n')).join('\n');
  const facts = KINDS.map((k) => ({ label: k.label, items: [...new Set(text.match(k.re) ?? [])] })).filter((k) => k.items.length);

  const a = v.account;
  const done: Array<{ t?: number; text: string }> = [];
  if (v.evidencePreservedAt !== undefined) done.push({ t: v.evidencePreservedAt, text: 'Bagged and sealed the PC evidence' });
  for (const [t, st] of Object.entries(v.ports ?? {})) if (st === 'isolated') done.push({ text: `Pulled the network cable for **${t}**` });
  if (v.segment === 'isolated') done.push({ text: 'Took the whole floor offline' });
  if (a?.authMethodRemoved) done.push({ text: "Removed the attacker's phone from the account" });
  if (a?.sessionsRevoked) done.push({ text: 'Signed out every session' });
  if (a?.passwordReset) done.push({ text: 'Reset the password' });
  if (v.inboxRuleRemoved) done.push({ text: 'Removed the hidden inbox rule' });
  if (v.lurePurged) done.push({ text: 'Deleted the scam email from all 7 inboxes' });
  if (v.spare?.verified) done.push({ text: 'Checked the spare PC' });
  if (v.spare?.occupiedBy) done.push({ text: `Moved **${v.subjectInfo.first}** to the spare PC` });
  const log = v.history.filter((h) => h.kind !== 'rejected' && h.stamp).slice(-14).reverse();

  const tabs: Array<{ id: Tab; label: string; n: number }> = [
    { id: 'findings', label: 'Findings', n: (tag ? 1 : 0) + facts.length },
    { id: 'people', label: 'People', n: people.length },
    { id: 'did', label: 'What you did', n: done.length },
    { id: 'log', label: 'Log', n: log.length + v.evidence.length },
  ];
  const empty = (msg: string) => <p className="jr-empty">{msg}</p>;

  return (
    <Sheet paper title="Journal" sub={<>Everything you have recorded · <span className="mono">{fmt(v.clock, false)}</span></>} onClose={close}>
      <div className="sheet-body jr">
        <nav className="jr-tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              {t.label}{t.n > 0 && <span className="jr-n">{t.n}</span>}
            </button>
          ))}
        </nav>

        <div className="jr-body">
          {tab === 'findings' && (tag || facts.length ? <>
            {tag && (
              <div className="jr-hero">
                <span className="jr-k">{v.subjectInfo.first}'s PC, read off the tower</span>
                <code className="jr-big">{tag}</code>
              </div>
            )}
            {facts.length > 0 && (
              <dl className="jr-facts">
                {facts.map((k) => <div key={k.label}><dt>{k.label}</dt><dd>{k.items.map((x) => <code key={x}>{x}</code>)}</dd></div>)}
              </dl>
            )}
          </> : empty('Nothing yet. Read a record or the asset tag on a PC and the details land here.'))}

          {tab === 'people' && (people.length ? (
            <div className="jr-cards">
              {people.map((p) => {
                const said = notes.filter((n) => n.from === p).reverse();
                return (
                  <article key={p} className="jr-card" style={{ ['--who' as string]: IV_ACCENT[p] }}>
                    <header><b>{IV_NAMES[p]}</b><span>{IV_JOBS[p]}</span></header>
                    {said.length ? <ul>{said.map((f) => <li key={f.id}><Rich text={f.text} /></li>)}</ul> : <p className="jr-empty">Spoke to them. Nothing new.</p>}
                  </article>
                );
              })}
            </div>
          ) : empty('You have not spoken to anyone yet.'))}

          {tab === 'did' && (done.length ? (
            <ol className="jr-steps">{done.map((d) => <li key={d.text}><Rich text={d.text} />{d.t !== undefined && <span className="mono">{fmt(d.t, false)}</span>}</li>)}</ol>
          ) : empty('No actions yet.'))}

          {tab === 'log' && (log.length || v.evidence.length ? <>
            {log.length > 0 && <ol className="jr-log">{log.map((h) => <li key={h.seq}><span className="mono">{fmt(h.at, false)}</span><span>{h.text.replace(/^\d{1,2}:\d{2}\.\s*/, '')}</span></li>)}</ol>}
            {v.evidence.length > 0 && <>
              <h4 className="jr-h">Records you read</h4>
              <ul className="jr-recs">{v.evidence.map((e) => <li key={e.id}>{e.title}</li>)}</ul>
            </>}
          </> : empty('The log fills as you work.'))}
        </div>
      </div>
    </Sheet>
  );
}

/** A small prompt each time something new lands in the journal: what it was, and how to open it. */
export function JournalPing() {
  const v = useGame((s) => s.view);
  const open = useGame((s) => s.journalOpen);
  const count = v ? v.evidence.length + (v.interviewed?.length ?? 0) : 0;
  const seen = useRef(count);
  const [show, setShow] = useState<number | null>(null);
  useEffect(() => {
    if (count < seen.current) { seen.current = count; return; }
    if (count === seen.current) return;
    seen.current = count;
    if (open) return;
    const k = Date.now(); setShow(k);
    const t = setTimeout(() => setShow((x) => (x === k ? null : x)), 6000);
    return () => clearTimeout(t);
  }, [count, open]);
  if (!show || open || !v) return null;
  const last = v.evidence[v.evidence.length - 1];
  return createPortal(
    <button key={show} className="jr-ping" onClick={() => { setShow(null); useGame.getState().set({ journalOpen: true }); }}>
      <span><b>Saved to your journal</b>{last && <span>{last.title}</span>}</span><kbd>J</kbd>
    </button>,
    document.body,
  );
}
