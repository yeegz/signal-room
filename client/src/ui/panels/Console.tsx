import { useEffect, useState, type ReactNode } from 'react';
import type { SourceId } from '@shared/types';
import { fmt } from '@shared/time';
import { closePanel, dispatch, EvidenceFrom, Sheet, useView } from '../common';
import { useGame } from '../../store';
import { NextBar, NextTag } from './Mail';
import { AccountLockout, CallbackPhone, PurgeInboxes } from '../hands/Response';
import { ranKnown } from '../ran';

type Tab = 'queue' | 'mail' | 'identity' | 'audit' | 'trace' | 'findings';
const SRC: Record<Exclude<Tab, 'findings'>, SourceId> = { queue: 'sec.queue', mail: 'sec.mail', identity: 'sec.identity', audit: 'sec.audit', trace: 'sec.trace' };

const TAB_SUB: Record<Tab, string> = {
  queue: 'Reports and alerts to handle',
  mail: 'What the mail system delivered',
  identity: 'Who signed in, from where, on what device',
  audit: 'What was changed in a mailbox, and by which PC',
  trace: 'Where a message went after it was sent',
  findings: 'Say what happened, then close the case',
};

/** The tab (or Case file button) the current tutorial step points at. */
function nextTarget(v: ReturnType<typeof useView>): Tab | 'case' | undefined {
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  if (v.stage === 'stage1') return undefined;
  if (step === 'spot' || step === 'meet') return v.evidence.some((e) => e.source === 'sec.queue') && step === 'spot' ? 'mail' : 'queue';
  if (step === 'trace' || step === 'link') return 'audit';
  if (step === 'identify') return 'queue';
  if (step === 'pin') return 'case';
  if (step === 'respond' && v.chain.find((c) => c.id === 'ran')?.state === 'ruled-out') return 'findings';
  if (step) return undefined;
  const a = v.account;
  if (v.evidence.some((e) => e.id === 'E-EDR-01') && !v.callback) return 'identity';
  if (a.unknownMethodVisible && !(a.sessionsRevoked && a.authMethodRemoved && a.passwordReset)) return 'identity';
  if (!v.lurePurged) return 'mail';
  if (v.employees[v.subject]?.canWork) return 'findings';
  return undefined;
}

/** The security desk: three monitors of records, and the account controls. IT only. */
export function ConsolePanel() {
  const v = useView();
  const s1 = v.stage === 'stage1';
  // A lesson can send the player straight to one hands-on screen of the full desk (store field `deskTab`).
  const deskTab = useGame((s) => s.deskTab);
  // Hands-on lessons: no question cards. The desk opens on the screen the current step needs.
  const hands = !s1 && v.tutorial.steps === 'hands';
  const hStep = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const handsTab: Tab | undefined = !hands ? undefined
    : hStep === 'h-account' ? 'identity' : hStep === 'h-audit' ? 'audit' : hStep === 'h-purge' ? 'mail'
    : !v.tutorial.active && v.employees[v.subject]?.canWork ? 'findings' : undefined;
  const focusTab = deskTab ?? handsTab;
  const [tab, setTab] = useState<Tab>(() => { if (focusTab) return focusTab; if (hands) return 'queue'; const n = nextTarget(v); return n && n !== 'case' ? n : 'queue'; });
  const [full, setFull] = useState(!!deskTab || hands);
  useEffect(() => { if (deskTab) { setTab(deskTab); setFull(true); } }, [deskTab]);
  useEffect(() => { if (!s1 && tab !== 'findings') dispatch('INSPECT', SRC[tab]); if (hands && tab === 'audit') dispatch('INSPECT', 'sec.trace'); }, [tab, s1]); // eslint-disable-line react-hooks/exhaustive-deps
  // re-read when delayed records land
  const pendingHere = v.pending.filter((p) => tab !== 'findings' && p.source === SRC[tab]);
  useEffect(() => {
    if (pendingHere.some((p) => v.clock >= p.availableAt) && tab !== 'findings') dispatch('INSPECT', SRC[tab]);
  }, [Math.floor(v.clock / 5)]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = (src: SourceId) => v.evidence.filter((e) => e.source === src).length;
  // Hands-on: a screen appears in the row only once the case has reached it.
  const reached = (id: Tab) => id === 'queue' || id === tab || id === handsTab
    || (id === 'identity' && (!!v.callback || v.account.sessionsRevoked || v.account.authMethodRemoved))
    || (id === 'audit' && (!!v.correlation || v.inboxRuleRemoved))
    || (id === 'mail' && v.lurePurged);
  const tabs: Array<[Tab, string]> = hands
    ? ([['queue', 'Report'], ['identity', 'Sign-ins'], ['audit', 'Audit'], ['mail', 'Mail'], ['findings', 'Incident ticket']] as Array<[Tab, string]>).filter(([id]) => reached(id))
    : [['queue', 'Queue'], ['mail', 'Mail records'], ['identity', 'Sign-ins'], ['audit', 'Audit'], ['trace', 'Trace'], ['findings', 'Findings & close']];
  const next = hands ? handsTab : nextTarget(v);
  const tabName = (t: Tab) => tabs.find((x) => x[0] === t)?.[1] ?? t;
  const L = v.stage1;
  const nb = (() => {
    if (s1) {
      if (L.reported) return { text: 'A staff member reported a suspicious payroll email. Press "Open a case" in the queue.' };
      if (v.mode === 'coop' && L.practiceReported && !L.practiceAcked) return { text: 'Rin reported the practice message. Press "Thank and close" so they know reporting works.' };
      return { text: 'Nothing to do yet. Reports from staff will appear in this queue.', idle: true };
    }
    if (deskTab === 'identity' && tab === 'identity') return { text: 'Lock the account: **remove their phone**, sign out every session, then reset the password.' };
    if (deskTab === 'mail' && tab === 'mail') return { text: 'Take the scam email out of **all 7 inboxes**.' };
    if (hands) {
      if (handsTab && handsTab !== tab) return { text: `Next: the **${tabName(handsTab)}** screen.`, action: `Open ${tabName(handsTab)}`, onAction: () => setTab(handsTab) };
      if (tab === 'queue') return { text: `This is what ${v.subjectInfo.first} reported.`, idle: true };
      if (tab === 'identity' && handsTab === 'identity') return { text: ranKnown(v) === false ? `One sign-in was flagged. **Call ${v.subjectInfo.first} back** and ask if it was them.` : `Someone else can sign in as **${v.subjectInfo.first}**. Lock them out.` };
      if (tab === 'audit' && handsTab === 'audit') return { text: v.correlation ? 'This is what the attacker **left behind** in the mailbox.' : 'Pick the **asset tag you read on the tower**.' };
      if (tab === 'mail' && handsTab === 'mail') return { text: 'The scam email is still in **7 inboxes**. Remove it from all of them.' };
      if (tab === 'findings') return { text: 'The work is done. **Record it**: an incident nobody wrote down never happened.' };
      return { text: 'Nothing left to do on this screen.', idle: true };
    }
    if (next === 'case') return { text: 'Pin the records that show how this started. Open the case file.', action: 'Open case file', onAction: () => useGame.getState().set({ caseOpen: true }) };
    if (v.tutorial.active && v.tutorial.current?.id === 'identify' && tab === 'queue') return ['rin', 'amina', 'daniel'].every((p) => v.interviewed.includes(p))
      ? { text: 'You have heard everyone. Name who opened it and where it came from, at the top of the Queue.' }
      : { text: `Interview everyone first: ${['rin', 'amina', 'daniel'].filter((p) => !v.interviewed.includes(p)).map((p) => p[0].toUpperCase() + p.slice(1)).join(', ')} still to talk to.`, idle: true };
    if (next === 'findings' && tab === 'findings') return { text: 'The endpoint record says the file was blocked. Record that finding below. There is no PC to isolate.' };
    if (next && next !== tab) return { text: next === 'findings' ? 'The file never ran, so nothing needs isolating. Record that in Findings.' : next === 'audit' ? 'Filter the Audit tab by the PC\'s asset tag.' : next === 'mail' ? 'Read the report below, then open Mail records to see what was delivered.' : 'Read the report in the Queue.', action: `Go to ${tabs.find(([id]) => id === next)?.[1]}`, onAction: () => setTab(next) };
    if (next === 'audit') return { text: 'Choose the asset tag you read on the tower, then press "Apply filter".' };
    if (next === 'mail' || next === 'queue') return { text: 'Read the records on this tab. Each says what it proves and what it does not.' };
    return { text: 'Read each tab, pin what matters (C), then finish in "Findings & close".', idle: true };
  })();
  // Guided solo lessons get the one-question-at-a-time desk; the full desk stays one click away.
  if (!s1 && !full && v.mode !== 'coop' && v.role !== 'employee') return <Coach onFull={() => setFull(true)} />;
  return (
    <Sheet paper title={hands ? `Security desk · ${tabName(tab)}` : 'Security desk'} sub={hands ? undefined : `IT Security · ${s1 ? 'on call' : fmt(v.clock)} · every action here is logged`} onClose={closePanel} size={hands ? undefined : 'wide'}
      right={hands ? undefined : <button className="btn small" onClick={() => useGame.getState().set({ caseOpen: true })}>Case file <kbd>C</kbd></button>}>
      <NextBar {...nb} />
      <div className="sr-soc">
        <div className="sr-soc-tabs" role="tablist" hidden={hands && tabs.length < 2}>
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={`sr-soc-tab ${tab === id ? 'on' : ''} ${next === id && tab !== id ? 'next' : ''} ${v.tutorial.active && !s1 && tab !== id && next !== id && id !== 'findings' && count(SRC[id as Exclude<Tab, 'findings'>]) === 0 ? 'later' : ''}`} onClick={() => setTab(id)} disabled={s1 && id !== 'queue'}>
              <span className="sr-soc-tab-l">{label}{id !== 'findings' && !s1 && !hands && count(SRC[id]) > 0 && <span className="sr-soc-n">{count(SRC[id])}</span>}</span>
              {!hands && <span className="sr-soc-tab-s">{TAB_SUB[id]}</span>}
              {next === id && tab !== id && <NextTag />}
            </button>
          ))}
        </div>
        <div className="sheet-body sr-soc-body">
          {s1 ? <Stage1Queue /> :
            tab === 'queue' ? (hands ? <div className="col"><EvidenceFrom sources={['sec.queue']} /></div> : <Queue />) :
            tab === 'mail' ? <MailTab hands={hands || deskTab === 'mail'} /> :
            tab === 'identity' ? <IdentityTab hands={hands || deskTab === 'identity'} /> :
            tab === 'audit' ? <AuditTab hands={hands} /> :
            tab === 'trace' ? <><div className="sr-soc-head"><h3>Message trace</h3><span className="sr-dim">Follows one message after it left a mailbox: where it went and when.</span></div><EvidenceFrom sources={['sec.trace']} /></> :
            hands ? <TicketCard /> : <Findings />}
        </div>
      </div>
    </Sheet>
  );
}

import { Coach } from '../Coach';

function Stage1Queue() {
  const v = useView();
  const L = v.stage1;
  const coop = v.mode === 'coop';
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  return (
    <div className="col">
      <div className="sr-soc-head"><h3>Incident queue</h3><span className="sr-dim">New reports from staff land here. Severity says how urgent; status says where it is up to.</span></div>
      <div className="sr-table-wrap">
        <table className="sr-table">
          <thead><tr><th>ID</th><th>Severity</th><th>Incident</th><th>Status</th><th>Assigned to</th><th>Reported</th><th aria-label="Action" /></tr></thead>
          <tbody>
            {!L.practiceReported && !L.reported && (
              <tr><td colSpan={7} className="sr-empty">No reports yet. Quiet so far. {coop && !L.welcomeCalled && 'Have you made the welcome call?'}</td></tr>
            )}
            {L.reported && (
              <>
                <tr className={step === 'lure' || !step ? 'sr-row-next' : ''}>
                  <td className="mono">INC-0402</td>
                  <td><span className="sr-sev med">Medium</span></td>
                  <td><b>Report · "Updated December payroll schedule: action needed"</b><div className="sr-dim small">From rin.hassan · suspected phishing</div></td>
                  <td>New</td>
                  <td className="sr-dim">Unassigned</td>
                  <td className="mono">{L.reportedAt ? fmt(L.reportedAt, false) : ''}</td>
                  <td><button className="btn primary small" onClick={() => { dispatch('BEGIN_STAGE2'); }}><NextTag />Open a case</button></td>
                </tr>
                <tr className="sr-detail"><td colSpan={7}>
                  <span className="sr-dim small">What the reporter told us</span>
                  <div className="records">{L.reportFacts.length ? `${L.reportFacts.length} detail(s) ticked${L.reportNote ? `\nnote: "${L.reportNote}"` : ''}` : '(no details given)'}</div>
                </td></tr>
              </>
            )}
            {L.practiceReported && (
              <tr>
                <td className="mono">INC-0401</td>
                <td><span className="sr-sev info">Info</span></td>
                <td><b>Report · "Practice: report this test message"</b><div className="sr-dim small">From rin.hassan · practice message</div></td>
                <td>{coop ? (L.practiceAcked ? 'Closed' : 'New') : 'Closed'}</td>
                <td className="sr-dim">{coop ? 'You' : 'Auto-closed'}</td>
                <td className="sr-dim">today</td>
                <td>{coop ? <button className="btn small primary" disabled={L.practiceAcked} onClick={() => dispatch('ACK_PRACTICE')}>{step === 'practice' && !L.practiceAcked && <NextTag />}{L.practiceAcked ? 'Thanked and closed' : 'Thank and close'}</button> : <span className="muted small">closed</span>}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const SEV: Record<string, [string, string]> = { consequence: ['High', 'high'], report: ['Medium', 'med'], scheduled: ['Info', 'info'] };

const SOURCES: Array<[string, string]> = [
  ['payroll-email', 'The payroll schedule email (merbau-payrol1.example)'],
  ['usb', 'A USB stick plugged into a PC'],
  ['release', "Daniel's website release"],
  ['phone', 'A phone call pretending to be IT'],
];

/** Spot: name who opened it and where it came from, from interviews and records. */
function IdentifyCard() {
  const v = useView();
  const [who, setWho] = useState('');
  const [src, setSrc] = useState('');
  const [msg, setMsg] = useState('');
  // Shown at the right moment: in guided play only once the lesson reaches "who opened it?".
  if (v.identified || (v.tutorial.active && v.tutorial.current?.id !== 'identify')) return null;
  const talked = (p: string) => v.interviewed.includes(p);
  const people: Array<[string, string]> = [['rin', 'Rin Hassan'], ['amina', 'Amina Rahman'], ['daniel', 'Daniel Wong']];
  const submit = () => {
    void useGame.getState().dispatch('IDENTIFY', who, src).then((r) => setMsg(r.ok ? '' : (r.message ?? '').replace(/^!/, '')));
  };
  return (
    <div className="card sr-action sr-identify">
      <b>Who opened it, and where did it come from?</b>
      <p className="small muted">Interviewed so far: {people.filter(([p]) => talked(p)).map(([, n]) => n.split(' ')[0]).join(', ') || 'nobody yet'}. Mail records also show who extracted the attachment.</p>
      <div className="sr-id-row"><span className="small">Who opened it</span>
        {people.map(([p, n]) => <button key={p} className={`btn small ${who === p ? 'primary' : ''}`} onClick={() => { setWho(p); setMsg(''); }}>{n}</button>)}
      </div>
      <div className="sr-id-row"><span className="small">Where it came from</span>
        {SOURCES.map(([id, label]) => <button key={id} className={`btn small ${src === id ? 'primary' : ''}`} onClick={() => { setSrc(id); setMsg(''); }}>{label}</button>)}
      </div>
      <div className="row"><button className="btn primary" disabled={!who || !src} onClick={submit}>Confirm</button>{msg && <span className="small amber">{msg}</span>}</div>
    </div>
  );
}

function Queue() {
  const v = useView();
  const evs = [...v.events].reverse();
  const L = v.stage1;
  const read = v.evidence.length;
  return (
    <div className="col">
      <IdentifyCard />
      <div className="sr-inc">
        <div>
          <span className="sr-dim small">Incident INC-0402</span>
          <h3>{v.identified ? `Payroll scam email opened by ${v.subjectInfo.first}` : 'Payroll scam email: who opened it?'}</h3>
        </div>
        <dl className="sr-inc-meta">
          <div><dt>Severity</dt><dd><span className="sr-sev med">Medium</span></dd></div>
          <div><dt>Status</dt><dd>{v.stage === 'debrief' ? 'Resolved' : 'In progress'}</dd></div>
          <div><dt>Assigned to</dt><dd>You (on call)</dd></div>
          <div><dt>Opened</dt><dd className="mono">{L.reportedAt ? fmt(L.reportedAt, false) : 'today'}</dd></div>
          <div><dt>Records read</dt><dd>{read}</dd></div>
        </dl>
      </div>
      <EvidenceFrom sources={['sec.queue']} />
      <div className="sr-soc-head"><h3>Live events</h3><span className="sr-dim">Newest first. Each one says why it matters.</span></div>
      <div className="sr-table-wrap">
        <table className="sr-table">
          <thead><tr><th>Time</th><th>Severity</th><th>Event</th><th>Source</th></tr></thead>
          <tbody>
            {evs.length === 0 && <tr><td colSpan={4} className="sr-empty">No live events yet.</td></tr>}
            {evs.map((e) => {
              const [sev, cls] = SEV[e.type] ?? ['Info', 'info'];
              return (
                <tr key={e.id}>
                  <td className="mono">{fmt(e.at, false)}</td>
                  <td><span className={`sr-sev ${cls}`}>{sev}</span></td>
                  <td><b>{e.title}</b><p className="small">{e.detail}</p><p className="small sr-dim">{e.why}</p></td>
                  <td className="sr-dim small">{e.source}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The records of a tab, folded under the task when a lesson opens the desk on that task. */
function Records({ fold, children }: { fold: boolean; children: ReactNode }) {
  return fold ? <details className="sr-more"><summary>The records behind this</summary>{children}</details> : <>{children}</>;
}

/** `hands`: a lesson sent the player here to do the task, so the task comes first and the records fold away. */
function MailTab({ hands }: { hands: boolean }) {
  const task = <div className="card sr-action"><PurgeInboxes /></div>;
  return (
    <div className="col">
      {hands ? task : <div className="sr-soc-head"><h3>Mail records</h3><span className="sr-dim">The mail system's own log: who sent what, to whom, and whether it was delivered.</span></div>}
      <Records fold={hands}><EvidenceFrom sources={['sec.mail']} /></Records>
      {!hands && task}
    </div>
  );
}

function IdentityTab({ hands }: { hands: boolean }) {
  const v = useView();
  const a = v.account;
  const u = v.subjectInfo.user;
  const lockout = <div className="card sr-action"><AccountLockout /></div>;
  const callback = <div className="card sr-action"><CallbackPhone /></div>;
  return (
    <div className="col">
      {hands ? (ranKnown(v) === false ? callback : lockout) : <div className="sr-soc-head"><h3>Sign-ins for {u}</h3><span className="sr-dim">Identity log: every time this account signed in, from which device and network. A "risk" flag means unusual, not proven bad.</span></div>}
      <Records fold={hands}><EvidenceFrom sources={['sec.identity']} /></Records>
      {!hands && <>{callback}{lockout}</>}
      <details className="sr-more">
        <summary>Last resort</summary>
        <div>
          {a.disabled
            ? <button className="btn" onClick={() => dispatch('ENABLE_ACCOUNT')}>Re-enable account</button>
            : <button className="btn danger" onClick={() => dispatch('DISABLE_ACCOUNT')}>Disable account<span className="sub">Locks out {v.subjectInfo.first} too</span></button>}
        </div>
      </details>
    </div>
  );
}

function AuditTab({ hands }: { hands?: boolean }) {
  const v = useView();
  const [dev, setDev] = useState('');
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const filterNext = (step === 'trace' || step === 'link' || step === 'h-audit') && !v.correlation;
  if (hands) return (
    <div className="col">
      {!v.correlation ? (
        <div className="card sr-action sr-focus">
          <b>Which PC is this about?</b>
          <div className="row">
            {['UA-1147', 'UA-1174', 'UA-1417', 'UA-1190'].map((a) => (
              <button key={a} className="btn mono" onClick={() => { setDev(a); dispatch('CORRELATE_DEVICE', undefined, a); }}>{a}</button>
            ))}
          </div>
          {dev && <p className="small amber" role="status">Nothing for {dev}. Read the tag on the tower again, digit by digit.</p>}
        </div>
      ) : v.inboxRuleVisible ? (
        <div className={`card sr-action ${v.inboxRuleRemoved ? '' : 'sr-focus'}`}>
          <b>Inbox rule "RSS", made by the attacker</b>
          <p className="small muted">It hides every reply about <b>payroll</b> from {v.subjectInfo.first}, so nobody notices.</p>
          <div><button className="btn warn" disabled={v.inboxRuleRemoved} onClick={() => dispatch('REMOVE_INBOX_RULE')}>{v.inboxRuleRemoved ? 'Rule removed' : 'Remove the rule'}</button></div>
        </div>
      ) : <p className="small muted">{ranKnown(v) === false ? 'Nothing was changed inside this mailbox.' : 'The audit log is loading.'}</p>}
      {v.correlation && <Records fold><EvidenceFrom sources={['sec.audit', 'sec.trace']} /></Records>}
    </div>
  );
  return (
    <div className="col">
      <div className="sr-soc-head"><h3>Mailbox audit</h3><span className="sr-dim">A record of changes made inside a mailbox (rules, sent mail) and which PC or session made them.</span></div>
      <div className={`card sr-action ${filterNext ? 'sr-focus' : ''}`}>
        <b>Filter the audit by device</b>
        <p className="small muted">Link the PC to the account. Use the asset tag on the affected tower. Several tags on this floor look alike.</p>
        <div className="row">
          <span className="small muted">{filterNext && <NextTag />}Pick the tag you read:</span>
          {['UA-1147', 'UA-1174', 'UA-1417', 'UA-1190'].map((a) => (
            <button key={a} className={`btn small mono ${v.correlation?.device === a ? 'primary' : ''}`} disabled={v.correlation?.device === a} onClick={() => { setDev(a); dispatch('CORRELATE_DEVICE', undefined, a); }}>{a}</button>
          ))}
          {v.correlation && <span className="good small">Linked: {v.correlation.device}</span>}
        </div>
      </div>
      <EvidenceFrom sources={['sec.audit']} />
      {v.inboxRuleVisible && (
        <div className="card sr-action">
          <b>Inbox rule "RSS"</b>
          <p className="small muted">Created by session S-7Q2. Hides mail containing "payroll" or "form" from the owner.</p>
          <div><button className="btn warn" disabled={v.inboxRuleRemoved} onClick={() => dispatch('REMOVE_INBOX_RULE')}>{v.inboxRuleRemoved ? 'Rule removed' : 'Remove the rule and restore hidden mail'}</button></div>
        </div>
      )}
    </div>
  );
}

const SENTENCES: Array<{ k: 'endpoint' | 'account' | 'outbound'; pre: string; opts: Array<[string, string]>; post: string }> = [
  { k: 'endpoint', pre: 'On the affected PC, the attachment', opts: [['blocked', 'was blocked before it ran'], ['executed', 'ran']], post: '.' },
  { k: 'account', pre: 'The account was', opts: [['legitimate', 'used only by its owner'], ['compromised', 'used by an attacker session'], ['verifying', 'suspected, still verifying']], post: '.' },
  { k: 'outbound', pre: "The message Hui Min received", opts: [['legitimate', 'was the genuine claims form'], ['attacker', 'came from the attacker session']], post: '.' },
];

/** Deduction sentences: a closed vocabulary, so a finding is a claim the evidence must support. */
function Findings() {
  const v = useView();
  const [confirm, setConfirm] = useState(false);
  const known = v.evidence.length;
  return (
    <div className="col">
      <div className="sr-soc-head"><h3>Findings & close</h3><span className="sr-dim">Write down only what your records show. Then file the case to end the shift.</span></div>
      <div className="card">
        <b>What the evidence supports</b>
        <p className="small muted">Complete each sentence. Leave a finding open if the evidence isn't in yet. "Suspected, still verifying" is an honest answer.</p>
        {SENTENCES.map((s) => (
          <div key={s.k} className="row" style={{ fontSize: '1.05em' }}>
            <span>{s.pre}</span>
            <select value={v.assessments[s.k]} onChange={(e) => dispatch('ASSESS', s.k, e.target.value)} style={{ width: 'auto', minWidth: 260 }}>
              <option value="unknown">… not decided</option>
              {s.opts.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
            <span>{s.post}</span>
          </div>
        ))}
      </div>
      <div className="card">
        <b>Before you file</b>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
          <li>{known} record{known === 1 ? '' : 's'} read · {v.pins.length} pinned</li>
          <li>{v.subjectInfo.first} {v.employees[v.subject]?.canWork ? 'can work' : 'cannot work right now'}</li>
          <li>Payroll: {v.payroll === 'submitted' ? 'submitted' : v.payroll === 'missed' ? 'missed the cut-off' : `${Math.round(v.employees.amina?.progress ?? 0)}%`}</li>
          <li>Backup: {v.backup.status}</li>
          <li>Daniel's request: {v.release === 'waiting' ? 'no answer yet' : v.release}</li>
        </ul>
        {!confirm
          ? <div><button className="btn primary" onClick={() => setConfirm(true)}>File the case</button></div>
          : <div className="row"><span>Filing ends the shift. First, write the incident ticket.</span><button className="btn primary" onClick={() => { useGame.getState().closePanel(); useGame.getState().set({ ticketOpen: true }); }}>Write the ticket</button><button className="btn ghost" onClick={() => setConfirm(false)}>Not yet</button></div>}
      </div>
    </div>
  );
}

/** Hands-on lessons end by recording the incident: one card that opens the ticket. */
function TicketCard() {
  const v = useView();
  const working = v.employees[v.subject]?.canWork;
  return (
    <div className="col">
      <div className="card sr-action">
        <b>Write the incident ticket</b>
        <p className="small muted">Who, which PC, what happened, and what you did about it. It is checked against the records and your own actions, then the case is filed.</p>
        {!working && <p className="small">{v.subjectInfo.first} still cannot work. You can file now, but the ticket will say so.</p>}
        <div><button className="btn primary" onClick={() => { useGame.getState().closePanel(); useGame.getState().set({ ticketOpen: true }); }}>Write the ticket</button></div>
      </div>
    </div>
  );
}
