// Marcus, the IT security lead, talks you through every step of every lesson, so you are never left
// wondering what to do. One short line per step: what to do now, and why it matters. It opens when
// the step changes (once no panel is open), folds to his face when you click "Got it", and his face
// brings it back. Text only; the recorded voicemails stay in narration.tsx.
import { useEffect, useRef, useState } from 'react';
import type { ClientView } from '@shared/types';
import { useGame } from '../store';
import { portrait, portraitNow } from './portraits';
import { Rich } from './common';
import { nextTarget } from './HUD';
import { sfx } from '../audio';
import { currentCaption } from '../voice';
import { ranKnown } from './ran';

type Tip = { key: string; text: string; why?: string };

/** What Marcus says right now. Keyed so it re-opens only when the advice changes. */
export function marcusTip(v: ClientView, walk: boolean, coop: boolean): Tip | undefined {
  const who = v.subjectInfo?.first ?? 'them';
  if (walk) return { key: 'walk', text: 'Look around the office. **Click anything that looks like a risk**, then decide: is it really one?', why: 'Half of what looks risky is fine. Saying why is the skill.' };
  if (v.stage === 'debrief') return undefined;
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  if (v.stage === 'stage1') {
    const L = v.stage1;
    if (L.opened && !L.reported) return { key: 'self', text: 'You opened it. **Don\'t panic and don\'t hide it.** Follow the cards: work out what ran, cut the cable, call the helpdesk, report it.', why: 'The minutes after a click matter more than the click.' };
    const s1: Record<string, Tip> = {
      welcome: { key: 'welcome', text: 'Welcome in. **Click Amina** beside your desk to say hello.', why: 'She\'ll show you who to go to when something feels off.' },
      phone: { key: 'phone', text: 'That\'s your desk phone. **Click the receiver** and listen to the call.', why: 'Remember the number IT gives you. You\'ll want it later.' },
      practice: { key: 'practice', text: 'Click your monitor, open Mail and **press Report on the practice message**.', why: 'Knowing where Report is makes it easy when it counts.' },
      work: { key: 'work', text: 'Normal work first: **send Hui Min the claims form** she asked for.', why: 'Most email is fine. The skill is noticing the one that isn\'t.' },
      lure: { key: 'lure', text: 'A payroll email wants you to act today. **Open the sender details and read the full address** before anything else.', why: 'Unsure? Call Payroll on the directory number, never the one in the email.' },
      handover: { key: 'handover', text: 'Talk to each other the whole time. **Employee: click Amina. Trainee: click the handover note.**' },
      'welcome-call': { key: 'welcome-call', text: '**Trainee: call ext. 4431. Employee: answer your phone.** Read the welcome script out loud.' },
    };
    if (step && s1[step]) return s1[step];
    return { key: 's1-free', text: 'If anything looks off, **report it in Mail**. Reporting is never the wrong move.' };
  }
  const s2: Record<string, Tip> = {
    spot: { key: 'spot', text: 'Start at the **security desk**. Read the report, then the delivery record: **who got the email?**', why: 'Know what happened before you touch anything.' },
    identify: ['rin', 'amina', 'daniel'].every((p) => v.interviewed.includes(p)) ? { key: 'identify-name', text: 'You have heard everyone. At the **security desk**, name **who opened it**.', why: 'Your notes (J) keep what they said.' } : { key: 'identify', text: `Talk to **Rin, Amina and Daniel**. Then name **who opened it**. Your notes (J) keep what they said.`, why: 'People remember different parts. Thank whoever reported it.' },
    understand: { key: 'understand', text: `Opening isn't running. **Click ${who}'s PC tower** and read what its security software saw.`, why: 'Only the PC can tell you if the file actually ran.' },
    trace: { key: 'trace', text: 'Read the **asset tag** on that PC, then pick **the same ID** in Audit at the security desk.', why: 'Three tags on this floor look alike. Read every character.' },
    pin: { key: 'pin', text: 'Open the case file (C) and **pin the records that prove how it started**.', why: 'A case is a chain of facts, not a feeling.' },
    respond: ranKnown(v) === undefined ? { key: 'respond-check', text: `First find out: **did the file run?** Read the security record on ${who}'s PC tower.`, why: 'Ran: save evidence, cut off that one PC. Blocked: record it, leave it online.' } : { key: 'respond', text: ranKnown(v) ? `It ran. **Save the evidence first**, then cut off **only ${who}'s PC** at its port. Then lock the attacker out of the account.` : `It was blocked. **Record that and leave ${who}'s PC online.** Then clear the email from every inbox.`, why: ranKnown(v) ? 'Smallest cut that stops it. Never the whole floor.' : 'Match the response to the evidence.' },
    recover: { key: 'recover', text: `Get ${who} working: **check the spare PC is clean**, then move them onto it.`, why: 'Payroll closes at 17:00. Stopping the business has a cost too.' },
    meet: { key: 'meet', text: `**Employee: talk to ${who}. Trainee: read the report** in the Queue. Then tell each other what you found.` },
    link: { key: 'link', text: '**Employee: read the asset tag aloud. Trainee: filter Audit by that tag.**' },
  };
  const ran = ranKnown(v);
  const hands: Record<string, Tip> = {
    'h-meet': { key: 'h-meet', text: `${who} just reported a strange email and is waiting at your desk. **Click ${who} to talk.**`, why: 'People stop reporting if reporting gets them blamed.' },
    'h-witness': { key: 'h-witness', text: `Good. Now a second view: **ask ${who === 'Rin' ? 'Amina' : 'Rin'}** what they saw. They sit side by side.`, why: 'One memory is a lead. Two that agree is closer to a fact.' },
    'h-daniel': { key: 'h-daniel', text: `It spread: the attacker mailed the scam **from ${who}'s real account**, and Daniel got one. **Go and check on Daniel.**`, why: 'People trust a message from a colleague.' },
    'h-scene': { key: 'h-scene', text: `Now **${who}'s PC**. Click the tower and watch what the file did.`, why: 'Opening is not running. Only the PC can say.' },
    'h-bag': { key: 'h-bag', text: 'It ran. **Bag and seal the evidence** before anything changes.', why: 'Pull the cable first and you lose what the PC remembers.' },
    'h-cut': { key: 'h-cut', text: `Read the **asset tag** on the tower. Then pull **only that cable** in the network closet.`, why: 'Three tags on this floor look alike. Leave the uplink in.' },
    'h-account': ran === false
      ? { key: 'h-account-a', text: `Blocked, good. One sign-in was flagged. **Call ${who} back** from the security desk.`, why: 'Use the directory number, never one from the email.' }
      : { key: 'h-account', text: `They have ${who}'s password. At the **security desk**: remove their phone, sign everyone out, reset the password.`, why: 'In that order, or they walk straight back in.' },
    'h-audit': { key: 'h-audit', text: 'Attackers hide their tracks. On **Audit**, pick the PC\'s tag and **remove what they left**.', why: 'A hidden mail rule keeps working after the password changes.' },
    'h-purge': { key: 'h-purge', text: 'Six more people still have that email. **Remove it from all 7 inboxes** on Mail.', why: 'The next click is one inbox away.' },
    'h-recover': { key: 'h-recover', text: `${who} has no PC now. **Check the spare is clean**, then move them onto it.`, why: 'Payroll closes at 17:00. Stopping the work costs too.' },
  };
  if (step && hands[step]) return hands[step];
  if (step && s2[step]) return s2[step];
  if (v.tutorial.steps === 'hands' && v.stage === 'stage2') {
    if (!v.employees[v.subject]?.canWork) return hands['h-recover'];
    return { key: 'h-ticket', text: 'Good work. Now **write it up**: the incident ticket is at the security desk.', why: 'If it is not written down, the next shift starts from zero.' };
  }
  const t = nextTarget(v);
  if (v.pending?.length) return { key: 'calls', text: 'Something just came in. **Deal with calls and alerts as they arrive**, then come back to the case.' };
  return { key: `free-${t?.id ?? 'none'}`, text: t ? `Next, I'd go to **${t.label}**.` : 'When you\'re sure the risk is gone, **close the case** from the case file (C).', why: 'Watch the clock: payroll closes at 17:00.' };
}

/** Marcus's card on its own: his face, one line, an optional why, and "Got it", which folds it to a
 *  small "What now?" pill. It opens again when the advice (tipKey) changes. `hidden` keeps the folded
 *  state while something else has the floor. Below `openMin` px of width it starts folded and is
 *  marked `tight`, so a screen with no room for it (the Risk Lab on a phone) shows only the pill. */
export function MarcusCard({ tipKey, text, why, hidden, className = '', openMin = 0 }: { tipKey?: string; text?: string; why?: string; hidden?: boolean; className?: string; openMin?: number }) {
  const roomy = () => !openMin || window.matchMedia(`(min-width: ${openMin}px)`).matches;
  const [wide, setWide] = useState(roomy);
  const [open, setOpen] = useState(roomy);
  const lastKey = useRef<string | undefined>(undefined);
  const [face, setFace] = useState(() => portraitNow('marcus'));
  useEffect(() => { let live = true; void portrait('marcus').then((x) => { if (live && x) setFace(x); }); return () => { live = false; }; }, []);
  useEffect(() => {
    if (!openMin) return;
    const mq = window.matchMedia(`(min-width: ${openMin}px)`);
    const on = () => setWide(mq.matches);
    on(); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [openMin]);
  useEffect(() => {
    if (!tipKey || tipKey === lastKey.current) return;
    lastKey.current = tipKey;
    if (!roomy()) { setOpen(false); return; }
    setOpen(true);
    sfx('notify', { volume: 0.25 });
  }, [tipKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tipKey || !text || hidden) return null;
  const cls = `${className}${wide ? '' : ' tight'}`;
  const img = face ? <img src={face} alt="" /> : <span aria-hidden>MK</span>;
  if (!open) return (
    <button className={`marcus-fold ${cls}`} onClick={() => setOpen(true)} aria-label="What should I do? Ask Marcus">
      <span className="marcus-face">{img}</span><span>What now?</span>
    </button>
  );
  return (
    <aside className={`marcus ${cls}`} key={tipKey} role="status" aria-live="polite">
      <span className="marcus-face">{img}</span>
      <div className="marcus-b">
        <b className="marcus-n">Marcus <span>IT security lead</span></b>
        <p><Rich text={text} /></p>
        {why && <p className="marcus-why">{why}</p>}
        <button className="marcus-ok" onClick={() => setOpen(false)}>Got it</button>
      </div>
    </aside>
  );
}

export function MarcusGuide() {
  const v = useGame((s) => s.view)!;
  const walk = useGame((s) => s.walk);
  const mode = useGame((s) => s.mode);
  const panel = useGame((s) => s.panel);
  const story = useGame((s) => s.story);
  const tip = marcusTip(v, walk, mode === 'coop');
  // One voice at a time: while someone is talking in the dialogue box, the card waits.
  const [talking, setTalking] = useState(() => !!currentCaption());
  useEffect(() => { const t = window.setInterval(() => setTalking(!!currentCaption()), 200); return () => clearInterval(t); }, []);
  return <MarcusCard tipKey={tip?.key} text={tip?.text} why={tip?.why} hidden={!!panel || !!story || talking} />;
}
