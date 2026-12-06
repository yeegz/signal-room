// The one thing each question teaches, tagged with the theme part it trains.
// Shown after a right answer ("Remember: ...") and collected on the results as "What you learned".
export type Skill = 'Spot' | 'Understand' | 'Respond';

export const RULES: Record<string, { skill: Skill; rule: string }> = {
  'spot.report': { skill: 'Spot', rule: 'A report is a **lead, not proof**. Thank the person, then check the records.' },
  'spot.legit': { skill: 'Spot', rule: '**Not every alarming email is a scam.** Check the real address, attachments, links and the sender check before raising the alarm.' },
  'trace.vpn': { skill: 'Understand', rule: '**An alert is a question, not an answer.** A "new location" that is the company VPN, on the person\'s own devices, is normal.' },
  'spot.mail': { skill: 'Spot', rule: '**Delivered is not opened.** The mail system shows who got it; only people and the PC show who opened it.' },
  'identify.who': { skill: 'Spot', rule: 'Find who opened it by **asking kindly**. People who fear blame hide the details you need.' },
  'identify.where': { skill: 'Spot', rule: 'Check the **real sender address**, not the display name. One changed letter is the whole trick.' },
  'trace.tag': { skill: 'Understand', rule: 'Tie a sign-in to a **physical PC by its asset tag** before you act on it.' },
  'pin.chain': { skill: 'Understand', rule: 'Only call something confirmed when **a record shows it**. Everything else is still a question.' },
  'respond.blocked': { skill: 'Respond', rule: 'If the file was blocked, **leave the PC online**. Record it and keep people working.' },
  'respond.ran': { skill: 'Respond', rule: 'If it ran: **save evidence first**, then cut off **only that PC**. Never the whole floor.' },
  'acct.callback': { skill: 'Respond', rule: 'Verify a person on the **directory number**, never a number from the email.' },
  'acct.lockout': { skill: 'Respond', rule: 'Lock an attacker out in order: **sign them out, remove their sign-in method, then reset the password**.' },
  'mail.purge': { skill: 'Respond', rule: '**Delete the scam email from every inbox** that got it, so nobody else opens it.' },
  // Lesson 1: after a mistake (opened the file), save yourself.
  'ticket.spoke': { skill: 'Respond', rule: 'The ticket lists **who you spoke to**, so nobody is asked twice or missed.' },
  'ticket.who': { skill: 'Respond', rule: 'The ticket names **who opened it**, so IT knows who to talk to.' },
  'ticket.tag': { skill: 'Respond', rule: 'Write the **exact asset tag**. Look-alike tags send the next person to the wrong PC.' },
  'ticket.ran': { skill: 'Understand', rule: 'Record **ran or blocked from the PC\'s own record**, not from a guess.' },
  'ticket.acct': { skill: 'Understand', rule: 'Record whether **someone else used the account**: the sign-in record says.' },
  'ticket.actions': { skill: 'Respond', rule: '**An honest ticket**: everything you did, nothing you didn\'t. It is evidence too.' },
  'self.spot': { skill: 'Spot', rule: '**A login box that pops up from a file means something ran.** Gone from view is not gone.' },
  'self.window': { skill: 'Understand', rule: 'Real sign-ins never come **from inside a file**. A pop-up asking for your password is the scam.' },
  'self.pc': { skill: 'Respond', rule: 'If something ran: **pull the network cable, leave the PC on**. Never restart, shut down or delete.' },
  'self.reach': { skill: 'Respond', rule: 'Reach IT on **a number you already trust**: the staff directory, never one from the email.' },
  'self.password': { skill: 'Respond', rule: 'Typed your password into a fake window? **Tell IT now** and change it **from a different device**.' },
  'self.tell': { skill: 'Respond', rule: 'Tell IT **the time, what you saw and what you did**. Owning up fast is what limits the damage.' },
  // Lesson 2: live events you react to.
  'live.EV-BACKUP': { skill: 'Understand', rule: 'Big data leaving a server can be normal. **Check the change calendar** before you call it an attack.' },
  'live.EV-HUIMIN-CALL': { skill: 'Respond', rule: 'Someone asks "is this real?": **thank them, tell them not to open it**, and check it yourself.' },
  'live.EV-SECOND-WAVE': { skill: 'Spot', rule: 'A link from a **real colleague\'s account** can still be the attacker. Check with them another way.' },
  'live.EV-BEACON': { skill: 'Respond', rule: 'A PC still sending data out: **save evidence, then cut that one PC** now, not after the deadline.' },
  'live.EV-ATTACKER-RETURNS': { skill: 'Respond', rule: 'If they sign back in after a reset, **remove the sign-in method they added**, then sign them out again.' },
  'live.EV-DIRECTOR-PRESSURE': { skill: 'Respond', rule: 'Under pressure, **explain the scope**: act on evidence, cut only what must be cut.' },
  'live.EV-NEW-LAPTOP': { skill: 'Understand', rule: '**Not every alert is the incident.** A new laptop with a helpdesk ticket is normal.' },
  'live.EV-FAKE-IT-CALL': { skill: 'Respond', rule: '**Real IT never asks for your code.** Hang up and call back on the directory number.' },
  'live.EV-AMINA-OFFLINE': { skill: 'Respond', rule: 'Cut the wrong PC? **Own it and reconnect it** straight away, then record it.' },
  'live.EV-SUBJECT-OFFLINE': { skill: 'Respond', rule: 'If you cut someone off, **get them working again** on a checked spare PC.' },
  'close.what': { skill: 'Respond', rule: 'Close a case only when you can say **what happened, what you did, and what is left**.' },
};

/** What this run taught, grouped by theme part, from the coach answers. */
export function learnedRules(answers: Array<{ id: string; ok: boolean; solved?: boolean }>) {
  const out: Record<Skill, Array<{ id: string; rule: string; firstTry: boolean }>> = { Spot: [], Understand: [], Respond: [] };
  for (const a of answers) {
    const r = RULES[a.id];
    if (r && (a.ok || a.solved)) out[r.skill].push({ id: a.id, rule: r.rule, firstTry: a.ok });
  }
  return out;
}
