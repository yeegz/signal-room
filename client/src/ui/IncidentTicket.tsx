// The incident ticket: the trainee's own record of the case, filled in by hand before filing it.
// Writing it down is part of the job. Every field is checked against the evidence and against what
// you actually did, so the record has to be honest: ticking something you didn't do costs you, and
// so does leaving out something you did. Each field scores through ANSWER (results/decisions.ts).
import '../ticket.css';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../store';
import { dispatch, closePanel, Rich } from './common';
import { ranKnown } from './ran';
import { chime, sfx } from '../audio';
import { fmt } from '@shared/time';

type Opt = { v: string; label: string };
const PEOPLE: Opt[] = [{ v: 'rin', label: 'Rin Hassan, payroll assistant' }, { v: 'amina', label: 'Amina Rahman, payroll lead' }, { v: 'daniel', label: 'Daniel Wong, web developer' }];
const TAGS: Opt[] = ['UA-1147', 'UA-1417', 'UA-1174'].map((t) => ({ v: t, label: t }));
const RAN: Opt[] = [{ v: 'ran', label: 'It ran' }, { v: 'blocked', label: 'Blocked before it ran' }];
const ACCT: Opt[] = [{ v: 'taken', label: 'Taken over by an attacker' }, { v: 'safe', label: 'Not used by anyone else' }];

export function IncidentTicket() {
  const open = useGame((s) => s.ticketOpen);
  const v = useGame((s) => s.view);
  const [f, setF] = useState<Record<string, string>>({});
  const [did, setDid] = useState<Set<string>>(new Set());
  const [filed, setFiled] = useState(false);
  const [spoke, setSpoke] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  useEffect(() => { if (open) { setF({}); setDid(new Set()); setSpoke(new Set()); setPage(0); setFiled(false); sfx('ui-select', { volume: 0.4 }); } }, [open]);

  const truth = useMemo(() => {
    if (!v) return undefined;
    const ran = ranKnown(v);
    const asset = v.subjectInfo.asset;
    const actions: Array<{ id: string; label: string; done: boolean }> = [
      { id: 'evidence', label: 'Saved the PC\'s evidence (triage package, bagged and sealed)', done: v.evidencePreservedAt !== undefined },
      { id: 'port', label: `Cut off only ${asset} at its network port`, done: v.ports[asset] === 'isolated' },
      { id: 'floor', label: 'Took the whole floor offline', done: v.segment === 'isolated' },
      { id: 'method', label: 'Removed the attacker\'s phone from the account', done: v.account.authMethodRemoved },
      { id: 'sessions', label: 'Signed out every session on the account', done: v.account.sessionsRevoked },
      { id: 'password', label: 'Reset the password', done: v.account.passwordReset },
      { id: 'rule', label: 'Removed the hidden inbox rule the attacker made', done: v.inboxRuleRemoved },
      { id: 'callback', label: `Called ${v.subjectInfo.first} back on the directory number`, done: !!v.callback },
      { id: 'purge', label: 'Deleted the scam email from all 7 inboxes', done: v.lurePurged },
      { id: 'spare', label: `Moved ${v.subjectInfo.first} to a checked spare PC`, done: !!v.spare.verified && !!v.employees[v.subject]?.canWork && v.ports[asset] === 'isolated' },
    ];
    return { who: v.subject, tag: asset, ran: ran === undefined ? undefined : ran ? 'ran' : 'blocked', acct: ran === undefined ? undefined : ran ? 'taken' : 'safe', actions };
  }, [v]);

  if (!open || !v || !truth) return null;
  const set = (k: string, x: string) => !filed && setF((o) => ({ ...o, [k]: x }));
  const toggle = (id: string) => !filed && setDid((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleSpoke = (id: string) => !filed && setSpoke((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const talked = new Set(v.interviewed ?? []);
  const ready = ['who', 'tag', 'ran', 'acct'].every((k) => f[k]);
  const missed = truth.actions.filter((a) => a.done && !did.has(a.id));
  const claimed = truth.actions.filter((a) => !a.done && did.has(a.id));
  const res = {
    who: f.who === truth.who,
    tag: f.tag === truth.tag,
    ran: truth.ran !== undefined && f.ran === truth.ran,
    acct: truth.acct !== undefined && f.acct === truth.acct,
    spoke: ['rin', 'amina', 'daniel'].every((p) => talked.has(p) === spoke.has(p)),
    actions: missed.length === 0 && claimed.length === 0,
  };
  const file = () => {
    if (!ready || filed) return;
    setFiled(true);
    for (const [k, ok] of Object.entries(res)) void dispatch('ANSWER', `ticket.${k}`, ok ? 'right' : 'wrong');
    // What you wrote is your finding: the case file records it, right or wrong.
    if (f.ran !== undefined) void dispatch('ASSESS', 'endpoint', f.ran === 'ran' ? 'executed' : 'blocked');
    if (f.acct !== undefined) { const taken = f.acct === 'taken'; void dispatch('ASSESS', 'account', taken ? 'compromised' : 'legitimate'); void dispatch('ASSESS', 'outbound', taken ? 'attacker' : 'legitimate'); }
    if (Object.values(res).every(Boolean)) chime(); else sfx('error-2', { volume: 0.4 });
  };
  const finish = () => { useGame.getState().set({ ticketOpen: false }); closePanel(); void dispatch('CLOSE_CASE'); };
  const right = Object.values(res).filter(Boolean).length;

  // a plain render function, not a component: a component made inside render remounts on every clock tick and eats clicks
  const Field = ({ k, label, opts, why }: { k: 'who' | 'tag' | 'ran' | 'acct'; label: string; opts: Opt[]; why: string }) => (
    <fieldset key={k} className={`tk-field${filed ? (res[k] ? ' ok' : ' no') : ''}`}>
      <legend>{label}</legend>
      <div className="tk-opts">{opts.map((o) => (
        <button key={o.v} type="button" className={`tk-opt${f[k] === o.v ? ' on' : ''}`} aria-pressed={f[k] === o.v} onClick={() => set(k, o.v)} disabled={filed}>{o.label}</button>
      ))}</div>
      {filed && <p className="tk-why"><Rich text={res[k] ? why : (truth[k] === undefined ? 'You never read the PC\'s own security record, so **this can\'t be known**. Check before you write it down.' : `The record says **${opts.find((o) => o.v === truth[k])?.label}**. ${why}`)} /></p>}
    </fieldset>
  );

  return createPortal(
    <div className="moment-scrim tk-scrim">
      <section className="coachcard tk" role="dialog" aria-label="Incident ticket">
        <header className="tk-head">
          <div><span className="tk-no">INC-1206-0412</span><h2>Incident ticket</h2></div>
          <dl className="tk-meta"><div><dt>Opened</dt><dd>16:42</dd></div><div><dt>Now</dt><dd>{fmt(v.clock, false)}</dd></div><div><dt>Handler</dt><dd>Arif Hakim</dd></div></dl>
        </header>
        <p className="tk-intro">{filed ? <>Checked against the evidence: <b>{right} of 6</b> right.</> : page === 0 ? <>Write down what happened, <b>from what you found</b>. Whoever picks this up on Monday only knows what you write here.</> : page === 1 ? <>Who did you <b>speak to</b>? The next shift will want to ask them too.</> : <>What did you <b>do</b>? Tick only what you actually did.</>}</p>
        {!filed && <ol className="tk-pages" aria-label="Ticket pages">{['What happened', 'Who you spoke to', 'What you did'].map((x, i) => <li key={x} className={i === page ? 'on' : i < page ? 'done' : ''}>{x}</li>)}</ol>}
        <div className="tk-body">
          {(filed || page === 0) && <>
          {Field({ k: "who", label: "Who opened the email?", opts: PEOPLE, why: "Name the person, so IT can talk to them and check their PC." })}
          {Field({ k: "tag", label: "Which PC? (asset tag)", opts: TAGS, why: "Three tags on this floor look alike. **The tag is how the next person finds the machine.**" })}
          {Field({ k: "ran", label: "Did the file run?", opts: RAN, why: "**Opened is not ran.** The PC's own security record decides." })}
          {Field({ k: "acct", label: "The person's account", opts: ACCT, why: "The sign-in record and any new sign-in method tell you." })}
          </>}
          {(filed || page === 1) && (
            <fieldset className={`tk-field wide${filed ? (res.spoke ? ' ok' : ' no') : ''}`}>
              <legend>Who you spoke to</legend>
              <ul className="tk-acts">{PEOPLE.map((p) => (
                <li key={p.v}><label className={`${spoke.has(p.v) ? 'on' : ''}${filed && talked.has(p.v) !== spoke.has(p.v) ? ' wrong' : ''}`}>
                  <input type="checkbox" checked={spoke.has(p.v)} onChange={() => toggleSpoke(p.v)} disabled={filed} /><span>{p.label}</span>
                </label></li>
              ))}</ul>
              {filed && <p className="tk-why"><Rich text={res.spoke ? '**Recorded honestly.** The next shift knows who has already been asked.' : `You spoke to **${[...talked].map((p) => PEOPLE.find((x) => x.v === p)?.label.split(',')[0]).filter(Boolean).join(', ') || 'nobody'}**. The record should match.`} /></p>}
            </fieldset>
          )}
          {(filed || page === 2) && (
          <fieldset className={`tk-field wide${filed ? (res.actions ? ' ok' : ' no') : ''}`}>
            <legend>What you did (tick only what you actually did)</legend>
            <ul className="tk-acts">{truth.actions.map((a) => (
              <li key={a.id}><label className={`${did.has(a.id) ? 'on' : ''}${filed && a.done !== did.has(a.id) ? ' wrong' : ''}`}>
                <input type="checkbox" checked={did.has(a.id)} onChange={() => toggle(a.id)} disabled={filed} /><span>{a.label}</span>
              </label></li>
            ))}</ul>
            {filed && <p className="tk-why">{res.actions ? <Rich text="**An honest record.** Everything you did, nothing you didn't." /> : <Rich text={[missed.length ? `You did this but left it out: **${missed.map((m) => m.label).join('; ')}**.` : '', claimed.length ? `You ticked something you never did: **${claimed.map((m) => m.label).join('; ')}**.` : ''].filter(Boolean).join(' ') + ' A ticket is evidence too: it must match what happened.'} />}</p>}
          </fieldset>
          )}
        </div>
        <footer className={`coach-foot${filed ? (right === 6 ? ' right' : ' wrong') : ''}`}>
          <p className="coach-hint">{filed ? 'Filed. Next: your results.' : page === 0 ? (ready ? 'Next: who you spoke to.' : 'Answer all four.') : page === 1 ? 'Next: what you did.' : 'Check it once, then file it.'}</p>
          {!filed
            ? <div className="tk-btns">
                {page === 0
                  ? <button className="coach-btn ghost" onClick={() => useGame.getState().set({ ticketOpen: false })}>Not yet</button>
                  : <button className="coach-btn ghost" onClick={() => setPage(page - 1)}>Back</button>}
                {page < 2
                  ? <button className="coach-btn" disabled={page === 0 && !ready} onClick={() => setPage(page + 1)}>Next</button>
                  : <button className="coach-btn" onClick={file}>File the ticket</button>}
              </div>
            : <button className="coach-btn" onClick={finish}>Close the case</button>}
        </footer>
      </section>
    </div>, document.body);
}
