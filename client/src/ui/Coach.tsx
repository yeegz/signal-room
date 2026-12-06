// The guided security desk: one thing at a time.
// Each beat shows one record (with the fact that matters marked), asks one question, and answers
// right or wrong with the reason, like a lesson card. The full desk is one click away for free play.
import '../coach.css';
import '../record.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { decisionsOf, totalOf } from './results/decisions';
import { RULES, learnedRules } from './lessonRules';
import { IV_ACCENT, IV_JOBS, interviewNotes, type Who } from './Interview';
import { portrait, portraitNow } from './portraits';
import { HowItHappened } from './story';
import { chime, sfx } from '../audio';
import type { ClientView, SourceId, ViewEvidence } from '@shared/types';
import { fmt } from '@shared/time';
import { useGame } from '../store';
import { closePanel, dispatch, mixed, Rich } from './common';
import { nextTarget } from './HUD';
import { attemptsFor } from '../lib/attempts';
import { ranKnown } from './ran';

type Choice = { label: string; ok: boolean; why: string; who?: Who };
interface Beat {
  id: string;
  /** Lesson-step label shown above the question. */
  tag: string;
  prompt: string;
  /** Records to read for this beat; the first is shown as the record slip. */
  source?: SourceId;
  record?: string;
  /** Raw words in the record to mark. */
  mark?: string[];
  /** A slip written for this question (a look-alike that turns out to be fine), when no engine record fits. */
  raw?: { title: string; at: string; lines: string[]; plain?: string };
  choices?: Choice[];
  onRight?: () => Promise<string | undefined> | void;
  /** A beat whose action happens in the office (talk, a PC, the closet). */
  go?: boolean;
  note?: string;
}

/** Answer points: 10 for a question right first time, 5 if it took another try. */
export function answerPoints(answers: Array<{ id: string; ok: boolean; solved?: boolean }>) {
  const seen = new Map<string, number>();
  for (const a of answers) {
    if (!RULES[a.id] || seen.get(a.id)) continue;
    if (!seen.has(a.id)) seen.set(a.id, a.ok ? 10 : 0);
    else if (a.ok || a.solved) seen.set(a.id, 5);
  }
  return [...seen.values()].reduce((t, n) => t + n, 0);
}

const NAMES: Record<string, string> = { rin: 'Rin', amina: 'Amina', daniel: 'Daniel' };
const run = async (...steps: Array<Parameters<typeof dispatch>>) => {
  for (const s of steps) {
    const r = await dispatch(...s);
    if (!r.ok && r.message) return r.message.replace(/^!/, '');
  }
  return undefined;
};

/** Every beat the guided desk can show, in order, for where the lesson is now. */
function beatsFor(v: ClientView): Beat[] {
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  // Reading a record can finish a step before its question is asked: keep the previous step's
  // unanswered questions first, so the card finishes what it started.
  const i = step ? STEP_ORDER.indexOf(step) : STEP_ORDER.length;
  const prev = i > 0 ? STEP_ORDER[i - 1] : undefined;
  const carried = prev ? beatsForStep(v, prev, false).filter((b) => b.choices) : [];
  // Mix the choices (people choices keep their order: three faces side by side).
  const seed = String(attemptsFor(useGame.getState().lessonN === 1 ? 1 : 2).length);
  return [...carried, ...beatsForStep(v, step, !v.tutorial.active)].map((b) => (b.choices && !b.choices.some((c) => c.who) ? { ...b, choices: mixed(b.choices, b.id + seed) } : b));
}

function beatsForStep(v: ClientView, step: string | undefined, free: boolean): Beat[] {
  const s = v.subjectInfo;
  const first = s.first;
  const B = ranKnown(v) === true;
  const has = (id: string) => v.evidence.some((e) => e.id === id);
  const out: Beat[] = [];

  if (step === 'spot') {
    out.push({
      id: 'spot.report', tag: 'Spot', source: 'sec.queue', record: 'E-REPORT-01', mark: ['disappeared'],
      prompt: 'A report just reached the security desk. **What does it tell you for sure?**',
      choices: [
        { label: 'Someone in Finance opened something odd', ok: true, why: 'A report is what a person saw. Treat it as **a lead to check**, not proof.' },
        { label: 'A PC is infected', ok: false, why: 'Not yet. A report is what someone saw. **Only the PC\'s own security record** can say whether a file ran.' },
        { label: 'It\'s a false alarm', ok: false, why: 'Too early to say. **Every report is a lead**: check it before you decide.' },
      ],
    });
    out.push({
      id: 'spot.legit', tag: 'Spot · scam or genuine?', mark: ['payroll@merbau.example', 'none', 'passed'],
      raw: { title: 'Also in Finance inboxes today', at: '16:05', lines: [
        '16:05:10  DELIVERED  from payroll@merbau.example',
        '          subject    "Reminder: December payroll closes 17:00 today"',
        '          attachment none · links: none',
        '          sender check passed · sent from Merbau\'s own mail server',
      ] },
      prompt: 'Another payroll email reached Finance today. **Is this one a scam too?**',
      choices: [
        { label: 'No, this one is genuine', ok: true, why: 'Right: **not every payroll email is a scam.** Real address, no attachment, no link, and the sender check passed. Raising an alarm on it would waste everyone\'s time.' },
        { label: 'Yes, it mentions payroll and a deadline', ok: false, why: 'A deadline alone is not proof. This one comes from the **real merbau.example address**, has **no attachment or link**, and the sender check passed. It\'s the normal Friday reminder.' },
      ],
    });
    out.push({
      id: 'spot.mail', tag: 'Spot', source: 'sec.mail', record: 'E-MAIL-01', mark: ['Delivered', 'delivered', '7'],
      prompt: 'The mail system **delivered** the email to 7 Finance inboxes. Did 7 people open it?',
      choices: [
        { label: 'No, it only arrived', ok: true, why: '**Delivered only means it arrived.** Opening it is a separate step, and the file running is another. Each needs its own record.' },
        { label: 'Yes, all 7 opened it', ok: false, why: 'Delivered only means it **reached the inbox**. Nobody has to open an email for it to be delivered.' },
      ],
    });
  }

  if (step === 'identify') {
    const left = ['rin', 'amina', 'daniel'].filter((p) => !v.interviewed.includes(p));
    if (left.length) {
      out.push({ id: 'identify.talk', tag: 'Spot · who opened it?', go: true,
        prompt: `Before you name anyone, **hear from everyone**.`,
        note: `Each person saw something different. Still to talk to: ${left.map((p) => NAMES[p]).join(', ')}.` });
    } else {
      out.push({
        id: 'identify.who', tag: 'Spot · who opened it?',
        prompt: 'You\'ve heard everyone. **Who opened the scam email?**',
        choices: (['rin', 'amina', 'daniel'] as const).map((p) => ({
          label: NAMES[p], who: p, ok: p === v.subject,
          why: p === v.subject ? `Right. ${first}'s file **vanished after they opened it**. Others heard them say so.`
            : p === 'daniel' ? 'Daniel never got it. He\'s in web development, **not Finance**.'
            : `${NAMES[p]} saw the email but **says they didn't open it**. Who said their file vanished?`,
        })),
      });
      out.push({
        id: 'identify.where', tag: 'Spot · where did it come from?',
        prompt: 'And **where did the problem come from?**',
        choices: [
          { label: 'The payroll email with the ZIP file', ok: true, why: 'Right. The lookalike payroll email from **merbau-payrol1.example** is where it started.' },
          { label: 'A USB stick', ok: false, why: 'Nobody mentioned a USB stick today. Stick to **what people told you**.' },
          { label: 'Daniel\'s software release', ok: false, why: 'Daniel\'s release is ordinary work. **It never touched Finance.**' },
          { label: 'A fake IT phone call', ok: false, why: 'No one reported a call. The vanished file came **from an email attachment**.' },
        ],
        onRight: () => run(['IDENTIFY', v.subject, 'payroll-email']),
      });
    }
  }

  if (step === 'understand') {
    out.push({ id: 'understand.go', tag: 'Understand', go: true,
      prompt: `**Opening a file is not the same as it running.** Only ${first}'s PC can tell you if it ran.`,
      note: `Go to ${first}'s PC and read what its security software saw.` });
  }

  if (step === 'trace') {
    out.push({
      id: 'trace.vpn', tag: 'Understand · is this alert real?', mark: ['unfamiliar location', 'MERBAU-VPN'],
      raw: { title: 'Sign-in alert · daniel.wong', at: '16:12', lines: [
        '16:12:40  SIGN-IN   daniel.wong  OK  MFA: yes (his phone)',
        '          location  Singapore  ⚠ unfamiliar location',
        '          network   MERBAU-VPN gateway (sg-exit-2), company laptop DEV-WS-1174',
      ] },
      prompt: 'The sign-in system flagged Daniel. **Is this part of the attack?**',
      choices: [
        { label: 'No, it\'s the company VPN', ok: true, why: 'Right: **an alert is a question, not an answer.** "Singapore" is where the company VPN exits. His own laptop, his own phone approved it. Normal.' },
        { label: 'Yes, he signed in from abroad', ok: false, why: 'Look at the network line: it\'s **Merbau\'s own VPN gateway**, from his company laptop, approved on his phone. The location is the VPN\'s, not his.' },
      ],
    });
    if (!has('E-TAG')) out.push({ id: 'trace.tag.go', tag: 'Understand · trace the source', go: true,
      prompt: `Read the **ID sticker** (asset tag) on ${first}'s PC.`, note: 'You will look that ID up in the audit next.' });
    else out.push({
      id: 'trace.tag', tag: 'Understand · trace the source', source: 'sec.audit', record: 'E-TAG', mark: [s.asset],
      prompt: `This is the sticker on ${first}'s PC. **Which ID do you look up** in the audit?`,
      choices: ['UA-1147', 'UA-1174', 'UA-1417', 'UA-1190'].map((tag) => ({
        label: tag, ok: tag === s.asset,
        why: tag === s.asset ? 'Right. Now the PC and the account are linked: **the same machine, the same person**.' : 'Close, but not that one. Tags on this floor **look alike**: check the digits one by one.',
      })),
      onRight: () => run(['CORRELATE_DEVICE', undefined, s.asset]),
    });
  }

  if (step === 'pin') {
    out.push({
      id: 'pin.chain', tag: 'Build the case',
      prompt: 'Which two records show **how this started**?',
      choices: [
        { label: 'The mail delivery record and the PC\'s security record', ok: true, why: 'Right. One shows **it arrived**, the other shows **what happened on the PC**. Both are now pinned to the case.' },
        { label: 'The report and the backup alert', ok: false, why: 'The backup alert is **an approved change**, not part of the attack. Look for what arrived and what ran.' },
        { label: 'The sign-in log and Daniel\'s story', ok: false, why: 'Neither shows the start. Look for **what arrived** and **what the PC saw**.' },
      ],
      onRight: () => run(['PIN', 'E-MAIL-01'], ['PIN', 'E-EDR-01']),
    });
  }

  if (step === 'respond') {
    if (!B) out.push({
      id: 'respond.blocked', tag: 'Respond at the right size', record: 'E-EDR-01', mark: ['blocked', 'Blocked', 'quarantined'],
      prompt: `The security software **stopped the file** before it ran. What do you do with ${first}'s PC?`,
      choices: [
        { label: 'Record it as blocked and leave the PC online', ok: true, why: `Right. Nothing ran, so **there is nothing to cut off**. ${first} keeps working on payroll.` },
        { label: 'Cut its network port', ok: false, why: `Nothing ran. Cutting it off only **stops ${first} working** before the payroll deadline.` },
        { label: 'Take the whole floor offline', ok: false, why: 'That stops **every desk and the backup**, for a file that never ran.' },
      ],
      onRight: () => run(['ASSESS', 'endpoint', 'blocked']),
    });
    else if (!v.answers.some((a) => a.id === 'respond.ran' && (a.solved || a.ok))) out.push({
      id: 'respond.ran', tag: 'Respond at the right size', record: 'E-EDR-01', mark: ['executed', 'Executed', 'ran', 'audit'],
      prompt: `**The file ran** on ${first}'s PC. What comes first?`,
      choices: [
        { label: 'Save the PC\'s evidence, then cut only its port', ok: true, why: '**Evidence first, then the smallest cut** that stops the risk. Everyone else keeps working.' },
        { label: 'Restart the PC to stop it', ok: false, why: 'A restart **wipes what is in memory**: the evidence of what ran and where it connected.' },
        { label: 'Unplug the whole floor', ok: false, why: 'That takes **every desk and the backup** offline. Cut only the one PC.' },
      ],
    });
    else out.push({ id: 'respond.go', tag: 'Respond at the right size', go: true,
      prompt: v.evidencePreservedAt === undefined ? `Save the evidence: **collect the triage package** on ${first}'s PC.` : `Now cut off **only port ${s.port}** in the network closet.`,
      note: v.evidencePreservedAt === undefined ? 'It copies what is running and connected before anything changes.' : 'Leave the FLOOR-3 uplink alone. It feeds every desk.' });
  }

  if (step === 'recover') out.push({ id: 'recover.go', tag: 'Recover', go: true,
    prompt: `Get ${first} working again: **check the spare PC is healthy**, then move them onto it.` });

  if (free && v.stage === 'stage2') {
    const knew = (id: string) => v.answers.some((x) => x.id === id && (x.ok || x.solved));
    // Hands-on: the card teaches the move; you make it yourself, on the phone and at the security desk.
    if (!v.callback && knew('acct.callback')) out.push({ id: 'acct.callback.go', tag: 'Respond · do it', go: true,
      prompt: `Now do it: **call ${first} back** from the security desk phone, on the directory number.`, note: 'Pick up the receiver at the security desk, or use Call back on the Identity screen.' });
    else if (!v.callback) out.push({
      id: 'acct.callback', tag: 'Respond · check the sign-in', source: 'sec.identity', record: 'E-SIGNIN-01', mark: ['risk', 'flag'],
      prompt: `A sign-in to ${first}'s account was flagged. **How do you check it was really them?**`,
      choices: [
        { label: 'Call them on the number in the staff directory', ok: true, why: `Right. **A number you already trust**, not one from the message. ${first} confirms what they did.` },
        { label: 'Call the number in the payroll email', ok: false, why: 'That number came **from the scammer**. It would confirm whatever they want.' },
        { label: 'Reply to the email and ask', ok: false, why: 'A reply goes to **whoever controls that inbox**, maybe the attacker.' },
      ],
    });
    const a = v.account;
    const lockedOut = a.sessionsRevoked && a.authMethodRemoved && a.passwordReset;
    if (B && a.unknownMethodVisible && !lockedOut && knew('acct.lockout')) out.push({ id: 'acct.lockout.go', tag: 'Respond · do it', go: true,
      prompt: `Now lock them out yourself on the **Identity** screen: ${[!a.authMethodRemoved && '**remove their phone**', !a.sessionsRevoked && '**sign out every session**', !a.passwordReset && '**reset the password**'].filter(Boolean).join(', then ')}.`,
      note: 'Marcus\'s order: close the back door, end what is open, then change the key.' });
    else if (B && a.unknownMethodVisible && !lockedOut) out.push({
      id: 'acct.lockout', tag: 'Respond · lock the attacker out', source: 'sec.identity', record: 'E-AUTH-01', mark: ['SM-A155F', 'registered'],
      prompt: `The attacker added **their own phone** to ${first}'s account. Which steps lock them out?`,
      choices: [
        { label: 'Sign out every session, remove their phone, reset the password', ok: true, why: 'Right. **End the session, close the back door, change the key.** One alone isn\'t enough.' },
        { label: 'Just reset the password', ok: false, why: 'A new password **doesn\'t end a session that\'s already open**, and their phone still lets them back in.' },
        { label: 'Disable the account', ok: false, why: `That locks **${first} out too**, with payroll due at 17:00. Remove the attacker, not the worker.` },
      ],
    });
    if (!v.lurePurged && knew('mail.purge')) out.push({ id: 'mail.purge.go', tag: 'Respond · do it', go: true,
      prompt: 'Now do it: on the **Mail** screen at the security desk, **purge the scam email from all 7 inboxes**.' });
    else if (!v.lurePurged) out.push({
      id: 'mail.purge', tag: 'Respond · the other inboxes', source: 'sec.mail', record: 'E-MAIL-01',
      prompt: '**Six other people** still have the scam email. What now?',
      choices: [
        { label: 'Delete it from all 7 Finance inboxes', ok: true, why: 'Right. **Remove it before anyone else opens it.** Then thank the person who reported it.' },
        { label: 'Leave it, only one person opened it', ok: false, why: 'It is **still one click away** for six people. Remove it.' },
      ],
    });
    if (!v.employees[v.subject]?.canWork) out.push({ id: 'recover.free', tag: 'Recover', go: true, prompt: `Get ${first} working again: **check the spare PC**, then move them onto it.` });
    else out.push({
      id: 'close.what', tag: 'Close the case',
      prompt: 'Last step. **What happened today?**',
      choices: [
        { label: 'The file was blocked. The account is safe.', ok: !B, why: !B ? 'Right. **Blocked, verified, cleaned up**, and payroll kept running.' : 'Look again: the PC record says **the file ran**, and a stranger added a phone to the account.' },
        { label: 'The file ran and an attacker used the account', ok: B, why: B ? 'Right. **It ran, the account was taken over**, and you shut both doors.' : 'Look again: the PC record says the file was **blocked**, and the callback confirmed the sign-in.' },
        { label: 'Nothing happened. It was a false alarm.', ok: false, why: 'Someone **did open a scam email**. Even when it\'s blocked, that is a real incident to record.' },
      ],
      onRight: () => run(['ASSESS', 'endpoint', B ? 'executed' : 'blocked'], ['ASSESS', 'account', B ? 'compromised' : 'legitimate'], ['ASSESS', 'outbound', B ? 'attacker' : 'legitimate']),
    });
  }
  return out;
}

/** A slip for a question-only record (same look as RecordSlip). */
function RawSlip({ raw, mark }: { raw: NonNullable<Beat['raw']>; mark?: string[] }) {
  const re = mark?.length ? new RegExp(`(${mark.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`) : undefined;
  return (
    <figure className="slip">
      <figcaption className="slip-head"><b>{raw.title}</b><span>{raw.at}</span></figcaption>
      <pre className="slip-raw">{raw.lines.map((l, i) => (
        <span key={i}>{re ? l.split(re).map((part, j) => (j % 2 ? <mark key={j}>{part}</mark> : part)) : l}{'\n'}</span>
      ))}</pre>
      {raw.plain && <p className="slip-plain"><Rich text={raw.plain} /></p>}
    </figure>
  );
}

/** The record as a printed slip: where it came from, the raw lines with the key words marked, then plain words. */
function RecordSlip({ ev, mark }: { ev: ViewEvidence; mark?: string[] }) {
  const [all, setAll] = useState(true);
  const lines = all ? ev.body.lines : ev.body.lines.slice(0, 4);
  const re = mark?.length ? new RegExp(`(${mark.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`) : undefined;
  return (
    <figure className="slip">
      <figcaption className="slip-head"><b>{ev.title}</b><span>{fmt(ev.at, false)}</span></figcaption>
      <pre className="slip-raw">{lines.map((l, i) => (
        <span key={i}>{re ? l.split(re).map((part, j) => (j % 2 ? <mark key={j}>{part}</mark> : part)) : l}{'\n'}</span>
      ))}</pre>
      {ev.body.lines.length > 4 && <button className="slip-more" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${ev.body.lines.length} lines`}</button>}
      {ev.body.plain && <p className="slip-plain"><Rich text={ev.body.plain} /></p>}
    </figure>
  );
}

const STEP_ORDER = ['spot', 'identify', 'understand', 'trace', 'pin', 'respond', 'recover'];

export function Coach({ onFull }: { onFull: () => void }) {
  const v = useGame((s) => s.view)!;
  const beats = useMemo(() => beatsFor(v), [v]);
  const answered = new Set(v.answers.filter((a) => a.solved || a.ok).map((a) => a.id));
  const live = beats.find((b) => !answered.has(b.id));
  // While a verdict shows, keep the answered beat on screen: a right answer moves the
  // engine on at once, but the learner must see why before Continue.
  const [held, setHeld] = useState<Beat>();
  const beat = held ?? live;
  const [pick, setPick] = useState<number>();
  const [verdict, setVerdict] = useState<{ ok: boolean; why: string; error?: string; plus?: number }>();
  const footRef = useRef<HTMLButtonElement>(null);
  const [journal, setJournal] = useState(false);
  const [bump, setBump] = useState(0);

  // Reset per beat; read the beat's records as it appears.
  useEffect(() => { setPick(undefined); setVerdict(undefined); if (beat?.source) void dispatch('INSPECT', beat.source); }, [beat?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (verdict) footRef.current?.focus({ preventScroll: true }); }, [verdict]);

  const ev = beat?.record ? v.evidence.find((e) => e.id === beat.record) : undefined;
  const target = nextTarget(v);
  const stepIx = v.tutorial.active ? Math.max(0, STEP_ORDER.indexOf(v.tutorial.current?.id ?? '')) : STEP_ORDER.length;
  const total = STEP_ORDER.length + 1;
  const tries = attemptsFor(useGame.getState().lessonN === 1 ? 1 : 2).length;
  const rule = verdict?.ok && beat ? RULES[beat.id] : undefined;
  const points = totalOf(decisionsOf(v));

  const check = async () => {
    if (!beat?.choices || pick === undefined) return;
    const c = beat.choices[pick];
    const tried = v.answers.some((a) => a.id === beat.id);
    setHeld(beat);
    void dispatch('ANSWER', beat.id, c.ok ? 'right' : 'wrong');
    let error: string | undefined;
    if (c.ok && beat.onRight) error = (await beat.onRight()) ?? undefined;
    setVerdict({ ok: c.ok, why: c.why, error, plus: !RULES[beat.id] ? undefined : c.ok ? 10 : tried ? undefined : -5 });
    if (c.ok && RULES[beat.id]) { chime(); setBump((n) => n + 1); } else if (!c.ok) sfx('error-2', { volume: 0.35 });
  };
  const cont = () => {
    if (!verdict) return;
    if (!verdict.ok) { setHeld(undefined); setVerdict(undefined); setPick(undefined); return; }
    if (beat?.id === 'close.what') { closePanel(); useGame.getState().set({ ticketOpen: true }); return; }
    // ANSWER(right) already moved the beat on; clear local state for the next one.
    setHeld(undefined); setVerdict(undefined); setPick(undefined);
  };
  const go = () => { if (!target) return; closePanel(); setTimeout(() => target.go(), 60); };

  // Keys: 1-3 to pick, Enter to check / continue.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'KeyJ' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); setJournal((j) => !j); return; }
      if (journal || !beat) return;
      if (beat.choices && !verdict && /^Digit[1-9]$/.test(e.code)) { const n = Number(e.code.slice(5)) - 1; if (n < beat.choices.length) { e.preventDefault(); e.stopPropagation(); setPick(n); } }
      if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (verdict) cont(); else if (beat.go) go(); else void check(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); if (journal) setJournal(false); else closePanel(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [journal]);

  let body: ReactNode;
  if (!beat) body = (
    <div className="coach-stage" key="none">
      <p className="coach-tag">Security desk</p>
      <h2 className="coach-q">Nothing to decide here right now.</h2>
      {target && <p className="coach-note">Next: {target.label}.</p>}
    </div>
  );
  else body = (
    <div className="coach-stage" key={beat.id}>
      <p className="coach-tag">{beat.tag}</p>
      <h2 className="coach-q"><Rich text={beat.prompt} /></h2>
      {beat.record && (ev ? <RecordSlip ev={ev} mark={beat.mark} /> : <div className="slip slip-wait">Loading the record…</div>)}
      {beat.raw && <RawSlip raw={beat.raw} mark={beat.mark} />}
      {beat.note && <p className="coach-note"><Rich text={beat.note} /></p>}
      {beat.choices && (
        <div className={`coach-choices${beat.choices.some((c) => c.who) ? ' people' : ''}`} role="radiogroup" aria-label="Your answer">
          {beat.choices.map((c, i) => {
            const state = verdict ? (i === pick ? (c.ok ? 'right' : 'wrong') : 'dim') : pick === i ? 'picked' : '';
            return (
              <button key={c.label} role="radio" aria-checked={pick === i} className={`coach-choice ${state}`} disabled={!!verdict} onClick={() => setPick(i)} style={{ ['--i' as string]: i }}>
                <kbd>{i + 1}</kbd>{c.who ? <PersonChoice who={c.who} name={c.label} /> : <span>{c.label}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="scrim coach-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) closePanel(); }}>
      <section className="coachcard" role="dialog" aria-label="Security desk, guided">
        <header className="coach-top">
          <button className="coach-x" onClick={closePanel} aria-label="Close the security desk">
            <svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
          </button>
          <div className="coach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={stepIx} aria-label={`Lesson 2, step ${Math.min(stepIx + 1, total)} of ${total}`}>
            {Array.from({ length: total }, (_, i) => <i key={i} className={i < stepIx ? 'done' : i === stepIx ? 'now' : ''} />)}
          </div>
          <span className={`coach-pts${bump ? ' bump' : ''}`} key={`p${bump}`} title="Your score: good moves and right answers add points, costly moves take them away"><svg viewBox="0 0 20 20" aria-hidden><path d="M10 2.6l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 7.9l5-.7z" /></svg><b>{points}</b> points</span>
          <span className="coach-step">Step {Math.min(stepIx + 1, total)} of {total}{tries ? ` · try ${tries + 1}` : ''}</span>
          <button className={`coach-notes${bump ? ' bump' : ''}`} key={`n${bump}`} onClick={() => setJournal(!journal)} aria-expanded={journal}>
            <svg viewBox="0 0 20 20" aria-hidden><path d="M5 2.8h9.2a1.6 1.6 0 0 1 1.6 1.6v11.2a1.6 1.6 0 0 1-1.6 1.6H5zM5 2.8v14.4M8 6.6h5M8 9.6h5" /></svg>Notes<kbd>J</kbd>
          </button>
          <button className="coach-full" onClick={onFull}>Full desk</button>
        </header>
        {body}
        {journal && <Journal v={v} onClose={() => setJournal(false)} />}
        <footer className={`coach-foot ${verdict ? (verdict.ok ? 'right' : 'wrong') : ''}${rule ? ' has-rule' : ''}`}>
          {verdict ? (
            <>
              <div className="coach-verdict" role="status">
                <span className="coach-mark" aria-hidden>
                  {verdict.ok
                    ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    : <svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" /></svg>}
                </span>
                <div>
                  <h3>{verdict.ok ? (verdict.error ? 'Right idea' : 'Right') : 'Not quite'}{verdict.plus ? <span className={`coach-plus${verdict.plus < 0 ? ' minus' : ''}`}>{verdict.plus > 0 ? '+' : '−'}{Math.abs(verdict.plus)} points</span> : null}</h3>
                  {/* With a rule below, the reason stays plain so only the lesson is highlighted. */}
                  <p><Rich text={(() => { const t = verdict.error ? `${verdict.why} ${verdict.error}` : verdict.why; const u = verdict.ok ? t.replace(/^Right[.:]\s+/, '').replace(/^\w/, (m) => m.toUpperCase()) : t; return rule ? u.replace(/\*\*/g, '') : u; })()} /></p>
                </div>
              </div>
              {rule && (
                <div className={`coach-learn skill-${rule.skill.toLowerCase()}`}>
                  <span className="coach-learn-k"><SkillIcon skill={rule.skill} />You learned · {rule.skill}</span>
                  <p><Rich text={rule.rule} /></p>
                  <small>Saved to your notes</small>
                </div>
              )}
              <button ref={footRef} className="coach-btn" onClick={cont}>{verdict.ok ? (beat?.id === 'close.what' ? 'File the case' : 'Continue') : 'Try again'}<kbd>Enter</kbd></button>
            </>
          ) : beat?.go ? (
            <>
              <p className="coach-hint">This happens in the office, not at the desk.</p>
              {target && <button className="coach-btn" onClick={go}>Take me there · {target.label}<kbd>Enter</kbd></button>}
            </>
          ) : beat?.choices ? (
            <>
              <p className="coach-hint">{beat.choices.some((c) => c.who) ? <>Not sure? <button className="coach-link" onClick={() => setJournal(true)}>Open your notes</button> to see what each person said.</> : <>Pick one{beat.choices.length > 1 ? ` (keys 1–${beat.choices.length})` : ''}.</>}</p>
              <button className="coach-btn" disabled={pick === undefined} onClick={() => void check()}>Check<kbd>Enter</kbd></button>
            </>
          ) : (
            <>
              <span />
              {target && <button className="coach-btn" onClick={go}>Take me there · {target.label}</button>}
            </>
          )}
        </footer>
      </section>
    </div>
  );
}


/* ───────────── people, skills and the journal ───────────── */

const usePortrait = (id: string) => {
  const [u, setU] = useState(() => portraitNow(id));
  useEffect(() => { let live = true; void portrait(id).then((x) => { if (live && x) setU(x); }); return () => { live = false; }; }, [id]);
  return u;
};

/** A person as an answer: their face, name and job, so you pick the person, not a word. */
function PersonChoice({ who, name }: { who: Who; name: string }) {
  const url = usePortrait(who);
  return (
    <span className="coach-person" style={{ ['--acc' as string]: IV_ACCENT[who] }}>
      <span className="coach-face">{url && <img src={url} alt="" draggable={false} />}</span>
      <span className="coach-person-t"><b>{name}</b><small>{IV_JOBS[who]}</small></span>
    </span>
  );
}

function SkillIcon({ skill }: { skill: string }) {
  const d = skill === 'Spot' ? 'M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z'
    : skill === 'Understand' ? 'M8.6 14.6a5.6 5.6 0 1 1 0-11.2 5.6 5.6 0 0 1 0 11.2zM12.6 12.6l4.6 4.6'
    : 'M10 2.4l6.2 2.4v4.6c0 4-2.7 6.9-6.2 8.2-3.5-1.3-6.2-4.2-6.2-8.2V4.8zM7.2 10l2 2 3.8-4';
  return <svg className="coach-skill" viewBox="0 0 20 20" aria-hidden><path d={d} /></svg>;
}

const JOURNAL_TABS = [['people', 'What people said'], ['records', 'What the records show'], ['rules', 'What you learned']] as const;

/** Your notebook, one page at a time: what people told you, what the records proved, the rules you've learned. */
function Journal({ v, onClose }: { v: ClientView; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof JOURNAL_TABS)[number][0]>('people');
  const notes = interviewNotes();
  const byWho = (['rin', 'amina', 'daniel'] as Who[]).map((w) => ({ w, facts: notes.filter((n) => n.from === w) })).filter((g) => g.facts.length);
  const rules = learnedRules(v.answers);
  const ruleList = (['Spot', 'Understand', 'Respond'] as const).flatMap((k) => rules[k].map((r) => ({ ...r, skill: k })));
  return (
    <div className="coach-journal" role="dialog" aria-label="Your notes">
      <header className="cj-top">
        <h2>Your notes</h2>
        <button className="coach-x" onClick={onClose} aria-label="Close your notes"><svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg></button>
      </header>
      <nav className="cj-tabs" role="tablist">
        {JOURNAL_TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
      <div className="cj-page" key={tab}>
        {tab === 'people' && (byWho.length === 0
          ? <p className="cj-empty">Nothing yet. Talk to people in the office and what they tell you lands here.</p>
          : byWho.map(({ w, facts }) => (
            <section className="cj-who" key={w} style={{ ['--acc' as string]: IV_ACCENT[w] }}>
              <PersonChoice who={w} name={NAMES[w]} />
              <ul>{facts.map((f) => <li key={f.id}><Rich text={f.text} /></li>)}</ul>
            </section>
          )))}
        {tab === 'records' && <HowItHappened v={v} brief />}
        {tab === 'rules' && (ruleList.length === 0
          ? <p className="cj-empty">Answer a question right and its rule is saved here.</p>
          : <ol className="cj-rules">{ruleList.map((r) => (
            <li key={r.id} className={`skill-${r.skill.toLowerCase()}`}><span><SkillIcon skill={r.skill} />{r.skill}</span><p><Rich text={r.rule} /></p></li>
          ))}</ol>)}
      </div>
      <footer className="cj-foot"><button className="coach-btn" onClick={onClose}>Back to the question<kbd>J</kbd></button></footer>
    </div>
  );
}
