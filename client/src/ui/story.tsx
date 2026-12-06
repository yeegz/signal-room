// "How it happened", told as a story that fills in as the learner uncovers each part.
// Each step says what happened in plain words, how we know (the record), or where to look next.
// The same data feeds the case file, the "Uncovered" notes, and the incident report.
import type { ChainLink, ClientView } from '@shared/types';
import { fmt } from '@shared/time';
import { Rich } from './common';

export interface StoryStep {
  id: string;
  state: ChainLink['state'];
  /** Short name for the step, e.g. "The file ran". */
  title: string;
  /** What happened (or didn't), in plain words with **key** marks. */
  text: string;
  /** How we know: the record that shows it, with its plain line. */
  proof?: { title: string; plain?: string; at?: number };
  /** For an unknown step: where to look. */
  look?: string;
}

const EV: Record<string, string[]> = {
  delivered: ['E-MAIL-01'],
  opened: ['E-TALK-SUBJECT', 'E-MAIL-02', 'E-REPORT-01'],
  ran: ['E-EDR-01'],
  token: ['E-CORR-01'],
  session: ['E-SIGNIN-01', 'E-CALLBACK'],
  persist: ['E-AUTH-01'],
  mailbox: ['E-AUDIT-01'],
  outbound: ['E-TRACE-01', 'E-SENT'],
};

export function storyOf(v: ClientView): StoryStep[] {
  const who = v.subjectInfo.first;
  const words: Record<string, { title: string; yes: string; no?: string; look: string }> = {
    delivered: {
      title: 'Where it came from',
      yes: 'At **16:31** an email pretending to be from payroll reached **7 Finance inboxes**. It was sent from **merbau-payrol1.example**: a look-alike address with a digit one instead of an L.',
      look: 'Open the security desk and read the **Mail delivery record**.',
    },
    opened: {
      title: 'Who opened it',
      yes: `**${who}** opened the ZIP attachment just before **16:39**. Six other people got it and did not open it.`,
      look: 'Talk to **Rin, Amina and Daniel**. Ask what they saw, kindly.',
    },
    ran: {
      title: 'Did the file run?',
      yes: `**The file ran** on ${who}'s PC. An old exception told the security software to **watch instead of block**.`,
      no: `**The security software blocked it** and moved it to quarantine. That's why the file seemed to vanish. Nothing ran.`,
      look: `Read the **endpoint record** on ${who}'s PC.`,
    },
    token: {
      title: 'Was a login stolen?',
      yes: `The script copied the browser's saved sign-in. The attacker got a **working login** to ${who}'s account without needing the password.`,
      no: `No login was taken. The 16:41 sign-in was **${who}'s own iPhone**.`,
      look: `Match the **device** to the sign-ins at the security desk.`,
    },
    session: {
      title: 'Did the attacker get in?',
      yes: `The attacker **signed in as ${who}** from somewhere else, using the stolen login.`,
      no: `No. A **call back on the directory number** confirmed every sign-in was ${who}.`,
      look: `Read the **Sign-ins** and **call ${who} back** on the directory number, not the number in the email.`,
    },
    persist: {
      title: 'A way back in',
      yes: 'They added **their own phone** as a sign-in method, so a password reset alone would not lock them out.',
      no: 'No new sign-in method was added.',
      look: 'Check **sign-in methods** in Sign-ins.',
    },
    mailbox: {
      title: 'The mailbox',
      yes: `They set an **inbox rule** that hides replies, so ${who} would not see people asking about the email.`,
      no: 'No inbox rules or unusual mailbox activity.',
      look: 'Read the **mailbox audit**.',
    },
    outbound: {
      title: 'Did it spread?',
      yes: `They sent the scam on from ${who}'s **real account**, including to **Daniel**. It looks trustworthy because it comes from a colleague.`,
      no: 'Nothing more was sent from the account.',
      look: 'Run a **message trace** in Mail.',
    },
  };
  // Who opened it is the learner's call to make (from the interviews): keep it unknown in the
  // story, the case file and the notes until they've answered that question.
  const named = !v.tutorial.active || v.answers.some((a) => a.id === 'identify.who' && (a.ok || a.solved));
  return v.chain.map((c0) => {
    const c = c0.id === 'opened' && !named ? { ...c0, state: 'unknown' as const } : c0;
    const w = words[c.id] ?? { title: c.label, yes: c.label, look: '' };
    const ev = (EV[c.id] ?? []).map((id) => v.evidence.find((e) => e.id === id)).find(Boolean);
    const proof = ev && c.state !== 'unknown' ? { title: ev.title, plain: ev.body.plain, at: ev.at } : undefined;
    if (c.state === 'established') return { id: c.id, state: c.state, title: w.title, text: w.yes, proof };
    if (c.state === 'ruled-out') return { id: c.id, state: c.state, title: w.title, text: w.no ?? `Ruled out: ${c.label.toLowerCase()}.`, proof };
    return { id: c.id, state: c.state, title: w.title, text: 'Not known yet.', look: w.look };
  });
}

/** One line for an "Uncovered" note when a step becomes known. */
export function uncoveredLine(s: StoryStep): string {
  const first = s.text.split(/(?<=\.)\s/)[0];
  return `**Uncovered:** ${first.replace(/\*\*/g, '')}`;
}

/** Things the learner did in response, from the case log. */
export function responseOf(v: ClientView) {
  return v.history.filter((h) => h.stamp && h.kind !== 'rejected').map((h) => ({ at: h.at, stamp: h.stamp!, text: h.text, disruption: !!h.disruption }));
}

/** The story as a vertical timeline: confirmed, ruled out, or still to find (with where to look). */
export function HowItHappened({ v, showLook = true, brief = false, unknownLabel = 'Not known yet' }: { v: ClientView; showLook?: boolean; brief?: boolean; unknownLabel?: string }) {
  const all = storyOf(v);
  const nextUnknown = all.find((s) => s.state === 'unknown')?.id;
  // Only what is known plus the one next unknown; later steps fold into a count, so the page stays short.
  const steps = showLook ? all.filter((s) => s.state !== 'unknown' || s.id === nextUnknown) : all;
  const later = all.length - steps.length;
  return (
    <>
    <ol className="hstory">
      {steps.map((s, i) => (
        <li key={s.id} className={`hstory-step ${s.state} ${s.id === nextUnknown ? 'next' : ''}`} style={{ ['--i' as string]: i }}>
          <span className="hstory-n" aria-hidden>{s.state === 'established' ? '' : s.state === 'ruled-out' ? '' : i + 1}</span>
          <div className="hstory-body">
            <h4>{s.title}<span className="hstory-state">{s.state === 'established' ? 'Confirmed' : s.state === 'ruled-out' ? 'Did not happen' : unknownLabel}</span></h4>
            {s.state !== 'unknown' && <p><Rich text={brief ? s.text.split(/(?<=\.)\s/)[0] : s.text} /></p>}
            {s.proof && (
              <p className="hstory-proof">
                <span>How we know: <b>{s.proof.title}</b>{s.proof.at !== undefined && <> · read at <span className="mono">{fmt(s.proof.at, false)}</span></>}</span>
              </p>
            )}
            {s.state === 'unknown' && showLook && s.look && <p className="hstory-look"><Rich text={`To find out: ${s.look}`} /></p>}
          </div>
        </li>
      ))}
    </ol>
    {later > 0 && <p className="hstory-more">{later} more {later === 1 ? 'part' : 'parts'} to uncover after this.</p>}
    </>
  );
}
