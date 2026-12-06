// "Look at their screen": a colleague's monitor, framed in its bezel, showing a live desktop.
// Everything on it is derived from the role-filtered view (and liveOf), never from the variant.
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { ClientView, SourceId } from '@shared/types';
import { fmt, t } from '@shared/time';
import { LURE } from '@shared/scenario/payrollFriday';
import { useGame } from '../store';
import { liveOf, type Live } from '../world/live';
import { dispatch, Rich, useSeat } from './common';
import '../desktop.css';

type PersonId = 'amina' | 'daniel' | 'rin' | 'spare';
type AppId = 'payroll' | 'files' | 'browser' | 'mail' | 'code' | 'build' | 'reverify';

const PEOPLE: Record<PersonId, { first: string; name: string; user: string; asset: string; host: string; apps: AppId[]; open: AppId[] }> = {
  amina: { first: 'Amina', name: 'Amina Rahman', user: 'amina.rahman', asset: 'UA-1417', host: 'FIN-WS-1417', apps: ['payroll', 'mail', 'files', 'browser'], open: ['payroll'] },
  daniel: { first: 'Daniel', name: 'Daniel Wong', user: 'daniel.wong', asset: 'UA-1174', host: 'DEV-WS-1174', apps: ['code', 'build', 'mail', 'files', 'browser'], open: ['code', 'build'] },
  rin: { first: 'Rin', name: 'Rin Hassan', user: 'rin.hassan', asset: 'UA-1147', host: 'FIN-WS-1147', apps: ['mail', 'payroll', 'files', 'browser'], open: ['mail'] },
  spare: { first: 'Spare', name: 'Spare workstation', user: '', asset: 'UA-1190', host: 'SPARE-WS-1190', apps: [], open: [] },
};

const APP_NAME: Record<AppId, string> = {
  payroll: 'Merbau Payroll', files: 'Files', browser: 'Browser', mail: 'Mail', code: 'Code', build: 'Build log', reverify: 'Merbau sign-in',
};

/** Where each window sits on the screen, in % of the screen. */
const GEO: Record<AppId, CSSProperties> = {
  payroll: { left: '10%', top: '5%', width: '60%', height: '76%' },
  mail: { left: '20%', top: '8%', width: '70%', height: '72%' },
  files: { left: '38%', top: '15%', width: '56%', height: '58%' },
  browser: { left: '14%', top: '20%', width: '56%', height: '58%' },
  code: { left: '10%', top: '4%', width: '56%', height: '76%' },
  build: { left: '52%', top: '30%', width: '44%', height: '54%' },
  reverify: { left: '60%', top: '4%', width: '36%', height: '50%' },
};

// December payroll: cost centres and staff counts (1,284 staff in all).
const CC: Array<[string, string, number]> = [
  ['FIN-110', 'Bursary office', 38], ['ENG-210', 'Faculty of Engineering', 212], ['MED-305', 'School of Medicine', 186],
  ['BUS-120', 'Business School', 141], ['LIB-040', 'Library and archives', 52], ['FAC-500', 'Estates and facilities', 164],
  ['ICT-220', 'IT services', 97], ['SCI-330', 'Faculty of Science', 229], ['ART-410', 'Arts and social sciences', 165],
];
const STAFF = CC.reduce((n, c) => n + c[2], 0);

interface Mail { id: string; from: string; addr: string; subject: string; time: string; body: string[]; attach?: string; link?: string; note?: string; source?: SourceId }

// ─────────────────────────────── icons (drawn, filled shapes)
function Icon({ app, size = 18 }: { app: AppId | 'leaf' | 'net' | 'nonet' | 'folder'; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 20 20', 'aria-hidden': true } as const;
  switch (app) {
    case 'leaf': return <svg {...p}><path d="M3 17C3 8 9 3 17 3c0 8-5 14-14 14Z" fill="#7fc8a9" /><path d="M4 16 13 7" stroke="#123a30" strokeWidth="1.4" strokeLinecap="round" /></svg>;
    case 'payroll': return <svg {...p}><rect x="3" y="2.5" width="14" height="15" rx="2.5" fill="#3fa39a" /><rect x="6" y="6" width="8" height="1.8" rx=".9" fill="#e6fff9" /><rect x="6" y="9.5" width="5" height="1.8" rx=".9" fill="#bfeee6" /><rect x="6" y="13" width="7" height="1.8" rx=".9" fill="#bfeee6" /></svg>;
    case 'mail': return <svg {...p}><rect x="2" y="4" width="16" height="12" rx="2.5" fill="#6f8fb0" /><path d="M3 5.5 10 11l7-5.5" stroke="#eaf2fa" strokeWidth="1.6" fill="none" strokeLinejoin="round" /></svg>;
    case 'files': case 'folder': return <svg {...p}><path d="M2 5.5A2 2 0 0 1 4 3.5h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" fill="#e0a23a" /><rect x="2" y="7.5" width="16" height="9" rx="2" fill="#f2c065" /></svg>;
    case 'browser': return <svg {...p}><circle cx="10" cy="10" r="7.5" fill="#4e7fa8" /><path d="M2.8 10h14.4M10 2.5c-2.6 2.4-2.6 12.6 0 15M10 2.5c2.6 2.4 2.6 12.6 0 15" stroke="#d9ecfb" strokeWidth="1.2" fill="none" /></svg>;
    case 'code': return <svg {...p}><rect x="2" y="3" width="16" height="14" rx="3" fill="#2a3644" /><path d="m7 7.5-2.5 2.5L7 12.5M13 7.5l2.5 2.5-2.5 2.5" stroke="#8fd0b0" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case 'build': return <svg {...p}><rect x="2" y="3" width="16" height="14" rx="3" fill="#1b2530" /><path d="m5 8 2.5 2L5 12" stroke="#e8a86a" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="9" y="11.2" width="5.5" height="1.6" rx=".8" fill="#c9d6e2" /></svg>;
    case 'reverify': return <svg {...p}><rect x="4" y="8.5" width="12" height="9" rx="2" fill="#a7b4c0" /><path d="M6.5 8.5V6.5a3.5 3.5 0 0 1 7 0v2" stroke="#a7b4c0" strokeWidth="1.8" fill="none" /></svg>;
    case 'net': return <svg {...p}><rect x="3" y="12" width="3" height="5" rx="1" fill="currentColor" /><rect x="8.5" y="8" width="3" height="9" rx="1" fill="currentColor" /><rect x="14" y="4" width="3" height="13" rx="1" fill="currentColor" /></svg>;
    case 'nonet': return <svg {...p}><rect x="3" y="12" width="3" height="5" rx="1" fill="currentColor" opacity=".35" /><rect x="8.5" y="8" width="3" height="9" rx="1" fill="currentColor" opacity=".35" /><rect x="14" y="4" width="3" height="13" rx="1" fill="currentColor" opacity=".35" /><path d="M3 3l14 14" stroke="#e0a23a" strokeWidth="2" strokeLinecap="round" /></svg>;
  }
}

/** Small marker on the detail that matters. Turns into "In the case file" once the record is read. */
function Noted({ read, children }: { read?: boolean; children?: ReactNode }) {
  return (
    <span className={`dk-noted ${read ? 'read' : ''}`}>
      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden><path d="M2 6h6.5M6 2.8 9.2 6 6 9.2" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {children ?? (read ? 'In the case file' : 'Worth noting')}
    </span>
  );
}

function Win({ id, z, title, front, ghost, onFocus, onClose, children }: { id: AppId; z: number; title: ReactNode; front: boolean; ghost?: boolean; onFocus: () => void; onClose: () => void; children: ReactNode }) {
  return (
    <section className={`dk-win dk-w-${id} ${front ? 'front' : ''} ${ghost ? 'ghost' : ''}`} style={{ ...GEO[id], zIndex: z }} onMouseDown={onFocus} aria-label={typeof title === 'string' ? title : APP_NAME[id]}>
      <header className="dk-bar">
        <Icon app={id} size={15} />
        <span className="dk-bar-t">{title}</span>
        <span className="dk-ctl" aria-hidden><i className="min" /><i className="max" /></span>
        <button className="dk-x" onClick={(e) => { e.stopPropagation(); onClose(); }} aria-label={`Close ${APP_NAME[id]}`}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 2l6 6M8 2 2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="dk-body">{children}</div>
    </section>
  );
}

// ─────────────────────────────── the panel
export function DesktopPanel() {
  const v = useGame((s) => s.view);
  const arg = useGame((s) => s.panelArg);
  const close = () => useGame.getState().closePanel();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); useGame.getState().closePanel(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);
  if (!v) return null;
  const id: PersonId = (['amina', 'daniel', 'rin', 'spare'] as const).includes(arg as PersonId) ? (arg as PersonId) : 'amina';
  const who = PEOPLE[id];
  const activity = id !== 'spare' ? v.employees[id]?.activity : undefined;
  return (
    <div className="dk-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }} role="dialog" aria-label={`${who.first}'s screen`}>
      <div className="dk-top">
        <div className="dk-cap">
          <b>{id === 'spare' ? 'Spare PC' : `${who.first}'s screen`}</b>
          <span>{activity ? `Live · ${activity}` : 'Live'}</span>
        </div>
        <button className="pp-x" onClick={close} aria-label="Close (Esc)" title="Close (Esc)"><svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg></button>
      </div>
      <div className="dk-bezel">
        <div className="dk-glass">
          <Screen key={id} id={id} v={v} />
        </div>
        <div className="dk-chin"><span>{who.asset}</span></div>
      </div>
      <p className="dk-privacy">IT can view screens only during an incident, and it’s logged.</p>
    </div>
  );
}

function Screen({ id, v }: { id: PersonId; v: ClientView }) {
  const who = PEOPLE[id];
  const live = useMemo(() => liveOf(v), [v]);
  const seat = useSeat();
  const s2 = v.stage === 'stage2';
  const emp = id !== 'spare' ? v.employees[id] : undefined;
  const isSubject = s2 && id === v.subject;
  const online = (v.ports[who.asset] ?? 'online') === 'online' && v.segment === 'online';
  const portCut = (v.ports[who.asset] ?? 'online') !== 'online';
  const frozen = !online || (emp ? !emp.canWork && emp.location === 'desk' : false);
  const [order, setOrder] = useState<AppId[]>(() => {
    const o = [...who.open];
    if (isSubject && live.subject.kind === 'misuse') o.push('mail');
    return o;
  });
  const [mailSel, setMailSel] = useState<string | undefined>();
  const showGhost = isSubject && live.takeover;
  useEffect(() => { if (showGhost) setOrder((o) => (o.includes('reverify') ? o : ['reverify', ...o])); }, [showGhost]);

  const read = (src: SourceId) => v.evidence.some((e) => e.source === src);
  /** A read on this screen that matches an existing evidence source. Only where the engine would allow it. */
  const inspect = (src: SourceId) => {
    if (!s2 || read(src)) return;
    if (src === 'subject.pc' && seat !== 'trainee') return;
    dispatch('INSPECT', src);
  };
  const front = order[order.length - 1];
  const openApp = (a: AppId) => {
    setOrder((o) => [...o.filter((x) => x !== a), a]);
    if (isSubject && (a === 'files' || a === 'browser') && (a === 'files' || live.takeover)) inspect('subject.pc');
  };
  const closeApp = (a: AppId) => setOrder((o) => o.filter((x) => x !== a));
  const toggle = (a: AppId) => (front === a ? closeApp(a) : openApp(a));

  // full-screen states first
  if (id === 'spare') return <Lock v={v} who={who} line={v.spare.occupiedBy ? `Signed in: ${v.spare.occupiedBy}` : 'Press Ctrl + Alt + Del to sign in'} />;
  if (emp?.location === 'spare') return <Lock v={v} who={who} line={`Locked. ${who.first} is working on the spare PC, UA-1190.`} />;
  if (isSubject && live.subject.kind === 'signedout') {
    return <Lock v={v} who={who} title="Signed out: session ended" line="IT ended every session for this account. Sign in again to keep working." extra={live.subject.methodRemoved ? 'Sign-in method SM-A155F removed' : undefined} />;
  }

  const notes = notifications({ id, v, live, isSubject, online, portCut, seen: mailSel === 'fwd' || read('daniel.pc'), openMail: (m) => { openApp('mail'); setMailSel(m); if (m === 'fwd') inspect('daniel.pc'); } });
  const ctx: Ctx = { id, v, live, isSubject, frozen, online, read, inspect, mailSel, setMailSel, openApp };
  // DOM order stays fixed (re-inserting a node would replay its entrance); stacking comes from z-index
  const wins = (['reverify', ...who.apps] as AppId[]).filter((a) => order.includes(a) && (a !== 'reverify' || showGhost));
  return (
    <div className={`dk-screen dk-wall-${id}`}>
      <div className="dk-icons">
        {who.apps.filter((a) => a === 'files' || a === who.open[0]).map((a) => (
          <button key={a} className="dk-icon" onClick={() => openApp(a)}>
            <Icon app={a === 'files' ? 'folder' : a} size={30} /><span>{a === 'files' ? 'Downloads' : APP_NAME[a]}</span>
          </button>
        ))}
      </div>
      {wins.map((a) => (
        <Win key={a} id={a} z={order.indexOf(a) + 1} title={title(a, ctx)} front={a === front} ghost={a === 'reverify' && a !== front} onFocus={() => a !== front && openApp(a)} onClose={() => closeApp(a)}>
          <AppBody app={a} ctx={ctx} />
        </Win>
      ))}
      {isSubject && live.subject.kind === 'misuse' && (live.subject.sent === 'sending' || live.subject.wave === 'sending') && <Compose v={v} wave={live.subject.wave === 'sending'} />}
      <div className="dk-toasts" aria-live="polite">
        {notes.map((n) => (
          <div key={n.key} className={`dk-toast ${n.tone ?? ''}`} role={n.onClick ? 'button' : undefined} tabIndex={n.onClick ? 0 : undefined} onClick={n.onClick} onKeyDown={(e) => { if (n.onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); n.onClick(); } }}>
            <b>{n.title}</b><span>{n.body}</span>
          </div>
        ))}
      </div>
      <nav className="dk-task">
        <span className="dk-start" aria-hidden><Icon app="leaf" size={18} /></span>
        {who.apps.map((a) => (
          <button key={a} className={`dk-tb ${order.includes(a) ? 'open' : ''} ${front === a ? 'front' : ''}`} onClick={() => toggle(a)} aria-pressed={front === a}>
            <Icon app={a} size={16} /><span>{APP_NAME[a]}</span>
          </button>
        ))}
        <span className="dk-tray">
          <span className={`dk-net ${online ? '' : 'off'}`}><Icon app={online ? 'net' : 'nonet'} size={14} />{online ? 'Merbau-Staff' : 'No network'}</span>
          <span className="dk-clock">{fmt(v.clock, false)}<small>Fri</small></span>
        </span>
      </nav>
    </div>
  );
}

interface Ctx {
  id: PersonId; v: ClientView; live: Live; isSubject: boolean; frozen: boolean; online: boolean;
  read: (s: SourceId) => boolean; inspect: (s: SourceId) => void;
  mailSel?: string; setMailSel: (m?: string) => void; openApp: (a: AppId) => void;
}

function title(a: AppId, c: Ctx): string {
  const who = PEOPLE[c.id];
  if (a === 'mail') return `Mail · ${who.user}`;
  if (a === 'files') return 'Downloads';
  if (a === 'payroll') return 'Merbau Payroll · December run';
  if (a === 'code') return 'staff-search · search.ts';
  if (a === 'build') return 'Build log · release/staff-search';
  if (a === 'reverify') return 'Merbau sign-in · closed 16:39';
  return 'Browser · History';
}

function AppBody({ app, ctx }: { app: AppId; ctx: Ctx }) {
  switch (app) {
    case 'payroll': return <Payroll c={ctx} />;
    case 'mail': return <MailApp c={ctx} />;
    case 'files': return <Files c={ctx} />;
    case 'browser': return <Browser c={ctx} />;
    case 'code': return <Code c={ctx} />;
    case 'build': return <Build c={ctx} />;
    case 'reverify': return <Reverify c={ctx} />;
  }
}

// ─────────────────────────────── apps
function Payroll({ c }: { c: Ctx }) {
  const { v } = c;
  const p = Math.max(0, Math.min(100, v.employees[c.id === 'rin' ? 'rin' : 'amina']?.progress ?? 0));
  const isLead = c.id === 'amina';
  const entered = Math.round((STAFF * p) / 100);
  const left = t('17:00') - v.clock;
  const due = v.payroll === 'submitted' ? 'Submitted to the bank' : v.payroll === 'missed' ? 'Missed the 17:00 cut-off' : left > 0 ? `Submit before 17:00 · ${Math.ceil(left / 60)} min left` : 'Cut-off reached';
  let acc = 0;
  return (
    <div className={`dk-pay ${c.frozen ? 'frozen' : ''}`}>
      <div className="dk-pay-head">
        <div>
          <h3>{isLead ? 'December payroll' : 'December claims'}</h3>
          <span className="dk-dim">{isLead ? `${entered.toLocaleString()} of ${STAFF.toLocaleString()} staff entered` : 'Claims batch for the Bursary office'}</span>
        </div>
        <span className={`dk-due ${left < 600 && v.payroll === 'pending' ? 'soon' : ''} ${v.payroll}`}>{due}</span>
      </div>
      <div className="dk-prog" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ transform: `scaleX(${p / 100})` }} />
        <span>{Math.round(p)}%</span>
      </div>
      <table className="dk-cc">
        <thead><tr><th>Cost centre</th><th>Department</th><th>Staff</th><th>Entered</th></tr></thead>
        <tbody>
          {CC.map(([code, name, n]) => {
            const start = acc; acc += n;
            const done = Math.max(0, Math.min(n, entered - start));
            const cur = done > 0 && done < n;
            return (
              <tr key={code} className={done === n ? 'done' : cur ? 'cur' : ''}>
                <td className="mono">{code}</td><td>{name}</td><td>{n}</td>
                <td>{done === n ? 'Done' : cur ? <>Entering · {done} of {n}<i className="dk-caret" /></> : 'Waiting'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="dk-pay-foot"><span>Approver: A. Rahman</span><span className="mono">payroll.merbau.example</span></div>
      {c.frozen && (
        <div className="dk-veil">
          <b>Merbau Payroll is not responding</b>
          <span>Can’t reach payroll.merbau.example. Unsaved rows are kept on this PC.</span>
        </div>
      )}
    </div>
  );
}

function mailsFor(c: Ctx): { inbox: Mail[]; sent: Mail[] } {
  const { v, live, id } = c;
  const subj = v.subjectInfo;
  const lure: Mail = {
    id: 'lure', from: LURE.fromDisplay, addr: LURE.replyTo, subject: LURE.subject, time: LURE.time, body: LURE.body, attach: LURE.attachment,
    note: 'The sender is **merbau-payrol1.example**: a digit one, not merbau.example.',
  };
  const inbox: Mail[] = [];
  const sent: Mail[] = [];
  if (id === 'daniel') {
    if (live.danielLure) inbox.push({
      id: 'fwd', from: subj.name, addr: `${subj.user}@merbau.example`, subject: 'Please review updated payroll form', time: '16:50',
      body: ['Hi, please check the updated form before 17:00:'], link: 'merbau-sso.payrol1.example/form', source: 'daniel.pc',
      note: `From ${subj.first}'s real account, but the link goes to **merbau-sso.payrol1.example**, not merbau.example.`,
    });
    inbox.push(
      { id: 'ci', from: 'CI runners', addr: 'ci@merbau.example', subject: 'staff-search #418 passed', time: '16:38', body: ['All 128 tests passed on ci-runner-03.'] },
      { id: 'freeze', from: 'Web team', addr: 'web-team@merbau.example', subject: 'Release freeze starts 17:00', time: '15:10', body: ['No production releases between 17:00 Friday and 09:00 Monday.'] },
    );
    sent.push({ id: 's1', from: 'Daniel Wong', addr: 'daniel.wong@merbau.example', subject: 'Sign-off for staff search?', time: '16:46', body: ['Ready to ship before the freeze. Can IT sign off?'] });
    return { inbox, sent };
  }
  if (v.stage !== 'stage1' || v.stage1.claimsSent || id === 'amina') inbox.push(lure);
  if (id === 'amina') {
    inbox.push(
      { id: 'cc', from: 'Bursary office', addr: 'bursary@merbau.example', subject: 'Cost-centre list for December', time: '15:42', body: ['Attached: the nine cost centres for this run. ENG-210 has two new starters.'], attach: 'CostCentres_Dec.xlsx' },
      { id: 'bk', from: 'Backup scheduler', addr: 'backup@merbau.example', subject: 'BKP-FRI-1644 runs at 16:44 today', time: '15:00', body: ['Weekly backup FIN-FS-01 → VAULT-2. Expect a high-volume network alert. Approved change CHG-2210.'] },
    );
  } else {
    inbox.push(
      { id: 'w', from: 'Amina Rahman', addr: 'amina.rahman@merbau.example', subject: 'Welcome to Payroll!', time: '16:02', body: ['Welcome, Rin! Your desk is next to mine. Shout if anything looks odd. The helpdesk is ext. 4400.'] },
      { id: 'hm', from: 'Tan Hui Min (HR)', addr: 'tan.huimin@merbau.example', subject: 'Claims form for December?', time: '16:26', body: ['Hi Rin, could you send me the December claims form from the payroll portal? Thanks!'] },
    );
  }
  const s = c.isSubject && live.subject.kind === 'misuse' ? live.subject : undefined;
  const bad = 'Not written by ' + PEOPLE[id].first + '. Sent with the stolen session.';
  if (s?.wave === 'sent') sent.push({ id: 'w2', from: subj.name, addr: 'to daniel.wong', subject: 'Please review updated payroll form', time: '16:50', body: ['Hi, please check the updated form before 17:00:'], link: 'merbau-sso.payrol1.example/form', note: bad });
  if (s && s.sent === 'sent') sent.push({ id: 'w1', from: subj.name, addr: 'to tan.huimin + 11', subject: 'Please review updated payroll form', time: '16:45', body: ['Hi, please check the updated form before 17:00:'], link: 'merbau-sso.payrol1.example/form', note: bad });
  if (c.isSubject) sent.push({ id: 's0', from: subj.name, addr: 'to tan.huimin', subject: 'December claims form', time: '16:29', body: ['Here you go. The claims form from the payroll portal.'], attach: 'Claims_Dec.pdf' });
  return { inbox, sent };
}

function MailApp({ c }: { c: Ctx }) {
  const { inbox, sent } = mailsFor(c);
  const misuse = c.isSubject && c.live.subject.kind === 'misuse';
  const [box, setBox] = useState<'inbox' | 'sent'>(misuse ? 'sent' : 'inbox');
  const list = box === 'inbox' ? inbox : sent;
  const sel = list.find((m) => m.id === c.mailSel) ?? (misuse && box === 'sent' && !c.mailSel ? list.find((m) => m.note) : undefined);
  const pick = (m: Mail) => { c.setMailSel(m.id); if (m.source) c.inspect(m.source); };
  useEffect(() => { if (c.mailSel && !list.some((m) => m.id === c.mailSel) && inbox.some((m) => m.id === c.mailSel)) setBox('inbox'); }, [c.mailSel]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dk-mail">
      <aside>
        <button className={box === 'inbox' ? 'on' : ''} onClick={() => setBox('inbox')}>Inbox <span>{inbox.length}</span></button>
        <button className={box === 'sent' ? 'on' : ''} onClick={() => setBox('sent')}>Sent <span>{sent.length}</span></button>
      </aside>
      <ul className="dk-mlist">
        {list.map((m) => (
          <li key={m.id}>
            <button className={`${sel?.id === m.id ? 'on' : ''} ${m.note ? 'flag' : ''}`} onClick={() => pick(m)}>
              <span className="f">{m.from}<time>{m.time}</time></span>
              <span className="s">{m.subject}</span>
              {m.note && <Noted read={m.source ? c.read(m.source) : undefined} />}
            </button>
          </li>
        ))}
        {!list.length && <li className="dk-dim dk-empty">Nothing in {box === 'inbox' ? 'the inbox' : 'Sent'}.</li>}
      </ul>
      <article className="dk-read">
        {sel ? (
          <div className="dk-open" key={sel.id}>
            <h4>{sel.subject}</h4>
            <div className="dk-from">
              <span className="dk-sender" tabIndex={0}>
                {sel.from}
                <span className="dk-addr mono" role="tooltip">{sel.addr}</span>
              </span>
              <time>{sel.time}</time>
            </div>
            <span className="dk-dim dk-hint">Hover or focus the name to see the full address.</span>
            {sel.body.map((l, i) => <p key={i}>{l}</p>)}
            {sel.link && <p><span className="dk-link mono">{sel.link}</span></p>}
            {sel.attach && <div className="dk-attach"><Icon app="folder" size={16} /><span className="mono">{sel.attach}</span></div>}
            {sel.note && <div className="dk-why"><Noted read={sel.source ? c.read(sel.source) : undefined} /><span><Rich text={sel.note} /></span></div>}
          </div>
        ) : <p className="dk-dim dk-empty">Choose a message to read it.</p>}
      </article>
    </div>
  );
}

function Files({ c }: { c: Ctx }) {
  const [sub, setSub] = useState(false);
  const lured = c.isSubject;
  const read = c.read('subject.pc');
  const rows: Array<{ name: string; at: string; size: string; kind: 'zip' | 'dir' | 'file'; note?: boolean }> = c.id === 'daniel'
    ? [{ name: 'release-notes-r2026.12.06.md', at: '16:21', size: '6 KB', kind: 'file' }, { name: 'search-ranking-sample.csv', at: '14:03', size: '220 KB', kind: 'file' }, { name: 'staff-photos-placeholder.png', at: 'Thu', size: '48 KB', kind: 'file' }]
    : [
        ...(lured ? [{ name: 'Dec_Payroll_Update', at: '16:39', size: '', kind: 'dir' as const, note: true }, { name: 'Dec_Payroll_Update.zip', at: '16:39', size: '14 KB', kind: 'zip' as const, note: true }] : []),
        { name: 'CostCentres_Dec.xlsx', at: '15:44', size: '31 KB', kind: 'file' }, { name: 'Claims_Nov_signed.pdf', at: 'Thu', size: '412 KB', kind: 'file' },
      ];
  return (
    <div className="dk-files">
      <aside><span>Desktop</span><span>Documents</span><span className={sub ? '' : 'on'} onClick={() => setSub(false)}>Downloads</span></aside>
      <div className="dk-fmain">
        <div className="dk-path mono">{sub ? 'Downloads › Dec_Payroll_Update' : 'Downloads'}</div>
        {sub ? (
          <div className="dk-fempty">
            {c.live.blocked
              ? <><b className="mono">Dec_Payroll_Update.js</b><span>Moved to quarantine by endpoint protection at 16:39.</span></>
              : <><b>This folder is empty.</b><span>Extracted from the ZIP at 16:39. The file that was inside is gone.</span></>}
            <Noted read={read} />
          </div>
        ) : (
          <table className="dk-ftable">
            <thead><tr><th>Name</th><th>Modified</th><th>Size</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className={r.note ? 'flag' : ''} onClick={r.kind === 'dir' ? () => setSub(true) : undefined} tabIndex={r.kind === 'dir' ? 0 : undefined} onKeyDown={(e) => { if (r.kind === 'dir' && e.key === 'Enter') setSub(true); }}>
                  <td><span className="dk-fname"><Icon app={r.kind === 'dir' ? 'folder' : 'files'} size={14} /><span className="mono">{r.name}</span>{r.kind === 'zip' && <Noted read={read} />}</span></td>
                  <td>{r.at}</td><td>{r.size}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {lured && !sub && <p className="dk-why small"><Rich text={`Downloaded from the payroll email at **16:39**. The folder next to it is what the ZIP unpacked to.`} /></p>}
      </div>
    </div>
  );
}

function Browser({ c }: { c: Ctx }) {
  const read = c.read('subject.pc');
  const hist: Array<{ at: string; title: string; url: string; bad?: boolean }> = c.id === 'daniel'
    ? [
        { at: '16:47', title: 'Build #418 · staff-search', url: 'ci.merbau.example/staff-search/418' },
        { at: '16:12', title: 'Release checklist', url: 'wiki.merbau.example/web/release' },
        { at: '15:30', title: 'Staff directory API', url: 'directory.merbau.example/api/docs' },
      ]
    : [
        ...(c.isSubject && c.live.takeover ? [{ at: '16:39', title: 'Merbau sign-in · re-verify', url: 'merbau-sso.payrol1.example/verify', bad: true }] : []),
        { at: '16:22', title: 'December run · Merbau Payroll', url: 'payroll.merbau.example/runs/dec' },
        { at: '16:05', title: 'Staff directory', url: 'directory.merbau.example' },
        { at: '15:48', title: 'Campus news', url: 'intranet.merbau.example/news' },
      ];
  return (
    <div className="dk-browser">
      <div className="dk-url mono">history://today</div>
      <ol className="dk-hist">
        {hist.map((h) => (
          <li key={h.url} className={h.bad ? 'flag' : ''}>
            <time>{h.at}</time>
            <span className="t">{h.title}</span>
            <span className="u mono">{h.url}</span>
            {h.bad && <Noted read={read} />}
          </li>
        ))}
      </ol>
      {hist.some((h) => h.bad) && <p className="dk-why small"><Rich text="A sign-in page on **payrol1.example** opened by itself at 16:39, right after the ZIP. The real sign-in is on merbau.example." /></p>}
    </div>
  );
}

function Reverify({ c }: { c: Ctx }) {
  return (
    <div className="dk-rv">
      <div className="dk-url mono">https://<b>merbau-sso.payrol1.example</b>/verify</div>
      <div className="dk-rv-card">
        <Icon app="leaf" size={26} />
        <h4>Re-verify your Merbau login</h4>
        <p>Your session expired. Sign in again to view the payroll schedule.</p>
        <div className="dk-rv-f"><span>{PEOPLE[c.id].user}@merbau.example</span></div>
        <div className="dk-rv-f pw"><span>••••••••••</span></div>
        <span className="dk-rv-b">Continue</span>
      </div>
      <p className="dk-why small"><Noted read={c.read('subject.pc')} /><span><Rich text="Opened by the script, not by a person. Look at the address: **payrol1.example**." /></span></p>
    </div>
  );
}

function Code({ c }: { c: Ctx }) {
  const lines = [
    "import { directory } from './directory';",
    '',
    '/** Staff search: name, department or extension. */',
    'export async function searchStaff(q: string, limit = 20) {',
    '  const term = q.trim().toLowerCase();',
    '  if (term.length < 2) return [];',
    '  const rows = await directory.query({ term, limit });',
    '  return rows',
    '    .filter((r) => r.active)',
    '    .sort((a, b) => rank(b, term) - rank(a, term));',
    '}',
  ];
  return (
    <div className={`dk-code ${c.frozen ? 'frozen' : ''}`}>
      <aside className="mono"><span>src</span><span className="on">search.ts</span><span>rank.ts</span><span>directory.ts</span><span>search.test.ts</span></aside>
      <pre className="mono">{lines.map((l, i) => <div key={i}><i>{i + 1}</i>{l || ' '}</div>)}</pre>
    </div>
  );
}

function Build({ c }: { c: Ctx }) {
  const { v, live } = c;
  const log: Array<[string, string, 'ok' | 'run' | 'err' | '']> = [
    ['16:30:12', '$ npm run build:staff-search', ''],
    ['16:31:40', '✓ compiled 412 modules', 'ok'],
    ['16:36:05', '✓ tests 128 passed (ci-runner-03)', 'ok'],
    ['16:41:20', '✓ bundle 1.8 MB → release r-2026.12.06', 'ok'],
    ['16:46:30', '… waiting for release sign-off from IT', 'run'],
  ].filter(([at]) => t(at) <= v.clock) as Array<[string, string, 'ok' | 'run' | 'err' | '']>;
  if (live.danielOffline || !c.online) log.push([fmt(v.clock), 'ERR ci-runner-03 unreachable (ETIMEDOUT) · upload paused', 'err']);
  else if (v.release === 'acknowledged') log.push(['', '✓ sign-off received · deploying before the freeze', 'ok']);
  else if (v.release === 'deferred') log.push(['', '· release held until after the freeze', '']);
  else if (v.release === 'delegated') log.push(['', '· sign-off passed to the on-call lead', '']);
  const left = t('17:00') - v.clock;
  return (
    <div className="dk-build">
      <div className="dk-freeze"><span>Release freeze at 17:00</span><b>{left > 0 ? `${Math.ceil(left / 60)} min left` : 'Freeze in effect'}</b></div>
      <pre className="mono">{log.map(([at, l, k], i) => <div key={i} className={k}><i>{at}</i>{l}</div>)}</pre>
    </div>
  );
}

function Compose({ v, wave }: { v: ClientView; wave: boolean }) {
  return (
    <section className="dk-win dk-compose front" aria-label="Message being sent">
      <header className="dk-bar alarm"><Icon app="mail" size={15} /><span className="dk-bar-t">Sending…</span></header>
      <div className="dk-body">
        <dl>
          <dt>To</dt><dd className="mono">{wave ? 'daniel.wong@merbau.example' : 'tan.huimin@merbau.example + 11'}</dd>
          <dt>Subject</dt><dd>Please review updated payroll form</dd>
        </dl>
        <p>Hi, please check the updated form before 17:00:</p>
        <p><span className="dk-link mono">merbau-sso.payrol1.example/form</span></p>
        <div className="dk-why"><Noted /><span><Rich text={`Nobody is at the keyboard. This is sent from **${v.subjectInfo.first}'s** mailbox with the stolen session.`} /></span></div>
      </div>
    </section>
  );
}

function Lock({ v, who, title, line, extra }: { v: ClientView; who: (typeof PEOPLE)[PersonId]; title?: string; line: string; extra?: string }) {
  return (
    <div className="dk-screen dk-lock">
      <div className="dk-lock-in">
        <span className="dk-lock-clock">{fmt(v.clock, false)}</span>
        <b>{title ?? who.name}</b>
        <span>{line}</span>
        {extra && <span className="mono dk-ok">{extra}</span>}
      </div>
      <span className="dk-lock-host mono">{who.host}</span>
    </div>
  );
}

function notifications(o: { id: PersonId; v: ClientView; live: Live; isSubject: boolean; online: boolean; portCut: boolean; seen: boolean; openMail: (m: string) => void }) {
  const { id, v, live, isSubject, online, portCut } = o;
  const out: Array<{ key: string; title: string; body: string; tone?: 'warn' | 'calm'; onClick?: () => void }> = [];
  if (!online) out.push({ key: 'net', title: portCut ? 'Network cable unplugged' : 'No network access', body: portCut ? 'This PC lost its connection. It is still powered on.' : 'The floor network is down. Work is paused.', tone: 'warn' });
  if (id === 'daniel' && live.danielLure && !live.danielOffline && !o.seen) out.push({ key: 'fwd', title: `From ${v.subjectInfo.name}`, body: 'Please review updated payroll form', onClick: () => o.openMail('fwd') });
  if (isSubject && live.subject.kind === 'blocked') out.push({ key: 'blk', title: 'Blocked by endpoint protection', body: 'Dec_Payroll_Update.js moved to quarantine', tone: 'calm' });
  if (isSubject && live.subject.kind === 'misuse') {
    const s = live.subject;
    if (s.method) out.push({ key: 'm', title: 'New sign-in method added', body: 'Authenticator SM-A155F · 16:44', tone: 'warn' });
    if (s.rule) out.push({ key: 'r', title: 'Inbox rule "RSS" created', body: 'Hides mail containing "payroll" or "form"', tone: 'warn' });
    if (s.returned) out.push({ key: 'ret', title: 'New sign-in from another device', body: '203.0.113.77 · SM-A155F', tone: 'warn' });
  }
  return out.slice(-3);
}
