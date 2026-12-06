// Points for what you do, as you do it: good moves earn points, costly ones lose them.
// Read from the case history (every action is logged there) plus the question answers.
// Each entry says what you did, the points, and for a costly move what to do instead.
import type { ClientView } from '@shared/types';
import { RULES } from '../lessonRules';
import { ranKnown } from '../ran';

export interface Decision { key: string; pts: number; label: string; better?: string }

export function decisionsOf(v: ClientView): Decision[] {
  const out: Decision[] = [];
  const known = ranKnown(v);
  const B = known === true;
  const asset = v.subjectInfo.asset;
  let preserved = false;
  let verified = false;
  // Talking to people is part of the job: the person who reported it first, then witnesses.
  if (v.stage !== 'stage1') for (const p of v.interviewed ?? []) out.push({ key: `talk-${p}`, pts: p === v.subject ? 10 : 5, label: p === v.subject ? `Heard it from ${v.subjectInfo.first} first-hand` : `Asked a witness: ${p[0].toUpperCase()}${p.slice(1)}` });
  let sawPc = false;
  for (const h of v.history) {
    if (h.kind !== 'action' || !h.actionType) continue;
    const k = `h${h.seq}`;
    const add = (pts: number, label: string, better?: string) => out.push({ key: k, pts, label, better });
    switch (h.actionType) {
      case 'INSPECT': if (h.text.includes("the PC's security record") && !sawPc) { sawPc = true; add(10, 'Checked what the file really did on the PC'); } break;
      case 'CORRELATE_DEVICE': if (h.text.includes('line up')) add(10, 'Matched the asset tag to the audit'); else add(-5, 'Picked the wrong asset tag', 'Tags on this floor look alike. Read every digit on the tower.'); break;
      case 'VIEW_SENDER': add(10, 'Checked the real sender address'); break;
      case 'CALL_DIRECTORY': if (h.text.includes('Payroll Office')) add(10, 'Checked with Payroll on the directory number'); break;
      case 'CALL_NUMBER_IN_EMAIL': add(-10, 'Called the number in the scam email', 'Call the number in the staff directory instead.'); break;
      case 'REPLY_TO_SENDER': add(-10, 'Replied to the scam email', 'A reply reaches the scammer. Check another way.'); break;
      case 'OPEN_ATTACHMENT': add(-15, 'Opened the ZIP attachment', 'Check the sender first. If unsure, report it unopened.'); break;
      case 'REVERIFY_SUBMIT': add(-20, 'Typed your password into a fake window', 'Close any login window that appears after opening a file.'); break;
      case 'UNPLUG_SELF': add(15, 'Pulled your own network cable, left the PC on'); break;
      case 'REVERIFY_CLOSE': add(5, 'Closed the fake login window without typing'); break;
      case 'SUBMIT_REPORT': if (h.text.startsWith('Reported the practice')) add(5, 'Practised reporting'); else add(20, 'Reported it to IT'); break;
      case 'BEGIN_STAGE2': if (h.disruption) add(-20, 'Carried on without reporting it', 'Always report it, even if you deleted it.'); break;
      case 'CALLBACK': add(10, 'Called the person back on a trusted number'); break;
      case 'PRESERVE_EVIDENCE':
        if (h.text.includes('already isolated') && !v.history.some((x) => x.stamp === 'SELF-ISOLATED')) add(5, 'Saved evidence, after cutting the PC off', 'Save evidence first: cutting off loses live connections.');
        else add(15, 'Saved evidence before changing anything');
        preserved = true; break;
      case 'ISOLATE_PORT': {
        const right = h.stamp === `ISOLATED ${asset}`;
        if (!right) add(-15, 'Cut off the wrong PC', `Check the asset tag: the affected PC is ${asset}.`);
        else if (known === undefined) { /* scored once it is known whether the file ran */ }
        else if (!B) add(-10, 'Cut off a PC whose file was blocked', 'Blocked means record it and leave the PC working.');
        else if (preserved) add(15, 'Cut off only the infected PC, after saving evidence');
        else add(5, 'Cut off the infected PC, before saving evidence', 'Save evidence first, then cut it off.');
        break;
      }
      case 'ISOLATE_SEGMENT': add(-25, 'Took the whole floor offline', 'Cut only the one PC at its port.'); break;
      case 'RECONNECT_PORT': case 'RESTORE_SEGMENT': add(5, 'Put a connection back'); break;
      case 'REVOKE_SESSIONS': if (B) add(10, "Signed out the attacker's session"); else add(-5, 'Signed out an account that was fine', 'Only act on the account when the sign-ins show an attacker.'); break;
      case 'REMOVE_AUTH_METHOD': add(B ? 15 : -5, B ? "Removed the attacker's phone from the account" : 'Removed a sign-in method that was fine', B ? undefined : 'Check whose device it is first.'); break;
      case 'RESET_PASSWORD': if (B) add(5, 'Reset the password'); break;
      case 'DISABLE_ACCOUNT': add(-10, 'Disabled the whole account', 'Remove the attacker, not the worker.'); break;
      case 'REMOVE_INBOX_RULE': add(10, "Removed the attacker's hidden inbox rule"); break;
      case 'PURGE_LURE': add(10, 'Deleted the scam email from every inbox'); break;
      case 'VERIFY_SPARE': add(5, 'Checked the spare PC was clean'); verified = true; break;
      case 'MOVE_TO_SPARE': if (verified) add(10, 'Moved them to a checked spare'); else add(-10, 'Moved them to a spare nobody had checked', 'Verify the spare first.'); break;
      case 'RESPOND_REQUEST': add(5, "Answered Daniel's request"); break;
    }
  }
  // Question answers: right first time +10; a first wrong answer -5, then +10 once you get it (net +5).
  for (const a of v.answers ?? []) {
    if (a.id.startsWith('ask.')) {
      const who = a.id.split('.')[1]; const name = who[0].toUpperCase() + who.slice(1);
      if (a.ok) out.push({ key: `a${a.id}`, pts: 5, label: `Asked ${name} a good question` });
      else out.push({ key: `a${a.id}`, pts: -5, label: `Put ${name} on the defensive`, better: 'Thank them, then ask open questions. Blame makes people stop talking.' });
      continue;
    }
    if (!RULES[a.id]) continue;
    const tk = a.id.startsWith('ticket.');
    if (a.ok) out.push({ key: `a${a.id}`, pts: 10, label: tk ? `Ticket: ${short(a.id)} recorded correctly` : `Right first time: ${short(a.id)}` });
    else {
      out.push({ key: `a${a.id}`, pts: -5, label: tk ? `Ticket: ${short(a.id)} recorded wrongly` : `Wrong first answer: ${short(a.id)}`, better: RULES[a.id].rule.replace(/\*\*/g, '') });
      if (a.solved) out.push({ key: `s${a.id}`, pts: 10, label: `Got there on another try: ${short(a.id)}` });
    }
  }
  // When the case is filed: everything the evidence called for that never happened. No points, but it is named.
  if (v.stage === 'debrief' && v.tutorial.steps === 'hands') {
    const miss = (key: string, label: string, better: string) => out.push({ key: `miss-${key}`, pts: 0, label, better });
    const a = v.account;
    const witness = v.subject === 'rin' ? 'amina' : 'rin';
    const cap = (p: string) => p[0].toUpperCase() + p.slice(1);
    if (!v.interviewed.includes(v.subject)) miss('subject', `Never talked to ${v.subjectInfo.first}`, 'The person who opened it knows what they saw. Ask them first.');
    if (!v.interviewed.includes(witness)) miss('witness', `Never asked ${cap(witness)}`, 'A second person confirms or corrects the first story.');
    if (!v.evidence.some((e) => e.id === 'E-EDR-01')) miss('pc', "Never checked the PC's own record", 'Only the PC can say whether the file ran.');
    if (B) {
      if (v.evidencePreservedAt === undefined) miss('bag', 'Evidence was never saved', 'Bag and seal it before anything changes.');
      if (v.ports?.[asset] !== 'isolated') miss('cut', `${v.subjectInfo.first}'s PC stayed on the network`, 'A PC that ran the file gets cut off at its own port.');
      if (!a.authMethodRemoved) miss('method', "The attacker's phone is still on the account", 'Remove any sign-in method the owner does not recognise.');
      if (!a.sessionsRevoked) miss('sessions', 'The attacker is still signed in', 'Sign out every session.');
      if (!a.passwordReset) miss('password', 'The stolen password still works', 'Reset it and hand the new one over in person.');
      if (!v.inboxRuleRemoved) miss('rule', 'The hidden inbox rule is still there', 'Check the mailbox audit for rules the attacker made.');
      if (!v.interviewed.includes('daniel')) miss('daniel', 'Never checked on Daniel', "The scam was sent on from a real account. Check who received it.");
    } else if (known === false && !v.callback) miss('callback', 'The flagged sign-in was never checked', `Call ${v.subjectInfo.first} back on the directory number.`);
    if (!v.lurePurged) miss('purge', 'The scam email is still in other inboxes', 'Remove it from every inbox it reached.');
    if (!v.employees[v.subject]?.canWork) miss('recover', `${v.subjectInfo.first} was left unable to work`, 'Check the spare PC and move them onto it.');
  }
  return out;
}

export const totalOf = (d: Decision[]) => Math.max(0, d.reduce((t, x) => t + x.pts, 0));

const SHORT: Record<string, string> = {
  'spot.report': 'what a report tells you', 'spot.legit': 'the genuine payroll email', 'spot.mail': 'delivered is not opened',
  'identify.who': 'who opened it', 'identify.where': 'where it came from', 'trace.vpn': 'the VPN alert', 'trace.tag': 'the asset tag',
  'pin.chain': 'the records that prove it', 'respond.blocked': 'the blocked file', 'respond.ran': 'the file that ran',
  'acct.callback': 'checking with the person', 'acct.lockout': 'locking the attacker out', 'mail.purge': 'the other inboxes', 'close.what': 'closing the case',
  'ticket.who': 'who opened it', 'ticket.spoke': 'who you spoke to', 'ticket.tag': 'the asset tag', 'ticket.ran': 'whether it ran', 'ticket.acct': 'the account', 'ticket.actions': 'what you did',
  'self.spot': 'the signs it ran', 'self.window': 'the fake login box', 'self.pc': 'your PC after the click', 'self.reach': 'reaching IT', 'self.password': 'your typed password', 'self.tell': 'what you told IT',
};
function short(id: string) {
  if (SHORT[id]) return SHORT[id];
  if (id.startsWith('live.')) return 'reacting to ' + ({ 'EV-BACKUP': 'the data alert', 'EV-HUIMIN-CALL': "Hui Min's call", 'EV-SECOND-WAVE': 'Daniel', 'EV-BEACON': 'the password theft', 'EV-ATTACKER-RETURNS': 'the attacker returning', 'EV-DIRECTOR-PRESSURE': 'the director', 'EV-NEW-LAPTOP': "Daniel's laptop", 'EV-FAKE-IT-CALL': 'the fake IT call', 'EV-AMINA-OFFLINE': 'Amina offline', 'EV-SUBJECT-OFFLINE': 'the cut-off worker' } as Record<string, string>)[id.slice(5)];
  return id;
}
