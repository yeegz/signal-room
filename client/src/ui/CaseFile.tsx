import '../record.css';
import '../panels.css';
import '../paper-screens.css';
import type { ChainLink } from '@shared/types';
import { fmt } from '@shared/time';
import { dispatch, EvidenceCard, Rich, Sheet, useView } from './common';
import { useGame } from '../store';
import { HowItHappened, responseOf } from './story';

/** Plain words for each link in the attack chain, in the order an attack runs. */
const PLAIN: Record<string, { short: string; long: string }> = {
  delivered: { short: 'Email arrived', long: 'the scam email arrived' },
  opened: { short: 'Someone opened it', long: 'someone opened it' },
  ran: { short: 'File ran', long: 'the attached file ran' },
  token: { short: 'Login stolen', long: 'a login was stolen' },
  session: { short: 'Attacker signed in', long: 'the attacker signed in' },
  persist: { short: 'Way back in', long: 'the attacker added their own sign-in' },
  mailbox: { short: 'Mailbox misused', long: 'the mailbox was misused' },
  outbound: { short: 'Phish sent on', long: 'more phishing went out from the account' },
};
const plain = (c: ChainLink) => {
  const p = PLAIN[c.id];
  if (c.id === 'opened') return { short: c.label, long: `${c.label.replace(/^Opened by /, '')} opened it` };
  return p ?? { short: c.label, long: c.label.toLowerCase() };
};

/** Records that explain the chain, in the order a trainee should add them. */
const PIN_ORDER = ['E-MAIL-01', 'E-EDR-01', 'E-CORR-01', 'E-SIGNIN-01', 'E-CALLBACK', 'E-AUTH-01', 'E-AUDIT-01', 'E-TRACE-01', 'E-REPORT-01', 'E-MAIL-02'];

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** One sentence: what the records support so far. */
function knownSentence(chain: ChainLink[]): string {
  const est = chain.filter((c) => c.state === 'established').map((c) => plain(c).long);
  const ruled = chain.filter((c) => c.state === 'ruled-out').map((c) => plain(c).long);
  const open = chain.filter((c) => c.state === 'unknown').length;
  if (!est.length && !ruled.length) return 'Nothing is confirmed yet. Every step below is unknown until a record you have read supports it.';
  const a = est.length ? `The records confirm ${list(est)}.` : '';
  const b = ruled.length ? ` They rule out that ${list(ruled)}.` : '';
  const c = open ? ` ${open} of ${chain.length} steps are still unknown.` : ' Every step is accounted for.';
  const s = (a + b + c).trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The case file: what we know, the one next thing to do, how it happened, then everything else folded away. */
export function CaseFile() {
  const v = useView();
  const close = () => useGame.getState().set({ caseOpen: false });
  const actorName = (a: string) => (a === 'solo' ? 'You' : a === 'employee' ? 'Employee' : 'IT trainee');
  const step = v.tutorial.active ? v.tutorial.current : undefined;
  const pinned = new Set(v.pins.map((p) => p.evidenceId));
  const unpinned = v.evidence.filter((e) => !pinned.has(e.id));
  const suggest = PIN_ORDER.map((id) => unpinned.find((e) => e.id === id)).find(Boolean) ?? unpinned[0];
  const log = v.history.filter((h) => h.kind !== 'rejected');
  const canPin = v.stage !== 'debrief';
  const did = responseOf(v);

  return (
    <Sheet paper title="Case file" sub={v.stage === 'stage1' ? 'Payroll scam email · no case open yet' : <>Payroll scam email · opened <span className="mono">16:42</span> · now <span className="mono">{fmt(v.clock)}</span></>} onClose={close}>
      <div className="sheet-body ps-cf">
        <p className="ps-lead">{knownSentence(v.chain)}</p>

        {canPin && (
          <section className="ps-next">
            <h3>{step ? `Next: ${step.title}` : 'Next'}</h3>
            {step && <p><Rich text={step.task} /></p>}
            {suggest ? (
              <div className="ps-pin">
                <div>
                  <b>Add this record: {suggest.title}</b>
                  <span>{suggest.body.pinSummary}</span>
                </div>
                <button className="btn primary" onClick={() => dispatch('PIN', suggest.id)}>Add to case file</button>
              </div>
            ) : !v.evidence.length ? (
              <p className="muted">Read a record at the security desk or a PC. It will appear here, ready to add.</p>
            ) : (
              <p className="muted">Every record you have read is in the case file.</p>
            )}
          </section>
        )}

        <section className="ps-sec">
          <h3>How it happened</h3>
          <HowItHappened v={v} />
        </section>

        {did.length > 0 && (
          <details className="sr-more">
            <summary>What you did about it ({did.length})</summary>
            <ol className="hstory-acts">
              {did.map((r, i) => (
                <li key={i} className={r.disruption ? 'dis' : ''}>
                  <span className="mono t">{fmt(r.at, false)}</span>
                  <span><b>{r.stamp.charAt(0) + r.stamp.slice(1).toLowerCase()}</b> · {r.text}</span>
                </li>
              ))}
            </ol>
          </details>
        )}

        <details className="sr-more">
          <summary>Records in the case file ({v.pins.length})</summary>
          {!v.pins.length && <p className="muted">Nothing added yet. Adding a record puts its finding on the shared timeline{v.mode === 'coop' ? ', where your partner can see it' : ''}.</p>}
          {v.pins.length > 0 && (
            <ul className="ps-pins">
              {v.pins.map((p) => (
                <li key={p.id}>
                  <span className="mono t">{fmt(p.at, false)}</span>
                  <span className="body"><b>{p.title}</b><span>{p.summary}</span></span>
                  <span className="who">{actorName(p.by)}</span>
                  {canPin && <button className="linkbtn quiet" onClick={() => dispatch('UNPIN', p.evidenceId)}>Remove</button>}
                </li>
              ))}
            </ul>
          )}
        </details>
        <details className="sr-more">
          <summary>Every record you have read ({v.evidence.length})</summary>
          {!v.evidence.length && <p className="muted">No records read yet.</p>}
          {v.evidence.map((e) => <EvidenceCard key={e.id} ev={e} compact />)}
        </details>
        <details className="sr-more">
          <summary>Case log ({log.length})</summary>
          <div className="timeline">
            {log.slice(-30).map((h) => (
              <div key={h.seq} className={`e ${h.disruption ? 'dis' : ''}`}><span className="s">{fmt(h.at, false)}</span><span>{h.stamp && <span className="badge est">{h.stamp.charAt(0) + h.stamp.slice(1).toLowerCase()}</span>}{h.text}</span></div>
            ))}
          </div>
        </details>
      </div>
    </Sheet>
  );
}
