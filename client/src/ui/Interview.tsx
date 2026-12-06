import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ClientView } from '@shared/types';
import { TRAINEE } from '@shared/scenario/payrollFriday';
import { closePanel, dispatch, plainText, Rich, useView } from './common';
import { useGame, IS_PHONE } from '../store';
import { OUTFITS } from '../world/Characters';
import { Guard } from './Guard';
import { CAST, headBox, portrait, portraitNow } from './portraits';
import { hasIv, sayIv, stopIv } from '../ivVoice';
import { learned } from './learned';
import '../coach.css';
import '../interview.css';

/* ───────────────────────────── script ─────────────────────────────
   Three different conversations, three interviewing skills:
   Rin (reported it, anxious): thank the reporter, then open questions.
   Amina (deadline, defensive): no blame, specific time-anchored questions.
   Daniel (busy, sceptical): brief and concrete; ask about colleagues, not just "the email".
   Every line has a stable id for voice-over (see interviewLines()).                       */

export type Who = 'rin' | 'amina' | 'daniel';
type React3 = 'nod' | 'shake' | 'tilt' | 'gesture' | 'worried' | 'glance';
type Fact = { id: string; text: string };
type Say = { id: string; text: string };
type Ask = Say & { label?: string; good?: boolean };
type Answer = Say & { react: React3; facts?: Fact[]; next?: Ask };
type Topic = { id: string; asks: Ask[]; answer: (askId: string) => Answer; after?: string; release?: boolean };
/** What decides the words: who opened it, what they saw, whether Daniel got the 16:50 link. */
type Ctx = { S: 'rin' | 'amina'; saw: 'blocked' | 'typed' | 'closed'; wave: boolean; release: boolean; openedAt: string;
  /** What the trainee has already done, so people answer in step with the case. */
  cut?: boolean; locked?: boolean; spare?: boolean; purged?: boolean };

export const IV_NAMES: Record<Who, string> = { rin: 'Rin Hassan', amina: 'Amina Rahman', daniel: 'Daniel Wong' };
export const IV_JOBS: Record<Who, string> = { rin: 'Payroll assistant, first day', amina: 'Payroll lead', daniel: 'Web developer' };
const FILES: Record<Who, string> = { rin: 'casual2-female', amina: 'suit-female', daniel: 'casual-male' };
export const IV_ACCENT: Record<Who, string> = { rin: '#d98c6a', amina: '#c9a978', daniel: '#6d8fb3' };
const NAMES = IV_NAMES, JOBS = IV_JOBS, ACCENT = IV_ACCENT;
const TIP: Record<Who, string> = {
  rin: 'Thank the person who reported it, then ask open questions.',
  amina: 'No blame, and anchor questions to a moment: "right after you opened it".',
  daniel: 'Ask about anything odd from colleagues, not just "the email". Check links with the sender another way.',
};
const first = (w: Who) => NAMES[w].split(' ')[0];
const A = TRAINEE.first;

export function contextOf(v: ClientView): Ctx {
  const lines = v.evidence.find((e) => e.source === 'subject.talk')?.body.lines.join(' ') ?? '';
  const saw = /typed my password|so I did/.test(lines) ? 'typed' : /without typing/.test(lines) ? 'closed' : 'blocked';
  const hm = lines.match(/(\d{1,2}):(\d{2})/);
  const openedAt = hm ? `${Number(hm[1]) < 12 ? Number(hm[1]) + 12 : hm[1]}:${hm[2]}` : v.subject === 'amina' ? '16:38' : '16:39';
  return { S: v.subject, saw, wave: v.events.some((e) => e.id === 'EV-SECOND-WAVE') || (v.tutorial.steps === 'hands' && v.evidence.some((e) => e.id === 'E-TRACE-01') && !!v.account?.authMethodRemoved), release: v.events.some((e) => e.id === 'EV-DANIEL-REQ'), openedAt,
    cut: v.ports[v.subjectInfo.asset] === 'isolated', locked: !!v.account?.authMethodRemoved, spare: !!v.spare?.verified, purged: !!v.lurePurged };
}

const GREET: Record<Who, (c: Ctx) => Say> = {
  rin: (c) => c.S === 'rin' ? { id: 'iv.rin.a.greet.subject', text: `Hi… ${A}? Is this about that payroll email?` } : { id: 'iv.rin.a.greet', text: `Hi! ${A}, right? Is this about the email I reported?` },
  amina: () => ({ id: 'iv.amina.a.greet', text: `${A}. Payroll closes at five. What is it?` }),
  daniel: () => ({ id: 'iv.daniel.a.greet', text: `Hey ${A}. Quick one? I'm mid-build.` }),
};

function rinScript(c: Ctx): Topic[] {
  if (c.S === 'rin') {
    const after: Record<Ctx['saw'], Answer> = {
      blocked: { id: 'iv.rin.a.after.blocked', text: 'A message said Merbau security **blocked** it. Then the file was just gone.', react: 'worried', facts: [{ id: 'saw', text: 'Rin saw a **"blocked" message**, then the file vanished.' }] },
      typed: { id: 'iv.rin.a.after.typed', text: 'A window asked me to re-verify my login, so I **typed my password**. Then the file was gone.', react: 'worried', facts: [{ id: 'saw', text: 'Rin saw a "re-verify your login" window and **typed her password**.' }] },
      closed: { id: 'iv.rin.a.after.closed', text: 'A window asked me to re-verify my login. I **closed it without typing**. Then the file was gone.', react: 'nod', facts: [{ id: 'saw', text: 'Rin saw a re-verify window and **closed it without typing**.' }] },
    };
    const opened: Answer = { id: 'iv.rin.a.opened', text: "I… **I opened the zip** a few minutes after it came in. I'm so sorry.", react: 'worried', facts: [{ id: 'opened', text: `Rin **opened the ZIP at about ${c.openedAt}**.` }] };
    return [
      { id: 'open', asks: [
        { id: 'iv.rin.q.thank', label: 'Thank her', good: true, text: "Thanks for talking to me, Rin. Nobody's in trouble. What happened with that email?" },
        { id: 'iv.rin.q.grill', label: 'Interrogate', text: 'Did you open the scam email?' }],
        answer: (q) => q === 'iv.rin.q.grill' ? { id: 'iv.rin.a.scared', text: 'I… maybe? Am I going to get fired?', react: 'worried', next: { id: 'iv.rin.q.reassure', label: 'Reassure her', good: true, text: "You're not in trouble. Telling me is how we fix it fast." } } : opened },
      { id: 'after', after: 'open', asks: [
        { id: 'iv.rin.q.rightafter', label: 'Anchor to the moment', good: true, text: 'What did you see right after you opened it?' },
        { id: 'iv.rin.q.virus', label: 'Leading', text: 'So you got a virus?' }],
        answer: (q) => q === 'iv.rin.q.virus' ? { id: 'iv.rin.a.dunno', text: "I don't know! Did I?", react: 'worried', next: { id: 'iv.rin.q.rightafter', label: 'Anchor to the moment', good: true, text: 'What did you see right after you opened it?' } } : after[c.saw] },
      { id: 'device', after: 'open', asks: [{ id: 'iv.rin.q.device', good: true, text: 'Have you signed in anywhere else today?' }],
        answer: () => ({ id: 'iv.rin.a.device', text: 'Only my iPhone. At **4:41** I checked the payroll calendar on it.', react: 'nod', facts: [{ id: 'phone', text: 'Rin: the **16:41 sign-in was her own iPhone**.' }] }) },
    ];
  }
  const account: Answer = { id: 'iv.rin.a.account', text: "Of course! It came in at **16:31**, 'Updated December payroll schedule: action needed', with a zip. It felt rushed, so I reported it and **didn't open the zip**.", react: 'nod',
    facts: [{ id: 'arrived', text: 'The scam email arrived at **16:31**: "Updated December payroll schedule: action needed".' }, { id: 'rin-clean', text: 'Rin **reported it without opening** the zip.' }] };
  const why: Answer = { id: 'iv.rin.a.why', text: "Two things. The sender was **merbau-payrol1**, with a digit one instead of an L. And it shouted **'action needed'** on a Friday afternoon.", react: 'nod',
    facts: [{ id: 'sender', text: 'Sender was **merbau-payrol1**: a digit one, not an L.' }, { id: 'urgent', text: 'The subject pushed urgency: **"action needed"**.' }] };
  return [
    { id: 'open', asks: [
      { id: 'iv.rin.q.thank.reporter', label: 'Thank her', good: true, text: 'Thanks for reporting that email, Rin. Can you walk me through it?' },
      { id: 'iv.rin.q.grill.reporter', label: 'Interrogate', text: 'Why did you report it? Did you click anything?' }],
      answer: (q) => q === 'iv.rin.q.grill.reporter' ? { id: 'iv.rin.a.scared.reporter', text: "I… no! I didn't click anything. Did I do something wrong?", react: 'worried', next: { id: 'iv.rin.q.sorry', label: 'Reassure her', good: true, text: 'No, you did exactly the right thing. Thank you. Take me through it.' } } : account },
    { id: 'why', after: 'open', asks: [
      { id: 'iv.rin.q.what', label: 'Open question', good: true, text: 'What made it feel off to you?' },
      { id: 'iv.rin.q.lead', label: 'Leading', text: 'It was the attachment, right?' }],
      answer: (q) => q === 'iv.rin.q.lead' ? { id: 'iv.rin.a.agree', text: 'Um, yes? I guess the attachment.', react: 'nod', next: { id: 'iv.rin.q.ownwords', label: 'Open question', good: true, text: 'In your own words: what made it feel off?' } } : why },
    { id: 'others', after: 'open', asks: [{ id: 'iv.rin.q.others', text: 'Did you notice anyone else deal with it?' }],
      answer: () => ({ id: 'iv.rin.a.heard.amina', text: 'Around 16:39 I heard Amina say **her payroll file had disappeared** after she opened it. She looked worried.', react: 'tilt', facts: [{ id: 'heard', text: 'Rin heard Amina say **the file vanished after she opened it** (~16:39).' }] }) },
  ];
}

function aminaScript(c: Ctx): Topic[] {
  const approach: Topic = { id: 'approach', asks: [
    { id: 'iv.amina.q.quick', label: 'Respect the deadline', good: true, text: "I'll be quick. Payroll matters. Two minutes?" },
    { id: 'iv.amina.q.stop', label: 'Pressure', text: "Stop what you're doing. This is a security incident." }],
    answer: (q) => q === 'iv.amina.q.stop'
      ? { id: 'iv.amina.a.cantstop', text: "I can't stop! Five hundred people get paid tonight.", react: 'worried', next: { id: 'iv.amina.q.sorry', label: 'Back off', good: true, text: "Sorry. Keep working, I'll be quick." } }
      : { id: 'iv.amina.a.go', text: 'Two minutes. Go.', react: 'glance' } };
  if (c.S === 'amina') {
    const opened: Answer = { id: 'iv.amina.a.opened', text: 'Yes. **I opened it around 4:38.** I thought it was from our payroll office.', react: 'worried', facts: [{ id: 'opened', text: `Amina **opened the ZIP at about ${c.openedAt}**.` }] };
    return [approach,
      { id: 'open', after: 'approach', asks: [
        { id: 'iv.amina.q.specific', label: 'Specific, no blame', good: true, text: "The 16:31 payroll email. Nobody's in trouble: did you open it?" },
        { id: 'iv.amina.q.accuse', label: 'Accuse', text: 'Did you open the scam email?' }],
        answer: (q) => q === 'iv.amina.q.accuse' ? { id: 'iv.amina.a.defensive', text: 'I… maybe? Am I in trouble?', react: 'worried', next: { id: 'iv.amina.q.reassure', label: 'Reassure her', good: true, text: "You're not in trouble. Reporting it is how we fix it fast." } } : opened },
      { id: 'after', after: 'open', asks: [{ id: 'iv.amina.q.rightafter', label: 'Anchor to the moment', good: true, text: 'What did you see right after you opened it?' }],
        answer: () => c.saw === 'typed'
          ? { id: 'iv.amina.a.after.B', text: 'A window asked me to re-verify my Merbau login, so **I typed my password**. Then the file vanished.', react: 'worried', facts: [{ id: 'saw', text: 'Amina saw a "re-verify your login" window and **typed her password**.' }] }
          : { id: 'iv.amina.a.after.A', text: 'A message said it was **blocked**. Then the file vanished.', react: 'tilt', facts: [{ id: 'saw', text: 'Amina saw a **"blocked" message**, then the file vanished.' }] } },
      { id: 'device', after: 'open', asks: [{ id: 'iv.amina.q.device', good: true, text: 'Have you signed in anywhere else today?' }],
        answer: () => c.saw === 'typed'
          ? { id: 'iv.amina.a.device.B', text: 'Only this PC and my iPhone. At **4:41** I checked the payroll calendar on the phone.', react: 'glance', facts: [{ id: 'phone', text: 'Amina: the **16:41 sign-in was her own iPhone**.' }] }
          : { id: 'iv.amina.a.device.A', text: 'Just my iPhone. At **4:41** I checked the payroll calendar at the café downstairs.', react: 'glance', facts: [{ id: 'phone', text: 'Amina: the **16:41 sign-in was her own iPhone**.' }] } },
    ];
  }
  return [approach,
    { id: 'saw', after: 'approach', asks: [
      { id: 'iv.amina.q.specific.clean', label: 'Specific', good: true, text: 'The 16:31 payroll schedule email: did you open it?' },
      { id: 'iv.amina.q.vague', label: 'Vague', text: 'Anything weird today?' }],
      answer: (q) => q === 'iv.amina.q.vague'
        ? { id: 'iv.amina.a.vague', text: "It's payroll Friday. Everything is weird.", react: 'glance', next: { id: 'iv.amina.q.specific.clean', label: 'Specific', good: true, text: 'The 16:31 payroll schedule email: did you open it?' } }
        : { id: 'iv.amina.a.clean', text: 'I saw it at half four. The address looked off, so I left it alone. **I didn\'t open anything.**', react: 'shake', facts: [{ id: 'amina-clean', text: 'Amina **did not open** it.' }] } },
    { id: 'heard', after: 'approach', asks: [{ id: 'iv.amina.q.around', label: 'Anchor to the moment', good: true, text: 'What happened around you just after that?' }],
      answer: () => ({ id: 'iv.amina.a.heard.rin', text: 'Around 16:39 Rin said **her payroll file vanished** after she opened it. Ask her.', react: 'glance', facts: [{ id: 'heard', text: 'Amina heard Rin say **the file vanished after she opened it** (~16:39).' }] }) },
    { id: 'normal', after: 'saw', asks: [
      { id: 'iv.amina.q.normal', label: 'Ask the expert', good: true, text: 'How does the real payroll schedule normally reach you?' },
      { id: 'iv.amina.q.zip', label: 'Leading', text: 'The schedule always comes as a ZIP, right?' }],
      answer: (q) => q === 'iv.amina.q.zip'
        ? { id: 'iv.amina.a.zip', text: 'A ZIP? No. Who told you that?', react: 'tilt', next: { id: 'iv.amina.q.normal', label: 'Ask the expert', good: true, text: 'How does the real payroll schedule normally reach you?' } }
        : { id: 'iv.amina.a.normal', text: '**Never as an attachment.** It comes through the HR portal, and HR pings me on chat when it is up.', react: 'nod', facts: [{ id: 'amina-normal', text: 'The real schedule **never arrives as a ZIP**: it comes through the HR portal.' }] } },
    { id: 'impact', after: 'saw', asks: [
      { id: 'iv.amina.q.need', label: 'Ask what the business needs', good: true, text: 'What does payroll need from IT in the next twenty minutes?' },
      { id: 'iv.amina.q.wait', label: 'Assume', text: 'Payroll can wait until Monday, can\'t it?' }],
      answer: (q) => q === 'iv.amina.q.wait'
        ? { id: 'iv.amina.a.wait', text: 'Five hundred people, Friday night. **No, it can\'t.**', react: 'worried', next: { id: 'iv.amina.q.need', label: 'Ask what the business needs', good: true, text: 'What does payroll need from IT in the next twenty minutes?' } }
        : c.spare
          ? { id: 'iv.amina.a.need.done', text: 'Rin is on the spare already? Then **we make five o\'clock.** Thank you.', react: 'nod', facts: [{ id: 'amina-need', text: 'Payroll runs from **any clean PC**: with Rin on the spare, it closes on time.' }] }
          : { id: 'iv.amina.a.need', text: 'Payroll runs from **any clean PC** on the shared drive. I just need **Rin back on one before five.**', react: 'gesture', facts: [{ id: 'amina-need', text: 'Payroll runs from **any clean PC**. Rin needs one **before 17:00**: a checked spare works.' }] } },
  ];
}

function danielScript(c: Ctx): Topic[] {
  const S = c.S === 'rin' ? 'Rin' : 'Amina';
  const broad: Answer = c.wave
    ? { id: `iv.daniel.a.colleague.wave.${c.S}`, text: `Actually, yes. ${S} sent me a payroll form link at ten to five. **From her real address**, so it looked fine. I haven't clicked it.`, react: 'tilt',
      facts: [{ id: 'colleague-link', text: `Daniel got a payroll link **from ${S}'s real account** at 16:50. A trusted sender makes it more dangerous.` }] }
    : { id: 'iv.daniel.a.colleague.none', text: "Nothing odd. Build bots and code reviews. **Nobody's sent me payroll stuff.**", react: 'shake', facts: [{ id: 'daniel-none', text: 'Daniel **got nothing payroll-related**: web team, not Finance.' }] };
  const topics: Topic[] = [
    { id: 'ask', asks: [
      { id: 'iv.daniel.q.colleague', label: 'Broad and concrete', good: true, text: 'Did you get anything odd from a colleague today?' },
      { id: 'iv.daniel.q.payroll', label: 'Too narrow', text: 'Did you get the payroll email?' }],
      answer: (q) => q === 'iv.daniel.q.payroll'
        ? { id: 'iv.daniel.a.no', text: "No. **Not in my inbox.** I'm web, not Finance.", react: 'shake', facts: [{ id: 'daniel-none', text: 'Daniel **never got the 16:31 email**: web team, not Finance.' }], next: { id: 'iv.daniel.q.colleague.then', label: 'Widen it', good: true, text: 'Anything odd from a colleague, then? Even from a real address?' } }
        : broad },
    { id: 'check', after: 'ask', asks: [{ id: 'iv.daniel.q.verify', label: 'Concrete', good: true, text: "If a colleague sends a link you didn't expect, what do you do?" }],
      answer: () => c.wave
        ? { id: `iv.daniel.a.verify.wave.${c.S}`, text: `Ping ${S} on chat first, yeah. **Check with them another way** before I touch it.`, react: 'nod', facts: [{ id: 'verify', text: 'Unexpected link from a colleague? **Check with the sender another way**, not by replying.' }] }
        : { id: 'iv.daniel.a.verify', text: 'Ask them another way, not by replying. **Check with the sender on a different channel.**', react: 'nod', facts: [{ id: 'verify', text: 'Unexpected link from a colleague? **Check with the sender another way**, not by replying.' }] } },
  ];
  if (c.wave) topics.push(
    { id: 'link', after: 'ask', asks: [
      { id: 'iv.daniel.q.readout', label: 'Look, don\'t touch', good: true, text: 'Don\'t click it. Can you read me the link?' },
      { id: 'iv.daniel.q.forward', label: 'Spread it', text: 'Forward it to me and I\'ll take a look.' }],
      answer: (q) => q === 'iv.daniel.q.forward'
        ? { id: 'iv.daniel.a.forward', text: 'Forward a phishing link? That just puts it in one more inbox.', react: 'tilt', next: { id: 'iv.daniel.q.readout.after', label: 'Look, don\'t touch', good: true, text: 'Fair. Then just read me the link?' } }
        : { id: 'iv.daniel.a.readout', text: '**merbau-sso.payrol1.example**/form. Huh. That is a **digit one** again, same as the 16:31 email.', react: 'gesture', facts: [{ id: 'daniel-link', text: `The link ${S} "sent" is the **same lookalike domain**: the attacker is writing from ${S}'s mailbox.` }] } },
    { id: 'vm', after: 'link', asks: [
      { id: 'iv.daniel.q.leave', label: 'Contain it', good: true, text: c.purged ? 'Leave it. I\'ve already pulled it from every inbox.' : 'Leave it. I\'m pulling it from every inbox now.' },
      { id: 'iv.daniel.q.vm', label: 'Let him poke it', text: 'Sure, open it in a VM and tell me what it does.' }],
      answer: (q) => q === 'iv.daniel.q.vm'
        ? { id: 'iv.daniel.a.vm', text: 'On the office network? You sure? **That is how it spreads.**', react: 'shake', next: { id: 'iv.daniel.q.leave.after', label: 'Contain it', good: true, text: 'You\'re right. Leave it. IT removes it from every inbox.' } }
        : c.purged
          ? { id: 'iv.daniel.a.leave.done', text: 'Yeah, **it\'s already gone** from my inbox. Fine by me.', react: 'nod', facts: [{ id: 'daniel-vm', text: 'Daniel left the link alone; **the purge already removed it**.' }] }
          : { id: 'iv.daniel.a.leave', text: 'Fine, **I won\'t touch it.** Tell me when it\'s gone.', react: 'nod', facts: [{ id: 'daniel-vm', text: 'Daniel will leave the link alone. **Purge it from every inbox** next.' }] } },
  );
  if (c.release) topics.push({ id: 'release', release: true, asks: [{ id: 'iv.daniel.q.release', text: 'About your release request…' }],
    answer: () => ({ id: 'iv.daniel.a.release', text: 'Staff search is ready. Freeze starts at five. Can I get sign-off?', react: 'gesture' }) });
  return topics;
}

const SCRIPT: Record<Who, (c: Ctx) => Topic[]> = { rin: rinScript, amina: aminaScript, daniel: danielScript };

/** Every interview line in every variant, for voice-over generation. */
export function interviewLines(): Array<{ id: string; speaker: 'arif' | Who; text: string }> {
  const out = new Map<string, { id: string; speaker: 'arif' | Who; text: string }>();
  const add = (speaker: 'arif' | Who, s: Say) => { if (!out.has(s.id)) out.set(s.id, { id: s.id, speaker, text: plainText(s.text) }); };
  for (const S of ['rin', 'amina'] as const) for (const saw of ['blocked', 'typed', 'closed'] as const) for (const wave of [false, true]) {
    if (S === 'amina' && saw === 'closed') continue;
    const c: Ctx = { S, saw, wave, release: true, openedAt: S === 'amina' ? '16:38' : '16:39' };
    for (const who of ['rin', 'amina', 'daniel'] as Who[]) {
      add(who, GREET[who](c));
      for (const t of SCRIPT[who](c)) for (const q of t.asks) {
        add('arif', q);
        const a = t.answer(q.id);
        add(who, a);
        if (a.next) { add('arif', a.next); add(who, t.answer(a.next.id)); }
      }
    }
  }
  return [...out.values()];
}

/* ───────────────────────────── memory (per lesson run) ───────────────────────────── */

type Line = { me: boolean; id: string; text: string; useful?: boolean };
type Talk = { lines: Line[]; done: string[]; pending?: { topic: string; ask: Ask } };
const talks = new Map<string, Talk>();
let notes: Array<Fact & { from: Who }> = [];
/** What people have told you so far this run (newest first), for the journal. */
export const interviewNotes = () => notes;
const talkOf = (w: Who, c: Ctx) => { let t = talks.get(w); if (!t) { const g = GREET[w](c); t = { lines: [{ me: false, ...g }], done: [] }; talks.set(w, t); } return t; };

/* ───────────────────────────── 3D stage ───────────────────────────── */

type Shot = 'wide' | 'ots' | 'close';
type Beat = { kind: React3; at: number } | null;
const PERSON_POS = new THREE.Vector3(0, 0, 0);
// Arif stands front-left of the subject; every camera stays on the right of the line between them (180° rule)
const ARIF_POS = new THREE.Vector3(-0.8, 0, 1.9);
const FACE_YOU = Math.atan2(ARIF_POS.x, ARIF_POS.z); // the subject looks at Arif
const LOOK_AWAY = FACE_YOU + 0.55;
/** Subject's head, measured from the posed model (world space). */
type Measure = { top: number; bottom: number; cx: number; cz: number };

/**
 * One character. Idle breathing runs only while something is happening (a question, an answer,
 * a reaction) and eases to a still pose a few seconds after, so nothing loops forever.
 */
function Figure({ file, colors, pos, rotY, talking, beat, wake, onMeasure, manner }: { file: string; colors: Record<string, string>; pos: THREE.Vector3; rotY: number; talking?: boolean; beat?: Beat; wake?: number; onMeasure?: (m: Measure) => void; manner?: Who }) {
  const { scene, animations } = useGLTF(`${import.meta.env.BASE_URL}assets/characters/${file}.glb`);
  const model = useMemo(() => {
    const m = skeletonClone(scene) as THREE.Object3D;
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((mat) => {
        const c = (mat as THREE.MeshStandardMaterial).clone();
        const key = Object.keys(colors).find((k) => c.name.toLowerCase().includes(k.toLowerCase()));
        if (key) c.color.set(colors[key]);
        c.roughness = 0.75;
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });
    return m;
  }, [scene, colors]);
  const group = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, group);
  const idle = actions['CharacterArmature|Idle'];
  useEffect(() => { idle?.reset().play(); if (idle) idle.time = 1.1; }, [idle]);
  const awake = useRef(performance.now());
  const measured = useRef(false);
  useEffect(() => { awake.current = performance.now(); }, [wake, talking, beat]);
  // Idle doesn't drive Head/Torso/arms, so reactions are set from their rest pose each frame
  const rest = useRef<Record<string, THREE.Euler>>({});
  const reduced = useGame((s) => s.settings.reducedMotion);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const now = performance.now();
    const g = group.current;
    if (g) g.rotation.y = reduced ? rotY : THREE.MathUtils.damp(g.rotation.y, rotY, 5, dt);
    // Daniel leans back: a held posture, not a loop
    if (g && manner === 'daniel') g.rotation.x = -0.07;
    if (idle) idle.timeScale = reduced ? 0 : THREE.MathUtils.damp(idle.timeScale, talking || now - awake.current < 3500 ? 1 : 0, 2.5, dt);
    const get = (n: string) => model.getObjectByName(n) ?? model.getObjectByName(n.replace('.', ''));
    const bones = { head: get('Head'), torso: get('Torso'), arm: get('UpperArm.R'), fore: get('LowerArm.R') };
    for (const [k, b] of Object.entries(bones)) if (b && !rest.current[k]) rest.current[k] = b.rotation.clone();
    for (const [k, b] of Object.entries(bones)) if (b && rest.current[k]) b.rotation.copy(rest.current[k]);
    if (onMeasure && !measured.current && g) {
      g.updateMatrixWorld(true);
      const b = headBox(model);
      if (b) { measured.current = true; const c = b.getCenter(new THREE.Vector3()); onMeasure({ top: b.max.y, bottom: b.min.y, cx: c.x, cz: c.z }); }
    }
    if (reduced) return;
    const { head, torso, arm, fore } = bones;
    // speaking, per person, only while the line plays: Rin nods and fidgets, Amina talks with a hand,
    // Daniel barely moves. Amina glances at her screen once after each exchange.
    if (talking) {
      const s = Math.sin(now / 260);
      if (manner === 'rin') {
        if (head) head.rotation.x += s * 0.08;
        if (fore) fore.rotation.z += 0.25 + Math.sin(now / 180) * 0.12;
      } else if (manner === 'daniel') {
        if (head) head.rotation.x += s * 0.02;
      } else {
        if (head) head.rotation.x += s * 0.04;
        if (arm) { arm.rotation.z += 0.32 + Math.sin(now / 520) * 0.08; arm.rotation.x -= 0.2; }
        if (fore) fore.rotation.z += 0.3;
      }
    }
    if (manner === 'amina' && head) {
      const g2 = (now - awake.current) / 1000 - 1.6; // one glance toward her desk, then back
      if (g2 > 0 && g2 < 1.4) head.rotation.y += 0.42 * Math.sin(Math.PI * g2 / 1.4);
    }
    if (!beat) return;
    const dur = beat.kind === 'worried' ? 2.4 : 1.4;
    const e = (now - beat.at) / 1000 / dur;
    if (e < 0 || e >= 1) return;
    const env = Math.sin(Math.PI * Math.min(1, e * 1.1));
    if (beat.kind === 'nod' && head) head.rotation.x += Math.sin(e * Math.PI * 4) * 0.16 * env;
    if (beat.kind === 'shake' && head) head.rotation.y += Math.sin(e * Math.PI * 5) * 0.22 * env;
    if (beat.kind === 'tilt' && head) head.rotation.z += 0.2 * env;
    if (beat.kind === 'worried') { if (head) head.rotation.x += 0.28 * env; if (torso) torso.rotation.x -= 0.12 * env; }
    if (beat.kind === 'glance' && head) head.rotation.y += 0.45 * env;
    if (beat.kind === 'gesture') { if (torso) torso.rotation.y += 0.25 * env; if (arm) { arm.rotation.z += 0.8 * env; arm.rotation.x -= 0.45 * env; } if (fore) fore.rotation.z += 0.4 * env; }
  });
  return <group ref={group} position={pos} rotation={[0, rotY, 0]}><primitive object={model} /></group>;
}

type Pose = { pos: THREE.Vector3; aim: THREE.Vector3; ox: number; oy: number };
const FOV = 34;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // easeInOutCubic

/**
 * Interview coverage, all from the right of the subject–Arif line, camera at the subject's eye height with level pitch.
 * wide/close: medium close-up (top of head with ~10% headroom to mid-chest), subject on the right third looking
 * left into open space; close is a ~10% push. ots: over Arif's right shoulder, his shape soft in the left corner.
 * The frame is placed with a lens shift (view offset), never by tilting, so verticals stay straight.
 */
function poseFor(shot: Shot, m: Measure): Pose {
  const H = m.top - m.bottom;
  const eyeY = m.top - Math.min(0.34, H * 0.5);
  const eye = new THREE.Vector3(m.cx, eyeY, m.cz);
  const toArif = new THREE.Vector3(ARIF_POS.x - m.cx, 0, ARIF_POS.z - m.cz);
  const dist = toArif.length();
  const dir = toArif.clone().normalize();
  const right = new THREE.Vector3(dir.z, 0, -dir.x); // the camera side of the line
  if (shot === 'ots') {
    const pos = eye.clone().addScaledVector(dir, dist + 1.25).addScaledVector(right, 1.0);
    return { pos, aim: eye.clone(), ox: -0.24, oy: 1 / 6 };
  }
  const chest = m.top - 1.55; // same framing for every figure: crown to upper torso (these heads are big)
  const span0 = (m.top - chest) / 0.9; // ~10% headroom
  const span = shot === 'close' ? span0 * 0.9 : span0;
  const d = span / 2 / TAN;
  const yaw = Math.atan2(dir.x, dir.z) + 0.5; // a few degrees off their eyeline, on the camera side
  const pos = eye.clone().add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(d));
  const frameMid = m.top + span * 0.13 - span / 2;
  return { pos, aim: eye.clone(), ox: -0.25, oy: (eyeY - frameMid) / span };
}

function CameraRig({ shot, measure }: { shot: Shot; measure: Measure }) {
  const { camera, size } = useThree();
  const reduced = useGame((s) => s.settings.reducedMotion);
  const cur = useRef<Pose | null>(null);
  const move = useRef<{ from: Pose; to: Pose; at: number } | null>(null);
  const key = `${shot}:${measure.top.toFixed(3)}`;
  const last = useRef('');
  useFrame(() => {
    const target = poseFor(shot, measure);
    if (!cur.current) cur.current = target;
    if (key !== last.current) {
      last.current = key;
      move.current = reduced ? null : { from: { ...cur.current, pos: cur.current.pos.clone(), aim: cur.current.aim.clone() }, to: target, at: performance.now() };
      if (reduced) cur.current = target;
    }
    const mv = move.current;
    if (mv) {
      const k = ease(Math.min(1, (performance.now() - mv.at) / 600));
      cur.current = { pos: mv.from.pos.clone().lerp(mv.to.pos, k), aim: mv.from.aim.clone().lerp(mv.to.aim, k), ox: mv.from.ox + (mv.to.ox - mv.from.ox) * k, oy: mv.from.oy + (mv.to.oy - mv.from.oy) * k };
      if (k >= 1) move.current = null;
    }
    const p = cur.current;
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(p.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(p.aim.x, p.pos.y, p.aim.z); // level: no pitch, no roll
    cam.setViewOffset(size.width, size.height, p.ox * size.width, p.oy * size.height, size.width, size.height);
  });
  return null;
}

const ARIF_SHADOW: Record<string, string> = { Black: '#151a1e', Shirt: '#2a3035', Details: '#1e2429', Hair: '#0d0d0d', Skin: '#3b2a21', Shoes: '#111', Belt: '#111' };

function Stage({ who, shot, talking, beat, facing, wake }: { who: Who; shot: Shot; talking: boolean; beat: Beat; facing: boolean; wake: number }) {
  const colors = OUTFITS[who] ?? CAST[who]?.colors ?? {};
  const [measure, setMeasure] = useState<Measure>({ top: 1.72, bottom: 1.22, cx: 0, cz: 0.05 });
  const key = poseFor('wide', measure).pos;
  // the GPU can drop this second 3D view under memory pressure: say so instead of leaving a dead canvas
  const [lost, setLost] = useState(false);
  if (lost) throw new Error('interview 3D view lost its GPU context');
  return (
    <Canvas className="iv-canvas" dpr={IS_PHONE ? [1, 1.25] : [1, 1.5]} gl={{ alpha: true, antialias: !IS_PHONE, powerPreference: 'high-performance' }} camera={{ fov: FOV, near: 0.05, far: 20, position: [0.4, 1.45, 1.4] }}
      onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); }, { once: true }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.setClearColor(0x000000, 0); }}>
      <hemisphereLight args={['#fff1e0', '#2a2622', 0.85]} />
      {/* soft key from the camera side, a low fill opposite, a faint warm edge from behind */}
      <directionalLight position={[key.x + 0.9, key.y + 1.2, key.z + 0.6]} intensity={2.3} color="#ffe9d2" />
      <directionalLight position={[-1.8, 1.4, 1.2]} intensity={0.55} color="#b9d3e8" />
      <directionalLight position={[-1.2, 2.2, -2]} intensity={0.9} color="#ffc58f" />
      <Suspense fallback={null}>
        <Figure file={FILES[who]} colors={colors} pos={PERSON_POS} rotY={facing ? FACE_YOU : LOOK_AWAY} talking={talking} beat={beat} wake={wake} onMeasure={setMeasure} manner={who} />
        {/* Arif only belongs in the over-the-shoulder shot; elsewhere he would block the face */}
        <group visible={shot === 'ots'}><Figure file="suit-male" colors={ARIF_SHADOW} pos={ARIF_POS} rotY={Math.atan2(-ARIF_POS.x, -ARIF_POS.z)} wake={wake} /></group>
      </Suspense>
      <CameraRig shot={shot} measure={measure} />
    </Canvas>
  );
}

/* ───────────────────────────── UI ───────────────────────────── */

/** Reveal a line as it is spoken: paced to the voice when there is one, faster when silent. */
function useTyped(text: string, key: number, voiced: boolean) {
  const reduced = useGame((s) => s.settings.reducedMotion);
  const [n, setN] = useState(text.length);
  useEffect(() => {
    if (reduced || !text) { setN(text.length); return; }
    setN(0);
    const cps = voiced ? 15 : 46;
    const start = performance.now();
    let raf = 0;
    const step = () => { const c = Math.min(text.length, Math.ceil((performance.now() - start) / 1000 * cps)); setN(c); if (c < text.length) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return n;
}

const usePortrait = (id: string) => {
  const [u, setU] = useState(() => portraitNow(id));
  useEffect(() => { void portrait(id).then((x) => x && setU(x)); }, [id]);
  return u;
};
const Face = ({ url }: { url?: string }) => <span className="iv-face">{url && <img src={url} alt="" />}</span>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Interview({ person }: { person: Who }) {
  const v = useView();
  const reduced = useGame((s) => s.settings.reducedMotion);
  const ctx = contextOf(v);
  const topics = SCRIPT[person](ctx);
  const [, bump] = useState(0);
  const [shot, setShot] = useState<Shot>('wide');
  const [beat, setBeat] = useState<Beat>(null);
  const [typingKey, setTypingKey] = useState(0);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skip, setSkip] = useState<string[]>([]);
  const [facing, setFacing] = useState(false);
  const arifUrl = usePortrait('arif');
  const theirUrl = usePortrait(person);
  const alive = useRef(true);
  // a new lesson run starts with fresh notebooks for anyone not yet interviewed
  useEffect(() => {
    alive.current = true;
    for (const w of ['rin', 'amina', 'daniel'] as Who[]) if (!v.interviewed.includes(w) && w !== v.subject) { talks.delete(w); notes = notes.filter((n) => n.from !== w); }
    if (v.interviewed.length === 0) { talks.clear(); notes = []; }
    bump((n) => n + 1);
    const id = window.setTimeout(() => setFacing(true), 250);
    const greet = talkOf(person, ctx).lines[0];
    if (talkOf(person, ctx).lines.length === 1) void sayIv(greet.id);
    return () => { alive.current = false; clearTimeout(id); stopIv(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = talkOf(person, ctx);
  // keep the newest line in view as the conversation grows (the whole conversation stays on screen)
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = chatRef.current; if (el) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; }); }, [t.lines.length, busy, typingKey]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closePanel(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);

  const ask = async (topic: Topic, q: Ask) => {
    if (busy) return;
    if (!v.interviewed.includes(person)) dispatch('TALK', person);
    // How you ask is scored: the first line you choose on each topic counts.
    if (v.stage === 'stage2') dispatch('ANSWER', `ask.${person}.${topic.id}`, q.good ? 'right' : 'wrong');
    t.lines.push({ me: true, id: q.id, text: q.text });
    setShot('ots'); setBusy(true); setFresh(null); bump((n) => n + 1);
    await Promise.all([sayIv(q.id), wait(reduced ? 250 : 1000)]);
    if (!alive.current) return;
    const a = topic.answer(q.id);
    const newFacts = (a.facts ?? []).filter((f) => !notes.some((n) => n.id === f.id));
    t.lines.push({ me: false, id: a.id, text: a.text, useful: !!a.facts?.length });
    if (a.next) t.pending = { topic: topic.id, ask: a.next };
    else { t.pending = undefined; if (!t.done.includes(topic.id)) t.done.push(topic.id); }
    if (newFacts.length) {
      notes = [...newFacts.map((f) => ({ ...f, from: person })), ...notes];
      setFresh(newFacts[0].id);
      for (const f of newFacts) learned(f.text, 'New fact');
    }
    setShot('close');
    setBeat({ kind: a.react, at: performance.now() + 150 });
    setTypingKey((k) => k + 1); setBusy(false); bump((n) => n + 1);
    void sayIv(a.id);
  };

  const lastThem = [...t.lines].reverse().find((l) => !l.me);
  const typed = useTyped(lastThem ? plainText(lastThem.text) : '', typingKey, !!lastThem && hasIv(lastThem.id));
  const waiting = t.lines.length > 0 && t.lines[t.lines.length - 1].me;
  const talking = !!lastThem && !waiting && typed < plainText(lastThem.text).length;
  // one exchange on show; everything before it folds away
  const lastMe = t.lines.map((l) => l.me).lastIndexOf(true);
  const current = lastMe >= 0 ? t.lines.slice(lastMe) : t.lines;
  const history = lastMe > 0 ? t.lines.slice(0, lastMe) : [];
  // one question set at a time: a better follow-up first, then the next unasked topic
  const pendingTopic = t.pending ? topics.find((x) => x.id === t.pending!.topic) : undefined;
  const open = topics.filter((x) => !t.done.includes(x.id) && (!x.after || t.done.includes(x.after)));
  const queue = [...open.filter((x) => !skip.includes(x.id)), ...skip.map((id) => open.find((x) => x.id === id)).filter((x): x is Topic => !!x)];
  const topic = pendingTopic ?? queue[0];
  const choices: Array<{ q: Ask; go: () => void }> = !topic ? []
    : pendingTopic ? [{ q: t.pending!.ask, go: () => void ask(pendingTopic, t.pending!.ask) }]
    : topic.asks.slice(0, 3).map((q) => ({ q, go: () => void ask(topic, q) }));
  const ready = !busy && !talking;
  const choose = useRef<(i: number) => void>(() => {});
  choose.current = (i) => { if (ready && choices[i]) choices[i].go(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9) { e.preventDefault(); e.stopPropagation(); choose.current(n - 1); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);
  const releaseAsked = t.done.includes('release');
  const allDone = !topic;
  const latest = notes.slice(0, 2), older = notes.slice(2);

  const line = (l: Line, i: number, live: boolean) => l.me
    ? <div key={i} className="iv-line me"><p>{l.text}</p><Face url={arifUrl} /></div>
    : (
      <div key={i} className={`iv-line them ${l.useful ? 'useful' : ''}`}>
        <Face url={theirUrl} />
        <div>
          <b>{first(person)}</b>
          <p>{live && talking ? plainText(l.text).slice(0, typed) : <Rich text={l.text} />}</p>
        </div>
      </div>
    );
  const note = (n: Fact & { from: Who }) => (
    <li key={n.id} className={n.id === fresh ? 'fresh' : ''}>
      <span className="iv-note"><Rich text={n.text} /></span>
      {n.id === fresh && <span className="iv-tip">Interview tip: {TIP[n.from]}</span>}
    </li>
  );

  return (
    <div className="scrim coach-scrim iv-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) closePanel(); }}>
      <div className={`coachcard iv-card iv-${person}`} role="dialog" aria-label={`Interview with ${NAMES[person]}`} style={{ ['--acc' as string]: ACCENT[person] }}>
        <div className="iv-left">
          <div className="iv-stage">
            <div className="iv-backdrop" aria-hidden="true"><i className="w" /><i className="s" /><i className="m1" /><i className="m2" /><i className="p" /><i className="l" /><i className="d" /></div>
            <Guard name="interview-stage" fallback={() => <img className="iv-still" src={theirUrl} alt="" />}>
              <Stage who={person} shot={shot} talking={talking} beat={beat} facing={facing} wake={typingKey + t.lines.length} />
            </Guard>
          </div>
          <div className="iv-notes">
            {notes.length > 0 && <h3>Your notes</h3>}
            <ol>{latest.map(note)}{older.map(note)}</ol>
          </div>
        </div>

        <div className="iv-right">
          <div className="coach-top iv-top">
            <button className="coach-x" aria-label="Leave the interview" onClick={closePanel}><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" /></svg></button>
            <div className="iv-name"><b>{NAMES[person]}</b><span>{JOBS[person]}</span></div>
          </div>

          <div className="iv-chat" aria-live="polite" ref={chatRef}>
            {history.length > 0 && (
              <>{history.map((l, i) => line(l, i, false))}</>
            )}
            {current.map((l, i) => line(l, Math.max(0, lastMe) + i, l === lastThem))}
            {waiting && <div className="iv-line them typing"><Face url={theirUrl} /><div><b>{first(person)}</b><p className="iv-wait">…</p></div></div>}
          </div>

          {person === 'daniel' && releaseAsked && (
            <div className="iv-release">
              {[['acknowledged', "Seen it. I'll review straight after this."], ['deferred', 'It waits until the incident is contained.'], ['delegated', "I'll pass it to the web lead on call."]].map(([id, txt], i) => (
                <button key={id} className={`coach-choice ${v.release === id ? 'right' : ''}`} style={{ ['--i' as string]: i }} disabled={v.release === id} onClick={() => dispatch('RESPOND_REQUEST', undefined, id)}>"{txt}"</button>
              ))}
            </div>
          )}

          <div className="iv-ask">
            {topic && (pendingTopic || choices.length > 1) && <p className="coach-tag">{pendingTopic ? 'Try that again, better.' : 'How do you ask?'}</p>}
            {allDone && <p className="iv-hint">That's everything from {first(person)}.</p>}
            <div className="coach-choices" key={`${topic?.id ?? 'done'}-${pendingTopic ? 'p' : ''}`}>
              {choices.map((c, i) => (
                <button key={c.q.id} className="coach-choice iv-choice" style={{ ['--i' as string]: i }} disabled={!ready} onClick={c.go}>
                  <kbd>{i + 1}</kbd><span>{c.q.text}</span>
                </button>
              ))}
            </div>
          </div>

          {(allDone || (!pendingTopic && queue.length > 1)) && (
            <div className="coach-foot iv-foot">
              {!pendingTopic && queue.length > 1
                ? <button className="iv-skip" disabled={!ready} onClick={() => topic && setSkip((s) => [...s.filter((x) => x !== topic.id), topic.id])}>Ask something else</button>
                : <span />}
              {allDone && <button className="coach-btn" onClick={closePanel}>Done</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
