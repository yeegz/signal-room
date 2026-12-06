// The trainee's journal: only what you have recorded so far, one short list per kind.
// Opens any time with J (or the Journal button) once the case is open.
import { Sheet } from './common';
import { Rich } from './common';
import { useGame } from '../store';
import { interviewNotes, IV_NAMES, type Who } from './Interview';
import { tagSeen } from './panels/Devices';
import { fmt } from '@shared/time';

export function Journal() {
  const open = useGame((s) => s.journalOpen);
  const v = useGame((s) => s.view);
  if (!open || !v) return null;
  const close = () => useGame.getState().set({ journalOpen: false });
  const notes = interviewNotes();
  const people = (['rin', 'amina', 'daniel'] as Who[]).filter((p) => v.interviewed.includes(p) || notes.some((n) => n.from === p));
  // tags are kept per page load; only trust them once this run has checked the PC
  const tags = v.evidence.some((e) => e.id === 'E-EDR-01') ? [...tagSeen].filter((t) => t === v.subjectInfo.asset || v.ports[t] !== undefined) : [];
  const a = v.account;
  const done: string[] = [];
  if (v.evidencePreservedAt !== undefined) done.push(`Bagged and sealed the PC evidence at **${fmt(v.evidencePreservedAt, false)}**`);
  for (const [tag, st] of Object.entries(v.ports)) if (st === 'isolated') done.push(`Pulled the network cable for **${tag}**`);
  if (v.segment === 'isolated') done.push('Took the whole floor offline');
  if (a.authMethodRemoved) done.push("Removed the attacker's phone from the account");
  if (a.sessionsRevoked) done.push('Signed out every session');
  if (a.passwordReset) done.push('Reset the password');
  if (v.inboxRuleRemoved) done.push('Removed the hidden inbox rule');
  if (v.lurePurged) done.push('Deleted the scam email from all 7 inboxes');
  if (v.spare.verified) done.push('Checked the spare PC');
  if (v.spare.occupiedBy) done.push(`Moved **${v.subjectInfo.first}** to the spare PC`);
  const empty = !people.length && !tags.length && !done.length;
  return (
    <Sheet paper title="Journal" sub={<>What you have recorded · now <span className="mono">{fmt(v.clock, false)}</span></>} onClose={close} size="narrow">
      <div className="sheet-body jr">
        {empty && <p className="jr-empty">Nothing recorded yet. Talk to people, read the asset tag, and what you learn lands here.</p>}
        {people.length > 0 && <section><h3>People</h3>{people.map((p) => {
          const facts = notes.filter((n) => n.from === p);
          return <div key={p} className="jr-person"><b>{IV_NAMES[p]}</b>{facts.length ? <ul>{[...facts].reverse().map((f) => <li key={f.id}><Rich text={f.text} /></li>)}</ul> : <p className="jr-none">Spoke to them; nothing new.</p>}</div>;
        })}</section>}
        {tags.length > 0 && <section><h3>Asset tag</h3><ul>{tags.map((t) => <li key={t}><Rich text={`Read on ${v.subjectInfo.first}'s PC: **${t}**`} /></li>)}</ul></section>}
        {done.length > 0 && <section><h3>What you did</h3><ul>{done.map((d) => <li key={d}><Rich text={d} /></li>)}</ul></section>}
      </div>
    </Sheet>
  );
}
