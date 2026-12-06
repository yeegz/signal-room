import '../../coach.css';
import '../../response.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LURE, POLICY } from '@shared/scenario/payrollFriday';
import { fmt } from '@shared/time';
import { chime, sfx } from '../../audio';
import { Rich, useView } from '../common';
import { useGame } from '../../store';

/* Hands-on response steps for the security desk: the account lockout, the inbox purge and the
 * trusted callback. Each one is handled, not pressed. Engine actions are unchanged. */

const act = (type: Parameters<ReturnType<typeof useGame.getState>['dispatch']>[0]) => useGame.getState().dispatch(type);

const ICONS = {
  phone: <><rect x="7" y="3" width="10" height="18" rx="2.2" /><path d="M11 17.5h2" /></>,
  sms: <><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" /><path d="M8.5 10h7" /></>,
  pc: <><rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8" /><path d="M9 20h6M12 16v4" /></>,
  handset: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
} as const;
function Ico({ name }: { name: keyof typeof ICONS }) {
  return <span className="rsp-ico" aria-hidden><svg viewBox="0 0 24 24">{ICONS[name]}</svg></span>;
}

/**
 * Press and hold to confirm. Holding fills the button; letting go early arms it, and a second
 * press confirms. That second press is the touch and keyboard alternative to the hold.
 */
export function HoldConfirm({ label, again, onDone, ms = 800, disabled }: { label: string; again: string; onDone: () => void; ms?: number; disabled?: boolean }) {
  const [p, setP] = useState(0);
  const [armed, setArmed] = useState(false);
  const raf = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const disarm = useRef<number | null>(null);
  const t0 = useRef(0);
  const lastUp = useRef(0);
  const cb = useRef(onDone);
  cb.current = onDone;

  const holding = () => timer.current !== null;
  const clear = () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    if (timer.current !== null) clearTimeout(timer.current);
    raf.current = null; timer.current = null;
  };
  useEffect(() => () => { clear(); if (disarm.current !== null) clearTimeout(disarm.current); }, []);

  const finish = () => {
    clear(); setP(0); setArmed(false);
    if (disarm.current !== null) clearTimeout(disarm.current);
    cb.current();
  };
  const paint = () => { setP(Math.min(1, (performance.now() - t0.current) / ms)); raf.current = requestAnimationFrame(paint); };
  const begin = () => {
    if (disabled || holding()) return;
    t0.current = performance.now();
    sfx('tick', { volume: 0.25 });
    timer.current = window.setTimeout(finish, ms);
    raf.current = requestAnimationFrame(paint);
  };
  /** Let go before the fill completes: the first time arms the button, the second confirms. */
  const tap = () => {
    if (armed) { finish(); return; }
    setArmed(true);
    if (disarm.current !== null) clearTimeout(disarm.current);
    disarm.current = window.setTimeout(() => setArmed(false), 5000);
  };
  const release = () => { if (!holding()) return; clear(); setP(0); lastUp.current = performance.now(); tap(); };
  const cancel = () => { if (!holding()) return; clear(); setP(0); };
  const isKey = (k: string) => k === ' ' || k === 'Enter';

  return (
    <span className="rsp-holdwrap">
      <button
        type="button" className={`rsp-hold ${armed ? 'armed' : ''}`} disabled={disabled}
        aria-label={`${armed ? again : label}. Press and hold, or press twice.`}
        onPointerDown={(e) => { if (e.button === 0) begin(); }} onPointerUp={release} onPointerLeave={cancel} onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()} onBlur={cancel}
        onKeyDown={(e) => { if (isKey(e.key)) { e.preventDefault(); if (!e.repeat) begin(); } }}
        onKeyUp={(e) => { if (isKey(e.key)) { e.preventDefault(); release(); } }}
        onClick={(e) => { if (e.detail === 0 && !disabled && performance.now() - lastUp.current > 120) tap(); }}
      >
        <i style={{ transform: `scaleX(${p})` }} />
        <span>{armed ? again : label}</span>
      </button>
      <span className="rsp-hold-hint" role="status">{armed ? 'Let go early. Press once more to confirm.' : 'Press and hold, or tap twice.'}</span>
    </span>
  );
}

function Step({ n, title, state, done, open, onToggle, children }: { n: number; title: string; state?: string; done: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li className={`rsp-step ${done ? 'done' : ''} ${open ? 'open' : ''}`}>
      <button type="button" className="rsp-step-head" aria-expanded={open} onClick={onToggle}>
        <span className="rsp-num">{done ? <svg viewBox="0 0 24 24" aria-hidden>{ICONS.check}</svg> : n}</span>
        <b>{title}</b>
        {state && <span className="rsp-state">{state}</span>}
      </button>
      {open && <div className="rsp-step-body">{children}</div>}
    </li>
  );
}

/** Lock the attacker out in order: remove their phone, sign out every session, reset the password. */
export function AccountLockout() {
  const v = useView();
  const a = v.account;
  const { first, asset } = v.subjectInfo;
  const [picked, setPicked] = useState<number>();
  const [chosen, setChosen] = useState<string>();
  const [why, setWhy] = useState('');

  const authRead = v.evidence.some((e) => e.id === 'E-AUTH-01');
  const authPending = v.pending.find((p) => p.id === 'E-AUTH-01');
  const loading = !authRead && !a.unknownMethodVisible && !a.authMethodRemoved;
  const clean = authRead && !a.unknownMethodVisible && !a.authMethodRemoved;
  const signin = v.evidence.find((e) => e.id === 'E-SIGNIN-01');
  const otherSession = !!signin?.body.lines.some((l) => l.includes('S-7Q2'));
  const cameBack = v.events.some((e) => e.id === 'EV-ATTACKER-RETURNS');

  const auto = a.unknownMethodVisible || loading ? 1 : clean ? undefined : !a.sessionsRevoked ? 2 : !a.passwordReset ? 3 : undefined;
  const open = picked === 0 ? undefined : picked ?? auto;
  const toggle = (n: number) => setPicked(open === n ? 0 : n);

  const methods: Array<{ id: string; icon: 'phone' | 'sms'; name: string; raw?: boolean; what: string; data: string; own?: string }> = [
    { id: 'iphone', icon: 'phone', name: 'iPhone 15', what: 'Authenticator app · registered', data: 'used 16:41:02 · campus Wi-Fi', own: `that is **${first}'s own phone**. It is registered, and ${first} used it at 16:41.` },
    ...(a.unknownMethodVisible ? [{ id: 'unknown', icon: 'phone' as const, name: 'SM-A155F', raw: true, what: 'Authenticator app · added today', data: '16:44:05 · by session S-7Q2 · 203.0.113.77' }] : []),
    { id: 'sms', icon: 'sms', name: 'Text message code', what: 'Fallback', data: '+60 1x-xxx 4471', own: `that is **${first}'s own mobile number**. It was on the account before today.` },
  ];
  const pick = (m: (typeof methods)[number]) => {
    if (m.own) { setChosen(m.id); setWhy(`Not that one: ${m.own}`); sfx('error-2', { volume: 0.35 }); return; }
    setChosen(m.id); setWhy(''); sfx('ui-select', { volume: 0.4 });
  };
  const run = (type: 'REMOVE_AUTH_METHOD' | 'REVOKE_SESSIONS' | 'RESET_PASSWORD') => {
    void act(type).then((r) => {
      if (!r.ok) { setWhy((r.message ?? '').replace(/^!/, '')); sfx('error-2', { volume: 0.35 }); return; }
      chime(); setPicked(undefined); setChosen(undefined); setWhy('');
    });
  };

  return (
    <div className="rsp">
      <h4 className="rsp-title">Lock the account, in this order</h4>
      <p className="rsp-lead"><Rich text={clean ? `Only needed if someone other than ${first} got in. **Nothing on this account says so.**` : 'A new password alone **does not** end an open session or remove a phone they added.'} /></p>
      <ol className="rsp-steps">
        <Step n={1} title={a.unknownMethodVisible || a.authMethodRemoved ? 'Remove their phone' : 'Check the sign-in methods'} done={a.authMethodRemoved} open={open === 1} onToggle={() => toggle(1)}
          state={a.authMethodRemoved ? 'Removed' : loading ? 'Still loading' : clean ? 'Nothing to remove' : undefined}>
          {a.authMethodRemoved ? <p className="rsp-note ok"><Rich text={`**SM-A155F** is off the account. ${first}'s own phone and number stay.`} /></p>
            : loading ? <p className="rsp-note"><Rich text={`The list of sign-in methods is **still loading**${authPending ? `. Ready at ${fmt(authPending.availableAt, false)}` : ''}. Wait for it before you sign anyone out.`} /></p>
            : (
              <>
                <p className="rsp-ask"><Rich text={clean ? `These are the ways ${first} can prove who they are.` : `These can all sign in as ${first}. Tap the one that **does not belong**.`} /></p>
                <div className="rsp-rows" role="group" aria-label="Sign-in methods">
                  {methods.map((m) => clean
                    ? <div key={m.id} className="rsp-row"><Ico name={m.icon} /><span className="rsp-what"><b>{m.name}</b><span>{m.what}</span><span className="rsp-data">{m.data}</span></span></div>
                    : (
                      <button key={m.id} type="button" className={`coach-choice ${chosen === m.id ? (m.own ? 'wrong' : 'right') : ''}`} aria-pressed={chosen === m.id} onClick={() => pick(m)}>
                        <Ico name={m.icon} /><span className="rsp-what"><b className={m.raw ? 'rsp-raw' : ''}>{m.name}</b><span>{m.what}</span><span className="rsp-data">{m.data}</span></span>
                      </button>
                    ))}
                </div>
                {clean && <p className="rsp-note ok"><Rich text={`Both are ${first}'s, with no changes in 30 days. **Nothing to remove.**`} /></p>}
                {why && <p className="rsp-note no" role="status"><Rich text={why} /></p>}
                {chosen === 'unknown' && (
                  <div className="rsp-go">
                    <p className="rsp-ask"><Rich text={`Added at **16:44** by session S-7Q2, not by ${first}. Left on, it lets them **sign in again** after you sign them out.`} /></p>
                    <button type="button" className="coach-btn" onClick={() => run('REMOVE_AUTH_METHOD')}>Remove SM-A155F</button>
                  </div>
                )}
              </>
            )}
        </Step>
        <Step n={2} title="Sign out every session" done={a.sessionsRevoked} open={open === 2} onToggle={() => toggle(2)}
          state={a.sessionsRevoked ? `Signed out ${a.revokedAt !== undefined ? fmt(a.revokedAt, false) : ''}`.trim() : undefined}>
          {a.sessionsRevoked ? <p className={`rsp-note ${cameBack && !a.authMethodRemoved ? 'no' : 'ok'}`}><Rich text={cameBack && !a.authMethodRemoved ? 'Everyone was signed out, but **they signed in again with SM-A155F**. Remove it in step 1.' : `Every session is ended. ${first} signs in again at their desk.`} /></p> : (
            <>
              <p className="rsp-ask">Open right now on this account:</p>
              <div className="rsp-rows">
                <div className="rsp-row"><Ico name="pc" /><span className="rsp-what"><b>{first}'s PC</b><span>At their desk</span><span className="rsp-data">{asset}</span></span></div>
                <div className="rsp-row"><Ico name="phone" /><span className="rsp-what"><b>iPhone 15</b><span>Registered · campus Wi-Fi</span><span className="rsp-data">S-4C1 · 16:41:02 · 192.0.2.140</span></span></div>
                {otherSession && <div className="rsp-row odd"><Ico name="pc" /><span className="rsp-what"><b>Windows PC, not registered</b><span>A hosting provider, not campus</span><span className="rsp-data">S-7Q2 · 16:41:07 · 203.0.113.77</span></span></div>}
              </div>
              <p className="rsp-ask"><Rich text={`This ends **all of them**, ${first}'s too. ${first} just signs in again.`} /></p>
              {a.unknownMethodVisible && <p className="rsp-note no"><Rich text="Step 1 is still open: **their phone is still on the account**." /></p>}
              {why && <p className="rsp-note no" role="status"><Rich text={why} /></p>}
              <HoldConfirm label="Hold to sign out every session" again="Press again to sign everyone out" onDone={() => run('REVOKE_SESSIONS')} />
            </>
          )}
        </Step>
        <Step n={3} title="Reset the password" done={a.passwordReset} open={open === 3} onToggle={() => toggle(3)} state={a.passwordReset ? 'Reset' : undefined}>
          {a.passwordReset ? <p className="rsp-note ok"><Rich text={`New password set. ${first} got the temporary one **in person**.`} /></p> : (
            <>
              <p className="rsp-ask"><Rich text={`The old password may be known. Hand ${first} the temporary one **in person**, never by email.`} /></p>
              {why && <p className="rsp-note no" role="status"><Rich text={why} /></p>}
              <HoldConfirm label="Hold to reset the password" again="Press again to reset the password" onDone={() => run('RESET_PASSWORD')} />
            </>
          )}
        </Step>
      </ol>
    </div>
  );
}

/** The seven Finance mailboxes on the delivery record (E-MAIL-01 / E-MAIL-02). */
const INBOXES = ['amina.rahman', 'rin.hassan', 'tan.huimin', 'faris.ismail', 'nurul.aziz', 'kavin.raj', 'payroll-shared'];
const listed = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** Purge the scam email: tick every inbox that still holds it, then hold to remove. */
export function PurgeInboxes() {
  const v = useView();
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const [missed, setMissed] = useState<string[]>([]);
  const record = v.evidence.find((e) => e.id === 'E-MAIL-02');
  const rows = INBOXES.map((u) => ({ u, status: record?.body.lines.find((l) => l.startsWith(u))?.slice(u.length).replace(/\s*·\s*scam email purged from view/, '').trim() ?? '' }));
  const all = sel.size === INBOXES.length;
  const flip = (u: string) => { const n = new Set(sel); if (n.has(u)) n.delete(u); else n.add(u); setSel(n); setMissed([]); sfx('ui-select', { volume: 0.3 }); };
  const confirm = () => {
    const left = INBOXES.filter((u) => !sel.has(u));
    if (left.length) { setMissed(left); sfx('error-2', { volume: 0.35 }); return; }
    void act('PURGE_LURE').then((r) => { if (r.ok) chime(); });
  };
  if (v.lurePurged) {
    return (
      <div className="rsp">
        <h4 className="rsp-title">Scam email removed</h4>
        <p className="rsp-note ok"><Rich text="**Gone from all 7 Finance inboxes.** Nobody else can open it now. It does not undo what already happened." /></p>
      </div>
    );
  }
  return (
    <div className="rsp">
      <h4 className="rsp-title">Take the scam email out of every inbox</h4>
      <p className="rsp-lead"><Rich text="It is still sitting in **7 Finance inboxes**. Tick each one, then remove it." /></p>
      <div className="rsp-bar">
        <button type="button" className="btn small" onClick={() => { setSel(all ? new Set() : new Set(INBOXES)); setMissed([]); sfx('ui-select', { volume: 0.3 }); }}>{all ? 'Clear all' : 'Select all 7'}</button>
        <span className="rsp-count" role="status">{sel.size} of 7 ticked</span>
      </div>
      <ul className="rsp-ticks">
        {rows.map(({ u, status }) => (
          <li key={u}>
            <label className={sel.has(u) ? 'on' : missed.includes(u) ? 'miss' : ''}>
              <input type="checkbox" checked={sel.has(u)} onChange={() => flip(u)} />
              <span className="rsp-what"><b className="rsp-raw">{u}</b>{status && <span>{status}</span>}</span>
            </label>
          </li>
        ))}
      </ul>
      {missed.length > 0 && <p className="rsp-note no" role="status"><Rich text={`Not yet: **${listed(missed)}** would still have it. One inbox left is one more person who can open it.`} /></p>}
      <HoldConfirm disabled={sel.size === 0} label={sel.size ? `Hold to remove from ${sel.size} ${sel.size === 1 ? 'inbox' : 'inboxes'}` : 'Tick the inboxes first'} again="Press again to remove it" onDone={confirm} />
    </div>
  );
}

const HOTLINE = LURE.body.join(' ').match(/\+[\d -]+\d/)?.[0] ?? 'the number in the email';

/** The trusted callback: lift the receiver, then choose which number to dial. */
export function CallbackPhone() {
  const v = useView();
  const [lifted, setLifted] = useState(false);
  const [wrong, setWrong] = useState<{ id: string; why: string }>();
  const { first, name, user } = v.subjectInfo;
  const cb = v.callback;
  if (cb) {
    const said = cb.answer === 'me' ? 'that was me' : cb.answer === 'not-me' ? 'that was not me' : 'I am not sure';
    return (
      <div className="rsp">
        <h4 className="rsp-title">Callback to {first}</h4>
        <p className={`rsp-note ${cb.answer ? 'ok' : ''}`} role="status"><Rich text={cb.answer ? `You rang ${first} on the **directory number**. ${first} says: **"${said}"**.` : `Ringing ${first} on the **directory number**. Waiting for an answer.`} /></p>
      </div>
    );
  }
  const numbers: Array<{ id: string; label: string; data: string; why?: string }> = [
    { id: 'scam', label: 'The hotline printed in the payroll email', data: HOTLINE, why: 'That number came **from the scam email**. Whoever answers could be the attacker.' },
    v.subject === 'rin'
      ? { id: 'dir', label: `Staff directory: ${name}`, data: 'ext. 4431' }
      : { id: 'dir', label: `Staff directory: ${POLICY.directory[0].name}, ${name}`, data: `ext. ${POLICY.directory[0].ext}` },
    { id: 'mail', label: `Reply to ${first} by email`, data: `${user}@merbau.example`, why: 'Someone else may be **reading that mailbox**. Your question could go straight to them.' },
  ];
  const dial = (n: (typeof numbers)[number]) => {
    if (n.why) { setWrong({ id: n.id, why: n.why }); sfx('error-2', { volume: 0.35 }); return; }
    setWrong(undefined);
    void act('CALLBACK').then((r) => { if (r.ok) chime(); else setWrong({ id: n.id, why: (r.message ?? '').replace(/^!/, '') }); });
  };
  return (
    <div className="rsp">
      <h4 className="rsp-title">Call {first} back</h4>
      <p className="rsp-lead"><Rich text={`Check the **16:41 sign-in** with ${first}, on a line you already trust.`} /></p>
      {!lifted ? (
        <button type="button" className="rsp-phone" onClick={() => { setLifted(true); sfx('switch-1', { volume: 0.4 }); }}>
          <Ico name="handset" /><span className="rsp-what"><b>Lift the receiver</b><span>Security desk phone · on the hook</span></span>
        </button>
      ) : (
        <div className="rsp-dial">
          <p className="rsp-ask rsp-tone"><Ico name="handset" /><span><Rich text="Receiver lifted. **Which number do you dial?**" /></span></p>
          <div className="rsp-rows" role="group" aria-label="Number to dial">
            {numbers.map((n) => (
              <button key={n.id} type="button" className={`coach-choice ${wrong?.id === n.id ? 'wrong' : ''}`} onClick={() => dial(n)}>
                <span className="rsp-what"><b>{n.label}</b><span className="rsp-data">{n.data}</span></span>
              </button>
            ))}
          </div>
          {wrong && <p className="rsp-note no" role="status"><Rich text={`Not that one. ${wrong.why}`} /></p>}
          <div><button type="button" className="btn small ghost" onClick={() => { setLifted(false); setWrong(undefined); }}>Put the receiver down</button></div>
        </div>
      )}
    </div>
  );
}
