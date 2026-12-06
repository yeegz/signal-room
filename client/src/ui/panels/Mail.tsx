import '../../panels.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { INBOX_NOISE, LURE, POLICY, REPORT_FACTS } from '@shared/scenario/payrollFriday';
import { fmt } from '@shared/time';
import { closePanel, dispatch, EvidenceFrom, Rich, Sheet, useSeat, useView } from '../common';
import { useGame } from '../../store';
import { sfx } from '../../audio';
import { nextTarget } from '../HUD';
import { currentObjective } from '../guideText';

type MailId = 'lure' | 'm-welcome' | 'm-practice' | 'm-claims' | 'm-backup' | 'sent';
type Folder = 'inbox' | 'reported';

/** Full sender addresses for the ordinary mail (presentation only). */
const ADDR: Record<string, string> = {
  'm-welcome': 'amina.rahman@merbau.example',
  'm-practice': 'it-helpdesk@merbau.example',
  'm-claims': 'tan.huimin@merbau.example',
  'm-backup': 'backup-scheduler@merbau.example',
};
const ME = 'rin.hassan@merbau.example';
const isExternal = (addr: string) => !addr.endsWith('@merbau.example');
const initials = (name: string) => name.replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** The one obvious next action, in plain words, at the top of a panel. */
export function NextBar({ text, action, onAction, idle }: { text: ReactNode; action?: string; onAction?: () => void; idle?: boolean }) {
  const view = useGame((s) => s.view);
  const focus = useGame((s) => s.focus);
  // Nothing left to do in this panel: say what the lesson needs next and take the player there,
  // so nobody is left reading records with no idea where to go.
  const t = view && view.stage !== 'debrief' && (idle || !action) ? nextTarget(view) : undefined;
  let go = false;
  if (t && t.id !== focus && !idle && view) { go = true; text = currentObjective(view).task; action = `Take me there · ${t.label}`; onAction = () => { closePanel(); setTimeout(() => t.go(), 60); }; }
  if (idle && view && view.stage !== 'debrief') {
    if (t && t.id !== focus) {
      const o = currentObjective(view);
      return (
        <div className="sr-nextbar" role="status">
          <p><Rich text={o.task} /></p>
          <button className="btn small" onClick={() => { closePanel(); setTimeout(() => t.go(), 60); }}>Take me there · {t.label}</button>
        </div>
      );
    }
  }
  return (
    <div className={`sr-nextbar ${idle ? 'idle' : ''}`} role="status">
      <p><Rich text={text} /></p>
      {/* "take me there" is a way out, not the job here: it never competes with the pop-up's own main button */}
      {action && <button className={`btn small ${go ? '' : 'primary'}`} onClick={onAction}>{action}</button>}
    </div>
  );
}

/** A small label that marks the one action the current step wants. */
export function NextTag() {
  return <span className="sr-next">Next step</span>;
}

export function MailPanel() {
  const v = useView();
  const seat = useSeat();
  const L = v.stage1;
  const s1 = v.stage === 'stage1';
  const lureHere = L.claimsSent || !s1;
  const [sel, setSel] = useState<MailId>(lureHere && !L.reported && !L.opened ? 'lure' : L.claimsSent ? 'm-backup' : L.practiceReported ? 'm-claims' : 'm-practice');
  const [reporting, setReporting] = useState<false | 'practice' | 'lure'>(false);
  const [showSender, setShowSender] = useState(false);
  const [dirOpen, setDirOpen] = useState(false);
  const [folder, setFolder] = useState<Folder>('inbox');

  // Which message the current step is about (tutorial first, then plain game state).
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const want = step ?? (!L.practiceReported ? 'practice' : !L.claimsSent ? 'work' : 'lure');
  const next: MailId | undefined = !s1 ? undefined
    : want === 'practice' && !L.practiceReported ? 'm-practice'
    : want === 'work' && !L.claimsSent ? 'm-claims'
    : want === 'lure' && lureHere && !L.reported && !L.ignored ? 'lure'
    : undefined;

  const rows: Array<{ id: MailId; from: string; subject: string; time: string; preview: string; unread?: boolean }> = [];
  if (lureHere) rows.push({ id: 'lure', from: LURE.fromDisplay, subject: LURE.subject, time: LURE.time, preview: LURE.body[1], unread: !L.lureSeenAt });
  rows.push(
    { id: 'm-claims', from: 'Tan Hui Min (HR)', subject: 'Claims form for December?', time: '16:26', preview: noise('m-claims'), unread: !L.claimsSent },
    { id: 'm-practice', from: 'IT Helpdesk', subject: 'Practice: report this test message', time: '16:20', preview: noise('m-practice'), unread: !L.practiceReported },
    { id: 'm-welcome', from: 'Amina Rahman', subject: 'Welcome to Payroll!', time: '16:02', preview: noise('m-welcome') },
    { id: 'm-backup', from: 'Backup scheduler', subject: 'BKP-FRI-1644 runs at 16:44 today', time: '15:00', preview: noise('m-backup') },
  );
  // Count only reports the player actually sent (skipping the first steps marks the practice done without a report).
  const practiceSent = v.history.some((h) => h.actionType === 'SUBMIT_REPORT' && /practice/i.test(h.text));
  const reportedIds: MailId[] = [...(L.reported ? ['lure' as const] : []), ...(practiceSent ? ['m-practice' as const] : [])];
  const shown = folder === 'reported' ? rows.filter((r) => reportedIds.includes(r.id)) : rows;
  const unread = rows.filter((r) => r.unread).length;

  const pick = (id: MailId) => {
    setSel(id); setReporting(false); setShowSender(false); setDirOpen(false);
    sfx('ui-select', { volume: 0.3 });
    if (id === 'lure' && s1) dispatch('OPEN_MAIL', 'lure');
    if (id === 'sent' && seat === 'employee') dispatch('CHECK_SENT');
  };

  const nb = (() => {
    if (!s1) return seat === 'employee'
      ? { text: 'Tell your IT partner what you see here. Use the buttons under "Your part now".' }
      : { text: 'This message has been reported. Read anything you like, then close Mail.', idle: true };
    if (reporting) return { text: reporting === 'practice' ? 'Press **Send report**. That is all a report needs.' : L.opened ? 'Tick only what is true. **You opened it, so say so**: that changes what IT checks first.' : 'Tick only what is true, then press **Send report to IT**.' };
    if (next === 'm-practice') return sel === 'm-practice'
      ? { text: 'Report this practice message. Press "Report to IT" at the top of the message.', action: 'Report to IT', onAction: () => setReporting('practice') }
      : { text: 'Open the practice message from IT Helpdesk and report it.', action: 'Open it', onAction: () => { setFolder('inbox'); pick('m-practice'); } };
    if (next === 'm-claims') return sel === 'm-claims'
      ? { text: 'Hui Min needs the claims form. Press "Send claims form" below the message.' }
      : { text: 'Open the message from Tan Hui Min and send her the claims form.', action: 'Open it', onAction: () => { setFolder('inbox'); pick('m-claims'); } };
    if (next === 'lure') return sel === 'lure'
      ? (showSender || L.viewedSender
        ? { text: 'payroll-notice@merbau-payrol1.example: a lookalike with a 1 in place of the l. That is not Merbau. Now choose under "What will you do?".' }
        : { text: 'Check who really sent this email: press "Show full address" next to the sender.' })
      : { text: 'A new payroll email arrived. Open it and check who really sent it.', action: 'Open it', onAction: () => { setFolder('inbox'); pick('lure'); } };
    if (L.reported || L.ignored) return { text: v.mode === 'coop' ? 'Stay near your desk. Your IT partner takes it from here.' : 'Press "Continue to Lesson 2: respond as IT" in the message.' };
    return { text: 'Nothing to do in Mail right now. Close it and follow the task at the top left.', idle: true };
  })();

  return (
    <Sheet paper title="Mail" sub={`${ME} · ${s1 ? 'Friday afternoon' : fmt(v.clock)}`} onClose={closePanel} size="wide">
      <NextBar {...nb} />
      <div className="sr-mail sr-light">
        <nav className="sr-rail" aria-label="Folders">
          <div className="sr-acct"><span className="sr-avatar sm">RH</span><span><b>Rin Hassan</b><span className="sr-dim">Payroll</span></span></div>
          <button className={`sr-folder ${folder === 'inbox' && sel !== 'sent' ? 'on' : ''}`} onClick={() => { setFolder('inbox'); if (sel === 'sent') pick(rows[0].id); }}>
            <span>Inbox</span>{unread > 0 && <span className="sr-count">{unread}</span>}
          </button>
          <button className={`sr-folder ${sel === 'sent' ? 'on' : ''}`} disabled={s1} title={s1 ? 'Opens later in the shift' : undefined} onClick={() => pick('sent')}>
            <span>Sent</span>
          </button>
          <button className={`sr-folder ${folder === 'reported' && sel !== 'sent' ? 'on' : ''}`} onClick={() => setFolder('reported')}>
            <span>Reported</span>{reportedIds.length > 0 && <span className="sr-count quiet">{reportedIds.length}</span>}
          </button>
          <p className="sr-railnote">{POLICY.reportRoute}</p>
        </nav>

        <div className="sr-mlist" role="list">
          <div className="sr-mlist-head">{folder === 'reported' ? 'Reported to IT' : 'Inbox'}<span className="sr-dim">{shown.length} message{shown.length === 1 ? '' : 's'}</span></div>
          {shown.length === 0 && <p className="sr-empty">Nothing reported yet. Messages you send to IT appear here.</p>}
          {shown.map((r) => (
            <button key={r.id} role="listitem" className={`sr-mrow ${sel === r.id ? 'on' : ''} ${r.unread ? 'unread' : ''} ${next === r.id ? 'next' : ''}`} onClick={() => pick(r.id)}>
              <span className="sr-avatar">{initials(r.from)}</span>
              <span className="sr-mrow-text">
                <span className="sr-mrow-top"><span className="sr-mrow-from">{r.from}</span><span className="sr-mrow-time">{r.time}</span></span>
                <span className="sr-mrow-subj">{r.subject}</span>
                <span className="sr-mrow-prev">{r.preview}</span>
                {next === r.id && <NextTag />}
              </span>
            </button>
          ))}
        </div>

        <div className="sr-read">
          {reporting ? <ReportForm kind={reporting} onDone={() => setReporting(false)} /> :
            sel === 'lure' ? <LureView showSender={showSender} setShowSender={setShowSender} dirOpen={dirOpen} setDirOpen={setDirOpen} onReport={() => setReporting('lure')} /> :
            sel === 'sent' ? <SentView /> :
            <NoiseView id={sel} next={next === sel} onReport={() => setReporting('practice')} />}
          {!s1 && seat === 'employee' && <Stage2Employee />}
        </div>
      </div>
    </Sheet>
  );
}

const noise = (id: MailId) => INBOX_NOISE.find((x) => x.id === id)?.body[0] ?? '';

/** Reading-pane header: subject, sender with full address, recipient and date. */
function ReadHead({ subject, name, addr, to, time, tools }: { subject: string; name: string; addr: ReactNode; to: string; time: string; tools?: ReactNode }) {
  return (
    <div className="sr-rhead">
      <div className="sr-cmd">{tools}</div>
      <h3>{subject}</h3>
      <div className="sr-from">
        <span className="sr-avatar lg">{initials(name)}</span>
        <div className="sr-from-text">
          <div><b>{name}</b> {addr}</div>
          <div className="sr-dim">To: {to}</div>
        </div>
        <div className="sr-dim sr-when">Fri {time}</div>
      </div>
    </div>
  );
}

function NoiseView({ id, next, onReport }: { id: MailId; next: boolean; onReport: () => void }) {
  const v = useView();
  const m = INBOX_NOISE.find((x) => x.id === id)!;
  const L = v.stage1;
  const claimsNext = next && id === 'm-claims';
  return (
    <div className="sr-msg">
      <ReadHead subject={m.subject} name={m.from} addr={<span className="sr-addr">&lt;{ADDR[id]}&gt;</span>} to={ME} time={m.time}
        tools={id === 'm-practice' && (
          <button className="btn small" disabled={L.practiceReported} onClick={onReport}>
            {L.practiceReported ? 'Reported' : 'Report to IT'}
          </button>
        )} />
      <div className="sr-body">{m.body.map((b) => <p key={b}>{b}</p>)}</div>
      <div className="row">
        {id === 'm-claims' && (
          <button className="btn primary" disabled={L.claimsSent || v.stage !== 'stage1' || !L.practiceReported} onClick={() => dispatch('SEND_CLAIMS')}>
            {claimsNext && <NextTag />}
            {L.claimsSent ? 'Claims form sent' : 'Send claims form'}
            <span className="sub">From the payroll portal, to tan.huimin@merbau.example</span>
          </button>
        )}
        {id === 'm-backup' && <p className="sr-help">Routine. An approved change, announced in advance. Not everything unusual-looking is a threat.</p>}
      </div>
      {id === 'm-claims' && !L.practiceReported && <p className="sr-help">Try the practice report first.</p>}
    </div>
  );
}

function LureView(p: { showSender: boolean; setShowSender: (b: boolean) => void; dirOpen: boolean; setDirOpen: (b: boolean) => void; onReport: () => void }) {
  const v = useView();
  const L = v.stage1;
  const s1 = v.stage === 'stage1';
  const [reverify, setReverify] = useState(false);
  const decided = L.reported || L.ignored;
  const open = () => {
    dispatch('OPEN_ATTACHMENT').then(() => {
      const after = useGame.getState().view!;
      if (after.stage1.reverifyShown) setReverify(true);
      else useGame.getState().toast('Merbau Security: "This file was blocked and moved to quarantine." The attachment vanished.', 'warn');
    });
  };
  const ext = LURE.attachment.split('.').pop()!.toUpperCase();
  return (
    <div className="sr-msg">
      <ReadHead subject={LURE.subject} name={LURE.fromDisplay} to="finance-staff@merbau.example" time={LURE.time}
        addr={p.showSender ? <span className="sr-addr warnaddr">&lt;payroll-notice@merbau-payrol1.example&gt;</span> : (
          <button className="btn small ghost sr-reveal" disabled={!s1} onClick={() => { p.setShowSender(true); dispatch('VIEW_SENDER'); }}>Show full address</button>
        )}
        tools={L.reported ? <button className="btn small" disabled>Reported to IT</button> : undefined} />
      {isExternal(LURE.replyTo) && (
        <div className="sr-banner" role="note">
          <b>Outside sender.</b> This message came from outside Merbau, and you don't often get email from this address. Check who really sent it before you open anything.
        </div>
      )}
      <div className="sr-body">
        {LURE.body.map((b) => <p key={b}>{b}</p>)}
        <div className="sr-attach">
          <span className="sr-file-ext">{ext}</span>
          <span><b>{LURE.attachment}</b><span className="sr-dim">14 KB · attachment</span></span>
        </div>
      </div>
      {s1 && !decided && (
        <>
          <div className="sr-actions">
            <div className="sr-decide">
              <h4>What will you do?</h4>
            </div>
            <div className="grid2">
              <button className="btn primary" onClick={p.onReport}>Report<span className="sub">Send it to IT with what you noticed</span></button>
              <button className="btn" onClick={() => p.setDirOpen(!p.dirOpen)}>Check with the Payroll Office<span className="sub">Call them using the staff directory</span></button>
              <button className="btn" disabled={L.opened} onClick={open}>Open the attachment<span className="sub">{LURE.attachment}</span></button>
            </div>
          </div>
          <details className="sr-more">
            <summary>Other things people do</summary>
            <div className="grid2">
              <button className="btn" onClick={() => dispatch('CALL_NUMBER_IN_EMAIL')}>Call the hotline in the email<span className="sub">+60 3-0000 0000</span></button>
              <button className="btn" onClick={() => dispatch('REPLY_TO_SENDER')}>Reply and ask if it is real</button>
              <button className="btn ghost" disabled={!L.claimsSent} onClick={() => { dispatch('BEGIN_STAGE2'); closePanel(); }}>Ignore it and carry on<span className="sub">Delete nothing, tell nobody</span></button>
            </div>
          </details>
          {p.dirOpen && (
            <div className="card tight">
              <b>Staff directory</b>
              <p className="sr-dim small">Numbers from the directory are safe. Numbers in an email may not be.</p>
              {POLICY.directory.map((d) => (
                <div className="row sr-dirrow" key={d.id}>
                  <span>{d.name} <span className="sr-dim">· ext. {d.ext}</span></span>
                  <button className="btn small" onClick={() => dispatch('CALL_DIRECTORY', d.id)}>Call</button>
                </div>
              ))}
            </div>
          )}
          <PhoneLine />
        </>
      )}
      {reverify && !L.typedPassword && L.reverifyShown && !decided && <ReverifyWindow onClose={() => setReverify(false)} />}
      {decided && <AfterReport />}
      {!s1 && <p className="sr-help">This message has been reported{v.lurePurged ? ' and IT removed it from every inbox' : ''}.</p>}
    </div>
  );
}

function PhoneLine() {
  const v = useView();
  if (!v.phone.offHook || !v.phone.transcript) return null;
  return (
    <div className="card tight">
      <b>On the phone</b>
      {v.phone.transcript.map((l) => <p key={l}>{l}</p>)}
      <div><button className="btn small" onClick={() => dispatch('PHONE_HANGUP')}>Hang up</button></div>
    </div>
  );
}

/** The fake "re-verify" window (variant B). It never takes real input: the choice is the lesson. */
function ReverifyWindow({ onClose }: { onClose: () => void }) {
  return (
    <div className="sr-popup" role="dialog" aria-label="Sign-in window">
      <div className="sr-popup-bar"><span className="mono">login.merbau-payrol1.example/verify</span></div>
      <div className="sr-popup-body">
        <b>Merbau sign-in · Session expired</b>
        <p>Your session has expired. Re-verify your Merbau login to view <i>Dec_Payroll_Update</i>.</p>
        <div className="sr-fakefield"><span className="sr-dim">Email</span><span>rin.hassan@merbau.example</span></div>
        <div className="sr-fakefield"><span className="sr-dim">Password</span><span>••••••••••</span></div>
      </div>
      <p className="sr-help warn">The address bar is not merbau.example. A real file never asks you to sign in again to open it.</p>
      <div className="row">
        <button className="btn" onClick={() => { dispatch('REVERIFY_SUBMIT'); onClose(); }}>Type my password and continue</button>
        <button className="btn primary" onClick={() => { dispatch('REVERIFY_CLOSE'); onClose(); }}>Close this window</button>
      </div>
    </div>
  );
}

/** What the player's report got right (and wrong), from what they actually ticked and did. */
function reportFeedback(L: ReturnType<typeof useView>['stage1']): Array<{ ok: boolean; text: string }> {
  const f = L.reportFacts ?? [];
  const out: Array<{ ok: boolean; text: string }> = [];
  if (f.includes('lookalike')) out.push({ ok: true, text: 'You spotted the fake address: **merbau-payrol1** ends in the digit one, not an l.' });
  if (L.opened && f.includes('opened')) out.push({ ok: true, text: 'You said you **opened the attachment**, so IT checks your PC first.' });
  if (L.opened && !f.includes('opened')) out.push({ ok: false, text: 'You opened the attachment but **did not say so**. That one fact changes what IT checks first.' });
  if (!L.opened && f.includes('not-opened')) out.push({ ok: true, text: 'You said you **did not open it**. That tells IT nothing ran.' });
  if (L.typedPassword && f.includes('typed')) out.push({ ok: true, text: 'You said you **typed your password**, so IT knows to reset it.' });
  if (L.typedPassword && !f.includes('typed')) out.push({ ok: false, text: 'You typed your password but **did not say so**. IT needs that to reset it in time.' });
  if (f.includes('from-payroll')) out.push({ ok: false, text: 'One tick was wrong: it did **not** come from the real Payroll Office.' });
  return out;
}

function AfterReport() {
  const v = useView();
  const coop = v.mode === 'coop';
  const L = v.stage1;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const fb = L.reported ? reportFeedback(L) : [];
  return (
    <div className="card coach sr-actions sr-after" ref={ref}>
      <p className="sr-after-head"><Rich text={L.reported ? (L.opened ? '**Reported.** Clicked, then reported: that is the right move.' : '**Reported.** IT now has the details.') : 'You carried on **without reporting**.'} /></p>
      {fb.length > 0 && <ul className="sr-feedback">{fb.map((x) => <li key={x.text} className={x.ok ? 'ok' : 'bad'}><Rich text={x.text} /></li>)}</ul>}
      <p>{L.reported
        ? (L.opened ? 'Reporting quickly after a mistake is what limits the damage. IT now knows when, and what you saw.' : 'The report itself is the useful part.')
        : 'Nobody in IT knows about this email yet.'}</p>
      {coop
        ? <p className="muted">Your IT partner will open the case. Stay near your desk: they may need your asset tag or call you back.</p>
        : <div><button className="btn primary" onClick={() => { dispatch('BEGIN_STAGE2'); closePanel(); }}><NextTag />Continue to Lesson 2: respond as IT</button></div>}
    </div>
  );
}

function ReportForm({ kind, onDone }: { kind: 'practice' | 'lure'; onDone: () => void }) {
  const v = useView();
  const [facts, setFacts] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const toggle = (id: string) => setFacts((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  if (kind === 'practice') {
    return (
      <div className="sr-report">
        <h3>Report a message to IT</h3>
        <div className="sr-reporting"><span className="sr-dim">You are reporting</span><b>Practice: report this test message</b><span className="sr-dim">from it-helpdesk@merbau.example</span></div>
        <p>Reporting sends the message and your notes to IT security. Nothing happens to you, and nobody is in trouble for reporting.</p>
        <div className="row"><button className="btn primary" onClick={() => { dispatch('SUBMIT_REPORT', 'practice'); onDone(); }}><NextTag />Send report</button><button className="btn ghost" onClick={onDone}>Cancel</button></div>
      </div>
    );
  }
  return (
    <div className="sr-report">
      <h3>Report a message to IT</h3>
      <div className="sr-reporting"><span className="sr-dim">You are reporting</span><b>"{LURE.subject}"</b><span className="sr-dim">from {LURE.fromDisplay}</span></div>
      {(() => {
        // Show the facts that fit what happened first; the rest (and the free-text note) fold away.
        const op = v.stage1.opened;
        const firstIds = op ? ['lookalike', 'opened', 'reverify', 'typed'] : ['lookalike', 'not-opened', 'from-payroll'];
        const first = firstIds.map((id) => REPORT_FACTS.find((f) => f.id === id)!).filter(Boolean);
        const rest = REPORT_FACTS.filter((f) => !firstIds.includes(f.id));
        const row = (f: (typeof REPORT_FACTS)[number]) => (
          <label key={f.id} className="check"><input type="checkbox" checked={facts.includes(f.id)} onChange={() => toggle(f.id)} /><span>{f.text}</span></label>
        );
        return (
          <>
            {first.map(row)}
            <details className="sr-more">
              <summary>More details (optional)</summary>
              {rest.map(row)}
              <textarea rows={2} maxLength={280} placeholder="Anything else?" value={note} onChange={(e) => setNote(e.target.value)} />
            </details>
          </>
        );
      })()}
      <div className="row">
        <button className="btn primary" onClick={() => { dispatch('SUBMIT_REPORT', 'lure', note || undefined, facts); onDone(); }}><NextTag />Send report to IT</button>
        <button className="btn ghost" onClick={onDone}>Back</button>
      </div>
    </div>
  );
}

function SentView() {
  return (
    <div className="sr-msg">
      <div className="sr-rhead"><h3>Sent</h3><p className="sr-dim">Messages sent from {ME}</p></div>
      <EvidenceFrom sources={['subject.sent']} empty={<p className="sr-dim">Checking your Sent folder…</p>} />
    </div>
  );
}

/** Stage 2, co-op employee: verify locally, never administer. */
function Stage2Employee() {
  const v = useView();
  const subj = v.subjectInfo;
  const isRin = v.subject === 'rin';
  return (
    <div className="card coach">
      <b>Your part now</b>
      <p className="small">You can't see IT's screens. Tell your partner what you see here and at the desks.</p>
      <div className="row">
        {isRin && <button className="btn small" onClick={() => dispatch('INSPECT', 'self.memory')}>What do I remember?</button>}
        <button className="btn small" onClick={() => dispatch('CHECK_SENT')}>Check {isRin ? 'my' : `${subj.first}'s`} Sent folder</button>
        <button className="btn small" disabled={!!v.accessConfirmed} onClick={() => dispatch('CONFIRM_ACCESS')}>{v.accessConfirmed ? 'Access confirmed' : `Confirm ${isRin ? 'I' : subj.first} can work again`}</button>
      </div>
      <EvidenceFrom sources={['self.memory']} empty={<></>} />
    </div>
  );
}
