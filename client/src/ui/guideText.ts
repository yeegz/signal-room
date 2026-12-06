// What the player should do right now, in plain words. Shared by the HUD objective and every popup.
import type { ClientView } from '@shared/types';
import { seatOf } from '../world/interactables';

export const PHASES = [
  { name: 'Spot', what: 'Notice what is off' },
  { name: 'Understand', what: 'Prove how far it got' },
  { name: 'Respond', what: 'Act at the right scope' },
] as const;

/** 0 Spot · 1 Understand · 2 Respond · 3 done */
export function phaseOf(v: ClientView): number {
  if (v.stage === 'debrief') return 3;
  if (v.stage === 'stage1') return v.stage1.reported ? 2 : 0;
  const id = v.tutorial.active ? v.tutorial.current?.id : undefined;
  // "Spot: who opened it?" is still spotting: the guide card and the phase bar must agree.
  if (id === 'spot' || id === 'identify' || id === 'h-meet' || id === 'h-witness') return 0;
  if (id === 'h-scene') return 1;
  if (id?.startsWith('h-')) return 2;
  if (v.tutorial.steps === 'hands') return 2;
  if (id && ['understand', 'trace', 'pin', 'link', 'meet'].includes(id)) return 1;
  if (id && ['respond', 'recover'].includes(id)) return 2;
  const knows = v.evidence.some((e) => e.id === 'E-EDR-01') && v.evidence.some((e) => e.id === 'E-SIGNIN-01');
  return knows || v.callback ? 2 : 1;
}

/** In co-op each seat reads its own half of a shared step. */
export function splitTask(task: string, seat: 'employee' | 'trainee') {
  const parts = task.split(/(?=Employee:|IT trainee:|Trainee:)/).map((p) => p.trim());
  const mine = parts.filter((p) => (seat === 'employee' ? p.startsWith('Employee:') : p.startsWith('IT trainee:') || p.startsWith('Trainee:')));
  return mine.length ? mine.map((p) => p.replace(/^(Employee|IT trainee|Trainee):\s*/, '')).join(' ') : task;
}

export function freeObjective(v: ClientView, seat: 'employee' | 'trainee') {
  if (v.stage === 'stage1') {
    if (seat === 'trainee') return v.stage1.reported ? { title: 'A report landed', task: 'Open the case from the queue at the security desk.' } : { title: 'On call', task: 'Watch the queue. Read the handover note. Your partner can tell you what they see.' };
    if (!v.stage1.claimsSent) return { title: 'First afternoon', task: 'Check your mail and help Hui Min with the claims form.' };
    return { title: 'Spot it', task: 'A payroll email just arrived. **Check who really sent it** before you act on it.' };
  }
  if (seat === 'employee') return { title: 'Verify and help', task: `Help IT see what you see: talk to ${v.subjectInfo.first}, read the asset tag, answer callbacks, check Sent.` };
  if (v.tutorial.steps === 'hands') return v.employees[v.subject]?.canWork
    ? { title: 'Record it', task: 'The work is done. **Write the incident ticket** at the security desk.' }
    : { title: 'Recover', task: `Get ${v.subjectInfo.first} working again: **check the spare PC**, then move them onto it.` };
  const subj = v.subjectInfo;
  const todo = [
    [!v.evidence.some((e) => e.id === 'E-EDR-01'), `Find out whether the file ran on ${subj.asset}.`],
    [!v.callback, `Call ${subj.first} back **on their directory number** to check the flagged sign-in (Sign-ins tab).`],
    // Account takeover: isolating the PC does not stop a stolen session, so the account needs its own steps.
    [v.account.unknownMethodVisible && !v.account.sessionsRevoked, `The attacker is signed in as ${subj.first}. **Sign them out**: Revoke all sessions (Sign-ins tab).`],
    [v.account.unknownMethodVisible && !v.account.authMethodRemoved, `**Remove the phone the attacker added** to ${subj.first}'s account, so they can't sign back in.`],
    [v.account.unknownMethodVisible && !v.account.passwordReset, `**Reset ${subj.first}'s password** and hand over the new one in person.`],
    [!v.lurePurged, '**Delete the scam email** from all 7 Finance inboxes (Mail records tab).'],
    [!v.employees[v.subject]?.canWork, `Get ${subj.first} working again.`],
  ] as Array<[boolean, string]>;
  const next = todo.find((x) => x[0]);
  return { title: 'Respond', task: next ? next[1] : 'Last step: at the security desk, open Findings, say what happened, and close the case.' };
}

/** The current instruction as one line, for the guide band inside popups. */
export function currentObjective(v: ClientView): { phase: number; title: string; task: string; hint?: string } {
  const seat = seatOf(v);
  const step = v.tutorial.active ? v.tutorial.current : undefined;
  if (step) return { phase: phaseOf(v), title: step.title, task: v.mode === 'coop' ? splitTask(step.task, seat) : step.task, hint: v.tutorial.hint };
  const f = freeObjective(v, seat);
  return { phase: phaseOf(v), title: f.title, task: f.task, hint: v.tutorial.hint };
}
