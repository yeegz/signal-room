// Each mode tells its own story over the same office, policy and evidence engine.
// Solo, "First Day": one person lives both sides of the incident in sequence.
// Co-op, "Two Desks": two people on their first day each; neither can see the other's screen.
import type { Mode, VariantId } from '../types';

export interface StoryCard { kicker: string; title: string; body: string }
export interface Story {
  id: 'first-day' | 'two-desks';
  title: string;
  logline: string;
  minutes: string;
  teaches: string[];
  cast: Array<{ name: string; role: string; note: string }>;
  intro: StoryCard[];
  /** Shown when Stage 2 begins. */
  handover: StoryCard;
  /** Epilogue lines by variant and whether the case was handled well. */
  ending: Record<VariantId, { good: string; mixed: string }>;
}

export const STORIES: Record<Mode, Story> = {
  solo: {
    id: 'first-day',
    title: 'The Payroll Email',
    logline: 'You are the IT trainee on call. A scam email reached the Finance floor. Find out what the staff did, then respond with your own hands.',
    minutes: '8–12 min',
    teaches: [
      'Spot: who got the email, who opened it, and what they saw',
      'Understand: opened is not the same as ran; the PC\'s own record decides',
      'Respond: save evidence, then cut off only that PC, then lock the attacker out',
      'Recover: get the person working again before payroll closes',
    ],
    cast: [
      { name: 'Arif Hakim', role: 'You', note: 'IT security trainee, first on-call shift.' },
      { name: 'Rin Hassan', role: 'Payroll assistant', note: 'Started yesterday.' },
      { name: 'Amina Rahman', role: 'Payroll lead', note: 'Must submit December payroll by 17:00.' },
      { name: 'Daniel Wong', role: 'Web developer', note: 'Wants a release reviewed.' },
      { name: 'Marcus', role: 'IT security lead', note: 'Off site. Talks you through it.' },
    ],
    intro: [
      { kicker: 'Merbau University · Finance', title: 'Friday, 16:42', body: 'You are **Arif**, the IT trainee on call. Someone in Finance **opened a scam email**.' },
      { kicker: 'Your job', title: 'Stop it. Keep payroll running.', body: 'Find the PC, **save the evidence**, cut it off and lock the attacker out. Payroll closes at **17:00**.' },
      { kicker: 'How to play', title: 'Click what glows', body: '**Marcus**, your lead, tells you each step. Everything here is fictional.' },
    ],
    handover: { kicker: '16:42 · Case open', title: 'You are the IT trainee on call', body: 'A report just reached the **security desk**. Start there.' },
    ending: {
      A: { good: 'The scam email was blocked, reported and purged. Payroll went in on time and nobody lost their PC for nothing.', mixed: 'The scam email never ran, but parts of the response cost the office more than the threat did.' },
      B: { good: 'The attacker was cut off, including their way back in. {who} is working on a verified spare and payroll went in.', mixed: 'The attacker was slowed, but something was left open or the office paid for it. The next screens show where.' },
    },
  },
  coop: {
    id: 'two-desks',
    title: 'Two Desks',
    logline: 'Two first days, one incident, no shared screen. One of you spots the scam email; the other proves what it did.',
    minutes: '15–20 min',
    teaches: [
      'Spot: employees report and verify; IT investigates and contains',
      'Understand together: pass the right facts across the room (what you saw, the asset tag, who you called)',
      'Verify by callback on a trusted number',
      'Respond: agree on what the evidence supports before acting',
    ],
    cast: [
      { name: 'Rin Hassan', role: 'Employee player', note: 'Payroll assistant, day one. Sees Mail, the phone, people.' },
      { name: 'Arif Hakim', role: 'IT trainee player', note: 'First on-call shift. Sees logs, the switch, the spare.' },
      { name: 'Amina Rahman', role: 'Payroll lead', note: 'Needs her PC until 17:00.' },
      { name: 'Marcus', role: 'IT lead, off site', note: 'Left a handover note. Not answering.' },
    ],
    intro: [
      { kicker: 'Merbau University · Finance, Level 3', title: 'Friday, 16:24. Two first days', body: 'One of you is Rin, a new payroll assistant. The other is Arif, the new IT on-call. A payroll scam email is coming. Spot it, understand it and respond together before 17:00.' },
      { kicker: 'The rule of this room', title: 'You cannot see each other\'s screen', body: 'The Employee sees mail, phones and people. The IT trainee sees logs, the network closet and the spare PC. Say what you see out loud. Everything here is fictional and safe.' },
      { kicker: 'How to play', title: 'Pick a view, then click', body: 'Switch views with the buttons at the bottom, or keys 1 to 5. Click anything you see to use it. The card at the top left shows your next step. Employee: click Amina. IT trainee: click the handover note.' },
    ],
    handover: { kicker: '16:42 · Case open', title: 'Two desks, one incident', body: 'The report is in. Employee: get the story, read the asset tag, answer IT\'s callback. IT trainee: spot what ran, understand who signed in and what left the mailbox, then respond at the right scope.' },
    ending: {
      A: { good: 'Rin reported, Arif verified, and nobody broke payroll chasing a threat that had already been blocked.', mixed: 'The threat was blocked from the start, but some actions cost the office time. The next screens show which.' },
      B: { good: 'Between the two desks, the attacker lost their session and their way back in. Payroll went in on time.', mixed: 'You slowed the attacker down. The next screens show what one more exchange across the room would have caught.' },
    },
  },
};

/** What each seat can do, shown on the lobby contract card and the controls list. */
export const ROLE_CARDS = {
  employee: {
    title: 'Employee (Rin)',
    can: ['Read and report mail', 'Call people from the directory', 'Talk to colleagues', 'Read asset tags', 'Answer IT\'s callback', 'Check your Sent folder'],
    cannot: ['Read security logs', 'Touch the network closet', 'Change accounts'],
  },
  trainee: {
    title: 'IT security trainee (Arif)',
    can: ['Read the queue, mail records, sign-ins, audit and trace', 'Isolate a single switch port', 'Revoke sessions and remove sign-in methods', 'Verify and assign the spare PC', 'File the case'],
    cannot: ['See the Employee\'s inbox or memory', 'Ask someone for their password'],
  },
};
