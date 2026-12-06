// Moments: things that happen to you, and how you react.
// - SaveYourself (Lesson 1): you opened the scam file. Everyone clicks once; what you do in the
//   next minute matters more. Quick decisions, then report it.
// - LiveEvents (Lesson 2): the phone rings, an alert lands, someone walks over. The card stops
//   you, asks what you do, says what that choice causes, and saves the rule to your notes.
// Same paper-card language as the coach (coach.css). Portalled above panels.
import '../coach.css';
import '../moment.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ClientView } from '@shared/types';
import { useGame } from '../store';
import { dispatch, mixed, Rich } from './common';
import { RULES } from './lessonRules';
import { nextTarget } from './HUD';
import { chime, sfx } from '../audio';
import { ranKnown } from './ran';

type Kind = 'phone' | 'alert' | 'person' | 'self';
interface Opt { label: string; ok: boolean; why: string; act?: () => void }
interface Moment { id: string; kind: Kind; from: string; title: string; body: string; ask: string; opts: Opt[]; go?: boolean; tag?: string; hands?: boolean }

const answered = (v: ClientView, id: string) => id === 'self.unplug.do' ? !!v.stage1?.unplugged : (v.answers ?? []).some((a) => a.id === id && (a.ok || a.solved));

/* ───────────── Lesson 1: save yourself ───────────── */

function selfMoments(v: ClientView): Moment[] {
  const L = v.stage1;
  const ran = ranKnown(v) === true;
  const out: Moment[] = [];
  // SPOT: what just happened on your screen?
  out.push(ran
    ? { id: 'self.spot', kind: 'self', tag: 'Spot · what just happened?', from: 'Your PC, 16:39', title: 'You opened the ZIP. A login window popped up, then the file vanished.',
        body: 'It happens to careful people too. **What you do in the next few minutes matters more than the click.** First, read the signs.',
        ask: 'Which of these tells you something actually ran on your PC?',
        opts: [
          { label: 'A login window appeared right after opening a file', ok: true, why: 'Right. **Real sign-ins never pop up from a file you opened.** Something in that ZIP ran and drew it.' },
          { label: 'The email had a payroll subject and a deadline', ok: false, why: 'That made it a scam email, but it says nothing about **what happened on your PC**. Look at what appeared after you opened it.' },
          { label: 'Nothing ran: the file vanished', ok: false, why: 'Vanishing is a classic trick: the script **deletes itself to hide**. Gone from view is not gone.' },
        ] }
    : { id: 'self.spot', kind: 'self', tag: 'Spot · what just happened?', from: 'Your PC, 16:39', title: 'You opened the ZIP. A message said security blocked it.',
        body: '"Merbau security blocked a harmful file." Then the file vanished from your Downloads.',
        ask: 'Did anything run?',
        opts: [
          { label: 'Probably not, but only IT can confirm it', ok: true, why: 'Right. A block message is good news, **but IT should check the PC\'s own record** to be sure.' },
          { label: 'No, so there\'s nothing to do', ok: false, why: 'It was blocked on your PC, but **six other people got the same email**. IT needs to know.' },
          { label: 'Yes, it definitely ran', ok: false, why: 'The message says it was **blocked**. Don\'t guess either way: tell IT what you saw.' },
        ] });
  // UNDERSTAND: what does it mean?
  if (ran) out.push({ id: 'self.window', kind: 'self', tag: 'Understand · what was that window?', from: 'The "re-verify your login" window', title: 'What was that login window for?',
    body: L.typedPassword ? 'You **typed your password** into it.' : 'You **closed it without typing**. Good instinct.',
    ask: 'Why would a file show you a login box?',
    opts: [
      { label: 'To steal your Merbau password', ok: true, why: L.typedPassword ? 'Right. **Whoever sent it may now have your password**, and can sign in as you from anywhere.' : 'Right. It wanted your password. Closing it kept it safe, **but the script itself may still be running**.' },
      { label: 'A normal security re-check', ok: false, why: 'Merbau never asks you to sign in **from inside a file**. Real sign-ins happen in the browser or the system, not a pop-up from a ZIP.' },
      { label: 'To finish installing the payroll update', ok: false, why: 'Payroll files don\'t install anything or ask for logins. **That window was the scam.**' },
    ] });
  // RESPOND: secure the PC
  out.push(ran
    ? { id: 'self.pc', kind: 'self', tag: 'Respond · your PC', from: 'Something is running', title: 'The script may be sending data out right now.',
        body: 'Every minute it stays online, it can take more. But **switching it off destroys the evidence** IT needs.',
        ask: 'What do you do with the PC?',
        opts: [
          { label: 'Pull the network cable out and leave the PC switched on', ok: true, why: 'Right. **Off the network stops it calling out; staying on keeps the evidence** in memory.' },
          { label: 'Shut it down', ok: false, why: 'Shutting down **wipes memory**: what ran and where it connected. Cut the network instead.' },
          { label: 'Restart it to clear it', ok: false, why: 'A restart **wipes the evidence** and the script can start again on boot.' },
          { label: 'Delete the email and the ZIP', ok: false, why: 'The script is already running. Deleting **hides the trail**, and six others still have the email.' },
        ] }
    : { id: 'self.pc', kind: 'self', tag: 'Respond · your PC', from: 'Your PC', title: 'What do you do with the PC?',
        body: 'Security blocked it, but IT will want to check.',
        ask: 'Pick one.',
        opts: [
          { label: 'Leave it as it is and tell IT', ok: true, why: 'Right. IT can read **the PC\'s own security record** and confirm the block.' },
          { label: 'Restart it to be safe', ok: false, why: 'A restart **wipes what IT would look at**, and doesn\'t make anything safer.' },
          { label: 'Delete the email and the ZIP', ok: false, why: 'Deleting **hides the evidence**, and six other people still have the email.' },
        ] });
  if (ran) out.push({ id: 'self.unplug.do', kind: 'self', tag: 'Respond · do it', from: 'Behind your PC', title: 'Pull the network cable.', body: '', ask: '', opts: [], hands: true });
  if (L.typedPassword) out.push({
    id: 'self.password', kind: 'self', tag: 'Respond · your password', from: 'Your account', title: 'They may have your password.',
    body: 'Someone could be **signing in as you** right now.',
    ask: 'What do you do about your password?',
    opts: [
      { label: 'Tell IT now; change it from a different device once they say', ok: true, why: 'Right. IT can **sign the attacker out**. Changing it on a clean device means the script can\'t see the new one.' },
      { label: 'Change it on this PC straight away', ok: false, why: 'This PC just ran their file. **It may record what you type.** Use another device, and tell IT.' },
      { label: 'Change it tonight from home', ok: false, why: '**An attacker with your password moves in minutes**, not hours. Tell IT now.' },
    ] });
  // RESPOND: reach IT the right way
  out.push({ id: 'self.reach', kind: 'self', tag: 'Respond · reach IT', from: 'Your desk', title: 'How do you reach IT?',
    body: ran ? 'Your PC is off the network now.' : 'IT needs to hear it from you.',
    ask: 'Pick one.',
    opts: [
      { label: 'Desk phone: the IT Helpdesk number in the staff directory', ok: true, why: 'Right. **A number you already trust.** Tell them the time and what you saw.',
        act: () => void dispatch('CALL_DIRECTORY', 'helpdesk') },
      { label: 'The support number printed in the payroll email', ok: false, why: 'That number belongs to **whoever wrote the email**. Use the staff directory.' },
      { label: 'Reply to the payroll email and ask', ok: false, why: 'A reply goes to **the scammer**, not IT.' },
    ] });
  out.push({
    id: 'self.tell', kind: 'self', tag: 'Respond · what you say', from: 'IT Helpdesk, on the line', title: '"What happened?"',
    body: 'IT can only help with what they know.',
    ask: 'What do you tell them?',
    opts: [
      { label: ran ? '"I opened it at 16:39, a login box appeared' + (L.typedPassword ? ', I typed my password' : '') + ', and I\'ve unplugged the cable."' : '"I opened it at 16:39 and a message said it was blocked."', ok: true, why: 'Right. **Time, what you saw, what you did.** Owning up in the first minutes is what limits the damage.' },
      { label: '"I got a weird email, but I didn\'t open it."', ok: false, why: 'Then IT looks in the wrong place. **Nobody is in trouble for owning up**; hiding it is what hurts.' },
      { label: '"Something\'s wrong with my PC."', ok: false, why: 'Too vague. Give them **the time, the file and what appeared**, so they know where to look.' },
    ] });
  return out;
}

/** Hands-on: pull your own network cable, leave the PC on. */
function UnplugCard({ onDone }: { onDone: () => void }) {
  const [out, setOut] = useState(false);
  const pull = () => {
    if (out) return;
    setOut(true); sfx('switch-2', { volume: 0.6 });
    void dispatch('UNPLUG_SELF');
    setTimeout(() => chime(), 380);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (out) onDone(); else pull(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
  return createPortal(
    <div className="moment-scrim">
      <section className="coachcard moment self" role="dialog" aria-label="Pull the network cable">
        <header className="moment-top"><span className="moment-kind"><KindIcon kind="self" />Save yourself</span><span className="moment-from">Behind your PC</span></header>
        <div className="coach-stage">
          <p className="coach-tag">Respond · do it</p>
          <h2 className="coach-q">{out ? 'Cable out. PC still on.' : <>Pull the <mark className="key">network cable</mark>. Leave the PC on.</>}</h2>
          <button className={`unplug ${out ? 'out' : ''}`} onClick={pull} disabled={out} aria-label={out ? 'Cable pulled' : 'Pull the network cable'}>
            <svg viewBox="0 0 320 170" aria-hidden>
              <rect x="20" y="14" width="190" height="142" rx="12" className="u-case" />
              <circle cx="186" cy="34" r="6" className="u-power" />
              <text x="38" y="40" className="u-lab">UA-1147 · back panel</text>
              <rect x="46" y="70" width="34" height="10" rx="2" className="u-port" /><rect x="46" y="88" width="34" height="10" rx="2" className="u-port" />
              <rect x="118" y="78" width="36" height="30" rx="4" className="u-jack" />
              <text x="118" y="124" className="u-lab">LAN</text>
              <g className="u-plug">
                <rect x="122" y="82" width="28" height="22" rx="3" className="u-plugbody" />
                <path d="M150 93 C 210 93, 230 130, 300 150" className="u-cable" />
              </g>
            </svg>
            <span className="unplug-hint">{out ? 'Off the network. The power light is still on, so the evidence stays in memory.' : 'Tap or click the plug to pull it out'}</span>
          </button>
        </div>
        <footer className={`coach-foot ${out ? 'right' : ''}`}>
          <p className="coach-hint">{out ? <b>Stopped it calling out, kept the evidence.</b> : 'Only the cable. Not the power.'}</p>
          <button className="coach-btn" disabled={!out} onClick={onDone}>Continue<kbd>Enter</kbd></button>
        </footer>
      </section>
    </div>, document.body);
}

export function SaveYourself() {
  const v = useGame((s) => s.view);
  if (!v || v.stage !== 'stage1' || !v.stage1) return null;
  const L = v.stage1;
  const reverifyOpen = L.reverifyShown && !L.typedPassword && !v.history.some((h) => h.text.startsWith('Closed the "re-verify"'));
  if (!L.opened || L.reported || reverifyOpen) return null;
  return <SelfFlow v={v} />;
}

function SelfFlow({ v }: { v: ClientView }) {
  const moments = useMemo(() => selfMoments(v), [v.stage1.typedPassword, v.variant]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(() => Math.max(0, moments.findIndex((m) => !answered(v, m.id))));
  const [done, setDone] = useState(() => moments.every((m) => answered(v, m.id)));
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!done || gone) return;
    const k = (e: KeyboardEvent) => { if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); setGone(true); useGame.getState().openPanel('monitor-rin', 'mail'); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [done, gone]);
  if (gone) return null;
  if (done) return createPortal(
    <div className="moment-scrim">
      <section className="coachcard moment self" role="dialog" aria-label="Report it now">
        <header className="moment-top"><span className="moment-kind"><KindIcon kind="self" />Save yourself</span></header>
        <div className="coach-stage">
          <h2 className="coach-q">Now <mark className="key">report it</mark>, and say you opened it.</h2>
          <p className="moment-body">Open Mail, press <b>Report</b> on the payroll email, and tick that you opened the attachment.</p>
        </div>
        <footer className="coach-foot">
          <p className="coach-hint">Owning up fast is the right move.</p>
          <button className="coach-btn" onClick={() => { setGone(true); useGame.getState().openPanel('monitor-rin', 'mail'); }}>Open Mail<kbd>Enter</kbd></button>
        </footer>
      </section>
    </div>, document.body);
  const m = moments[i];
  const next = () => { if (i + 1 < moments.length) setI(i + 1); else setDone(true); };
  if (m.hands) return <UnplugCard key={m.id} onDone={next} />;
  return <MomentCard key={m.id} m={m} step={[i + 1, moments.length]} onDone={next} />;
}

/* ───────────── Lesson 2: live events ───────────── */

function liveMoment(v: ClientView, trigger: string): Moment | undefined {
  const first = v.subjectInfo.first;
  const id = `live.${trigger}`;
  switch (trigger) {
    case 'EV-BACKUP': return { id, kind: 'alert', from: 'Network monitor, 16:44', title: '4.1 GB a minute leaving the Finance file server',
      body: 'Data is flowing from **FIN-FS-01** to a server called **VAULT-2**, well above normal.', ask: 'What do you do first?',
      opts: [
        { label: 'Check the change calendar for a scheduled job', ok: true, why: 'Right. It\'s **the Friday backup** (change CHG-2210, every week at 16:44). Not part of the attack.' },
        { label: 'Cut the file server off now', ok: false, why: 'That stops **the backup**, your recovery point, for a job that was approved. Check first.' },
        { label: 'Ignore it, you\'re busy', ok: false, why: 'Never ignore it. Here it\'s fine, but you only know that **after you check**.' },
      ] };
    case 'EV-HUIMIN-CALL': return { id, kind: 'phone', from: 'Tan Hui Min, HR · helpdesk line', title: '"Is this real?"',
      body: `"I just got a message from **${first}** asking me to review a payroll form. Is that real?"`, ask: 'What do you tell her?',
      opts: [
        { label: 'Thank her, tell her not to open it, and say you\'ll check', ok: true, why: `Right. She just told you **${first}'s account is sending mail**. That's a clue, and she stays safe.` },
        { label: '"It\'s from a colleague, so it\'s fine"', ok: false, why: `A real colleague's address **doesn't mean ${first} sent it**. Their account may be in someone else's hands.` },
        { label: '"Forward it to me so I can look"', ok: false, why: 'Forwarding spreads it again. **Ask her to leave it** and report it with the Report button.' },
      ] };
    case 'EV-SECOND-WAVE': return { id, kind: 'person', from: 'Daniel Wong, walking over', title: '"I got one too"',
      body: `"**${first}** just sent me a payroll form link as well. Is it legit?"`, ask: 'What do you say?',
      opts: [
        { label: `"Don't click it. ${first}'s account is being used by someone else."`, ok: true, why: 'Right. And it tells you **the attacker is still signed in**: sign them out next.' },
        { label: `"It's from ${first}, so it's safe"`, ok: false, why: `It came from **${first}'s real account**, which is exactly why it's dangerous. The attacker is using it.` },
      ], go: true };
    case 'EV-BEACON': return { id, kind: 'alert', from: 'Endpoint agent, 16:52', title: `${v.subjectInfo.asset} is reading saved passwords`,
      body: `The script on **${first}'s PC** just read the browser's saved passwords, and is still sending data out.`, ask: 'What now?',
      opts: [
        { label: 'Save its evidence, then cut only that PC off', ok: true, why: 'Right. **Evidence first, then the smallest cut** that stops it. Every minute online, it takes more.' },
        { label: 'Wait until payroll is done at 17:00', ok: false, why: 'Eight more minutes of a script **taking passwords**. Cut the one PC; payroll can move to a spare.' },
        { label: 'Take the whole floor offline', ok: false, why: 'That stops **every desk and the backup**. Only one PC is doing this.' },
      ], go: true };
    case 'EV-ATTACKER-RETURNS': return { id, kind: 'alert', from: 'Identity protection', title: 'They signed back in',
      body: `**${v.subjectInfo.user}** just signed in again, using a phone called **SM-A155F**: not ${first}'s.`, ask: 'Why did that work, and what do you do?',
      opts: [
        { label: 'Remove that phone from the account, then sign them out again', ok: true, why: 'Right. Signing out **ends a session**; their phone was **a key they kept**. Take the key away.' },
        { label: 'Reset the password again', ok: false, why: 'The password isn\'t how they got back in. **Their phone approves the sign-in.** Remove it.' },
      ], go: true };
    case 'EV-DIRECTOR-PRESSURE': return { id, kind: 'phone', from: 'Mr Lim, Finance Director', title: '"Do not take any Finance PC offline"',
      body: '"Whatever you are doing, **do not take any Finance PC offline** before 17:00. Payroll cannot slip."', ask: 'What do you tell him?',
      opts: [
        { label: 'Explain you\'ll act only on evidence, on the one affected PC, and payroll keeps running', ok: true, why: 'Right. **Explain the scope** calmly. Pressure doesn\'t change the evidence.' },
        { label: '"Understood, I\'ll leave everything online"', ok: false, why: 'If a PC is actively leaking data, **leaving it on is the bigger risk** to payroll.' },
        { label: '"Security comes first, I\'m shutting Finance down"', ok: false, why: 'That\'s more than the evidence supports, and **payroll would miss**. Cut only what you must.' },
      ] };
    case 'EV-NEW-LAPTOP': return { id, kind: 'alert', from: 'Identity protection', title: 'New device: daniel.wong',
      body: 'First sign-in from **DEV-LT-2207** on campus Wi-Fi. Risk: medium.', ask: 'Is this part of the attack?',
      opts: [
        { label: 'Check the helpdesk tickets first', ok: true, why: 'Right: **ticket HD-5512**, Daniel collected a replacement laptop at 16:40. Not a risk.' },
        { label: 'Lock Daniel\'s account', ok: false, why: 'Daniel just **got a new laptop from IT**. Locking him out breaks his release for nothing.' },
      ] };
    case 'EV-FAKE-IT-CALL': return { id, kind: 'phone', from: first, title: '"IT" rang their mobile',
      body: `"Someone from IT just rang my mobile asking me to **read out the code on my phone**. I said I'd call back."`, ask: `What do you tell ${first}?`,
      opts: [
        { label: '"Good call. Real IT never asks for codes. Don\'t read it out."', ok: true, why: 'Right. That was **the attacker** trying to get past the phone check.' },
        { label: '"That was probably us, go ahead"', ok: false, why: '**IT never asks for your code.** Reading it out lets the attacker straight in.' },
      ] };
    case 'EV-AMINA-OFFLINE': return { id, kind: 'person', from: 'Amina Rahman', title: '"My PC just dropped off"',
      body: '"My PC just dropped off the network and **I\'m mid-payroll**!" Her PC wasn\'t the affected one.', ask: 'What do you do?',
      opts: [
        { label: 'Own it: reconnect her right away and note it in the case', ok: true, why: 'Right. Mistakes happen in a response. **Fix it fast and record it.**',
          act: () => { const v2 = useGame.getState().view; if (v2?.segment === 'isolated') void dispatch('RESTORE_SEGMENT'); else void dispatch('RECONNECT_PORT', 'P3'); } },
        { label: 'Leave it, just to be safe', ok: false, why: 'Her PC **wasn\'t involved**. Keeping it off only stops payroll.' },
      ] };
    case 'EV-SUBJECT-OFFLINE': return { id, kind: 'person', from: first, title: '"I can\'t reach payroll"',
      body: `"I can't reach the payroll system, and **it closes at five**!"`, ask: `How do you keep ${first} working?`,
      opts: [
        { label: 'Set them up on the checked spare PC', ok: true, why: 'Right. **Contain the PC, not the person.** A verified spare keeps payroll moving.' },
        { label: '"Sorry, wait until Monday"', ok: false, why: 'Payroll would miss. **Security that stops the business** has a cost too.' },
      ], go: true };
  }
  return undefined;
}

export function LiveEvents() {
  const v = useGame((s) => s.view);
  const panel = useGame((s) => s.panel);
  const story = useGame((s) => s.story);
  const [seen, setSeen] = useState<string[]>([]);
  // Hands-on lessons have no quiz cards: events land in the feed and you deal with them in the room.
  if (!v || v.stage !== 'stage2' || panel || story || v.tutorial.steps === 'hands') return null;
  const due = v.events.map((e) => e.triggerId).filter((t, i, a) => a.indexOf(t) === i)
    .map((t) => liveMoment(v, t)).find((m) => m && !answered(v, m.id) && !seen.includes(m.id));
  if (!due) return null;
  return <MomentCard key={due.id} m={due} onDone={() => setSeen((s) => [...s, due.id])} ring />;
}

/* ───────────── the card ───────────── */

const KIND_LABEL: Record<Kind, string> = { phone: 'Incoming call', alert: 'New alert', person: 'Someone at your desk', self: 'Save yourself' };
function KindIcon({ kind }: { kind: Kind }) {
  const d = kind === 'phone' ? 'M6.6 3.2c.5-.3 1.1-.2 1.5.2l2.2 2.6c.4.5.4 1.2 0 1.7l-1.2 1.4c.9 1.9 2.5 3.6 4.4 4.6l1.4-1.2c.5-.4 1.2-.4 1.7 0l2.6 2.2c.4.4.5 1 .2 1.5l-1 1.8c-.5.8-1.4 1.2-2.3 1C9.9 17.9 6.1 14.1 5 8.9c-.2-.9.2-1.8 1-2.3z'
    : kind === 'alert' ? 'M10 3 18 17H2zM10 8v4M10 14.6h.01'
    : kind === 'person' ? 'M10 10a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM3.6 17.4c.8-3.2 3.4-5 6.4-5s5.6 1.8 6.4 5'
    : 'M10 2.4l6.2 2.4v4.6c0 4-2.7 6.9-6.2 8.2-3.5-1.3-6.2-4.2-6.2-8.2V4.8z';
  return <svg viewBox="0 0 20 20" aria-hidden><path d={d} /></svg>;
}

function MomentCard({ m: m0, step, onDone, ring }: { m: Moment; step?: [number, number]; onDone: () => void; ring?: boolean }) {
  const v = useGame((s) => s.view)!;
  // The right answer is not always first: a stable mix per question.
  const m = useMemo(() => ({ ...m0, opts: mixed(m0.opts, m0.id) }), [m0]);
  const [pick, setPick] = useState<number>();
  const [verdict, setVerdict] = useState<{ ok: boolean; why: string; plus?: number }>();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (ring) sfx(m.kind === 'phone' ? 'phone-ring' : 'notify', { volume: 0.5 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (verdict) btn.current?.focus({ preventScroll: true }); }, [verdict]);
  const rule = verdict?.ok ? RULES[m.id] : undefined;
  const target = m.go ? nextTarget(v) : undefined;

  const check = () => {
    if (pick === undefined) return;
    const o = m.opts[pick];
    const tried = (v.answers ?? []).some((a) => a.id === m.id);
    void dispatch('ANSWER', m.id, o.ok ? 'right' : 'wrong');
    if (o.ok) { o.act?.(); chime(); } else sfx('error-2', { volume: 0.35 });
    setVerdict({ ok: o.ok, why: o.why, plus: !RULES[m.id] ? undefined : o.ok ? 10 : tried ? undefined : -5 });
  };
  const cont = () => {
    if (!verdict) return;
    if (!verdict.ok) { setVerdict(undefined); setPick(undefined); return; }
    onDone();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!verdict && /^Digit[1-9]$/.test(e.code)) { const n = Number(e.code.slice(5)) - 1; if (n < m.opts.length) { e.preventDefault(); e.stopPropagation(); setPick(n); } }
      if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (verdict) cont(); else check(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const reason = verdict ? (verdict.ok ? verdict.why.replace(/^Right[.:]\s+/, '').replace(/^\w/, (c) => c.toUpperCase()) : verdict.why) : '';
  return createPortal(
    <div className="moment-scrim">
      <section className={`coachcard moment ${m.kind}`} role="alertdialog" aria-label={`${KIND_LABEL[m.kind]}: ${m.title}`}>
        <header className="moment-top">
          <span className="moment-kind"><KindIcon kind={m.kind} />{KIND_LABEL[m.kind]}</span>
          <span className="moment-from">{m.from}</span>
          {step && <span className="moment-step">{step[0]} of {step[1]}</span>}
        </header>
        <div className="coach-stage">
          {m.tag && <p className="coach-tag">{m.tag}</p>}
          <h2 className="coach-q">{m.title}</h2>
          {m.body && <p className="moment-body"><Rich text={m.body} /></p>}
          <p className="coach-tag moment-ask">{m.ask}</p>
          <div className="coach-choices" role="radiogroup" aria-label="Your reaction">
            {m.opts.map((o, i) => {
              const state = verdict ? (i === pick ? (o.ok ? 'right' : 'wrong') : 'dim') : pick === i ? 'picked' : '';
              return <button key={o.label} role="radio" aria-checked={pick === i} className={`coach-choice ${state}`} disabled={!!verdict} onClick={() => setPick(i)} style={{ ['--i' as string]: i }}><kbd>{i + 1}</kbd><span>{o.label}</span></button>;
            })}
          </div>
        </div>
        <footer className={`coach-foot ${verdict ? (verdict.ok ? 'right' : 'wrong') : ''}${rule ? ' has-rule' : ''}`}>
          {verdict ? (
            <>
              <div className="coach-verdict" role="status">
                <span className="coach-mark" aria-hidden>{verdict.ok ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : <svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" /></svg>}</span>
                <div>
                  <h3>{verdict.ok ? 'Right' : 'Not quite'}{verdict.plus ? <span className={`coach-plus${verdict.plus < 0 ? ' minus' : ''}`}>{verdict.plus > 0 ? '+' : '−'}{Math.abs(verdict.plus)} points</span> : null}</h3>
                  <p><Rich text={rule ? reason.replace(/\*\*/g, '') : reason} /></p>
                </div>
              </div>
              {rule && (
                <div className="coach-learn">
                  <span className="coach-learn-k">You learned · {rule.skill}</span>
                  <p><Rich text={rule.rule} /></p>
                  <small>Saved to your notes</small>
                </div>
              )}
              <div className="moment-acts">
                {verdict.ok && target && <button className="moment-go" onClick={() => { onDone(); setTimeout(() => target.go(), 60); }}>Deal with it now · {target.label}</button>}
                <button ref={btn} className="coach-btn" onClick={cont}>{verdict.ok ? 'Continue' : 'Try again'}<kbd>Enter</kbd></button>
              </div>
            </>
          ) : (
            <>
              <p className="coach-hint">Pick one (keys 1–{m.opts.length}).</p>
              <button className="coach-btn" disabled={pick === undefined} onClick={check}>Check<kbd>Enter</kbd></button>
            </>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
