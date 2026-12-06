// How the story ends depends on what you did. One ending is picked (the most serious thing that
// happened), told as a short scene from the next working day, plus up to two other consequences.
// Everything here is fictional.
import type { ClientView } from '@shared/types';

export type Tone = 'good' | 'mixed' | 'bad';
export interface Choice { ok: boolean; did: string; led: string; lesson: string }
export interface Ending { id: string; tone: Tone; title: string; scene: string; also: string[]; choices: Choice[] }

type Rule = { id: string; tone: Tone; when: boolean; title: string; scene: string; short: string };

export function endingOf(v: ClientView): Ending {
  const who = v.subjectInfo.first;
  const B = v.variant === 'B';
  // Ports are keyed by asset tag (UA-1147), not by port number.
  const port = v.ports[v.subjectInfo.asset];
  const preserved = v.history.some((h) => h.stamp === 'EVIDENCE PRESERVED');
  const a = v.account;

  const rules: Rule[] = [
    { id: 'floor', tone: 'bad', when: v.segment === 'isolated',
      title: 'The whole floor went dark',
      scene: `You cut off **every desk on the floor**, and the backup with it. Payroll stopped for everyone, not only ${who}. On Monday the head of Finance asks why one PC took down forty.`,
      short: 'Taking the whole floor offline stopped everyone\'s work.' },
    { id: 'payroll', tone: 'bad', when: v.payroll === 'missed',
      title: 'Payroll missed the deadline',
      scene: `The 17:00 payroll run **never went in**. On Monday, staff open their banking apps and their pay isn't there. The response cost more than it needed to.`,
      short: 'Payroll missed the 17:00 deadline.' },
    { id: 'disabled', tone: 'mixed', when: a.disabled,
      title: `${who} was locked out too`,
      scene: `Disabling the account stopped the attacker, but it also **locked ${who} out** with payroll due. The fix was to remove the attacker, not the worker.`,
      short: `${who} was locked out of their own account.` },
    { id: 'backdoor', tone: 'bad', when: B && !a.authMethodRemoved,
      title: 'They came back on Monday',
      scene: `The attacker's **phone was still a sign-in method** on ${who}'s account. At 02:14 on Monday they signed straight back in, new password and all.`,
      short: 'The attacker\'s phone was still on the account.' },
    { id: 'session', tone: 'bad', when: B && !a.sessionsRevoked,
      title: 'The attacker never left',
      scene: `Nobody **signed out the attacker's open session**. While everyone went home, they kept reading ${who}'s mailbox all weekend.`,
      short: 'The attacker\'s open session was never ended.' },
    { id: 'evidence', tone: 'mixed', when: B && !preserved,
      title: 'The evidence was gone',
      scene: `When the forensics team asked what the script did, **nothing had been saved** from ${who}'s PC before it was changed. They can't say for sure what was taken.`,
      short: 'No evidence was saved from the PC before changing it.' },
    { id: 'overreact', tone: 'mixed', when: !B && port === 'isolated',
      title: 'A blocked file cost a working PC',
      scene: `The file never ran, but **${who}'s PC was cut off anyway**. ${who} finished payroll on a borrowed laptop with ten minutes to spare.`,
      short: `${who}'s PC was cut off for a file that was blocked.` },
    { id: 'second', tone: 'mixed', when: !v.lurePurged,
      title: 'Someone else clicked it',
      scene: `The scam email was **still in six inboxes**. On Monday at 08:52 someone back from leave opened it, and the case started again.`,
      short: 'The scam email was left in the other inboxes.' },
  ];

  // The decisions that shaped the ending: what you did, what it led to, the rule behind it.
  const choices: Choice[] = [];
  if (B) choices.push(preserved
    ? { ok: true, did: 'Saved evidence from the PC first', led: 'Forensics could see exactly what the script took.', lesson: 'Evidence before action.' }
    : { ok: false, did: 'Changed the PC without saving evidence', led: 'What ran in memory and where it connected was lost.', lesson: 'Save evidence first, then act.' });
  if (v.segment === 'isolated') choices.push({ ok: false, did: 'Took the whole floor offline', led: 'Every desk and the backup stopped, not just one PC.', lesson: 'Make the smallest cut that stops the risk.' });
  else if (B) choices.push(port === 'isolated'
    ? { ok: true, did: `Cut off only ${who}'s PC`, led: 'The script stopped calling out; everyone else kept working.', lesson: 'Isolate the one device, not the floor.' }
    : { ok: false, did: `Left ${who}'s infected PC online`, led: 'The script kept sending data out until the end of the day.', lesson: 'If it ran, cut that PC off.' });
  else choices.push(port === 'isolated'
    ? { ok: false, did: `Cut off ${who}'s PC`, led: 'A working PC was lost for a file that never ran.', lesson: 'Match the response to the evidence.' }
    : { ok: true, did: `Left ${who}'s PC online`, led: 'The file was blocked, so payroll kept moving.', lesson: 'Blocked means record it, not unplug it.' });
  if (B) choices.push(a.sessionsRevoked && a.authMethodRemoved
    ? { ok: true, did: 'Signed the attacker out and removed their phone', led: 'They had no way back into the account.', lesson: 'End the session, close the back door, then reset.' }
    : { ok: false, did: a.sessionsRevoked ? 'Signed them out but left their phone on the account' : a.authMethodRemoved ? 'Removed their phone but left their session open' : 'Left the account as it was', led: 'The attacker kept a way in.', lesson: 'Sign out, remove the method, reset: all three.' });
  if (a.disabled) choices.push({ ok: false, did: 'Disabled the account', led: `${who} couldn't run payroll either.`, lesson: 'Remove the attacker, not the worker.' });
  choices.push(v.lurePurged
    ? { ok: true, did: 'Deleted the scam email from every inbox', led: 'Nobody else could open it.', lesson: 'One report protects everyone, if you purge.' }
    : { ok: false, did: 'Left the scam email in the other inboxes', led: 'Six people could still open it on Monday.', lesson: 'Purge it from every inbox.' });
  if (v.payroll !== 'pending') choices.push(v.payroll === 'submitted'
    ? { ok: true, did: 'Kept payroll running', led: 'Pay went out on time.', lesson: 'Security that stops the business has a cost too.' }
    : { ok: false, did: 'Payroll missed 17:00', led: 'Staff were paid late.', lesson: 'Keep the business running while you respond.' });

  const hit = rules.filter((r) => r.when);
  if (hit.length) {
    const [main, ...rest] = hit;
    return { id: main.id, tone: main.tone, title: main.title, scene: main.scene, also: rest.slice(0, 2).map((r) => r.short), choices };
  }
  return B
    ? { id: 'clean-b', tone: 'good', title: 'Shut out, and payroll went in',
        scene: `Evidence saved, **only ${who}'s PC cut off**, the attacker signed out and their phone removed. Payroll went in at 16:58. On Monday, the only sign of it is your report.`, also: [], choices }
    : { id: 'clean-a', tone: 'good', title: 'Checked, calm, and on time',
        scene: `The file was blocked, so you **left ${who} working**, removed the email from every inbox and thanked the person who reported it. Payroll went in on time.`, also: [], choices };
}
