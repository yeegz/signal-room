// The rules each Risk Lab lesson (4–7) teaches, tagged with the theme part they train.
// Shown under a right verdict ("Spot rule", "Understand rule", "Respond rule") and collected on the
// results as "What you learned", in the same shape lessonRules.learnedRules produces.
// Grounded in the threats' stages and controls in shared/sim/riskLab.ts and
// docs/research/risk-lab-research.md (CISA MFA fact sheets, NCSC helpdesk guidance, CISA patching
// directive, #StopRansomware guide).
import type { LabResponseId, LabThreatId } from '@shared/sim/riskLab';
import type { Skill } from './lessonRules';

export interface LabRule {
  id: string;
  skill: Skill;
  rule: string;
  /** Spot: a real signal from one of these stages, correctly called part of the attack. */
  stages?: string[];
  /** Respond: one of these moves picked when it was needed. */
  responses?: LabResponseId[];
  /**
   * decoy: an alarming-looking line correctly called ordinary.
   * entry: the starting point named correctly. story: shown at the end of "How it happened".
   * absent: a step that did not happen, correctly called. scope: a plan with nothing it did not need.
   */
  when?: 'decoy' | 'entry' | 'story' | 'absent' | 'scope';
}

const ABSENT: LabRule = { id: 'absent', skill: 'Understand', when: 'absent', rule: 'Say a step happened **only when a record shows it**, and say what stopped the rest. A stopped step is good news to report.' };

export const LAB_RULES: Partial<Record<LabThreatId, LabRule[]>> = {
  'mfa-fatigue': [
    { id: 'mfa.password', skill: 'Spot', stages: ['password'], rule: 'The **right password from an unfamiliar place** means the password is already known. Treat it as stolen.' },
    { id: 'mfa.prompts', skill: 'Spot', stages: ['mfa-approve', 'signin'], rule: '**Many denied prompts, then one approval** is push bombing. Never approve a prompt **you did not start**.' },
    { id: 'mfa.method', skill: 'Spot', stages: ['register-method', 'objective', 'pivot-invoice'], rule: 'Look for a **new sign-in phone the person does not own**. It lets the attacker back in without them.' },
    { id: 'mfa.decoy', skill: 'Spot', when: 'decoy', rule: 'Not every alarm is an attack. **A single denied prompt** is usually a mis-tap; push bombing is **many in a row**. Check travel forms and tickets before you flag a sign-in.' },
    { id: 'mfa.entry', skill: 'Understand', when: 'entry', rule: 'The prompts were a symptom. It started with **a password reused from another website**.' },
    { id: 'mfa.story', skill: 'Understand', when: 'story', rule: '**Number matching** stops blind approvals: the person must type a number only the real sign-in screen shows. **Security keys** go further.' },
    ABSENT,
    { id: 'mfa.lockout', skill: 'Respond', responses: ['revoke-sessions', 'remove-mfa-method'], rule: 'Lock them out together: **sign out every session and remove the phone they added**. One without the other lets them back in.' },
    { id: 'mfa.reset', skill: 'Respond', responses: ['reset-password'], rule: '**Change the reused password**, at work and everywhere else it was used.' },
    { id: 'mfa.scope', skill: 'Respond', when: 'scope', rule: 'Nothing ran on a PC, so **no isolating or restoring**. The fix is the account, not the network.' },
  ],
  'vishing-helpdesk': [
    { id: 'vish.call', skill: 'Spot', stages: ['call'], rule: 'A caller who says they are staff, **from a number not in the directory**, is the first warning.' },
    { id: 'vish.reset', skill: 'Spot', stages: ['helpdesk-reset', 'signin'], rule: 'An **MFA reset with no callback in the ticket**, then a new device signing in, is an account takeover.' },
    { id: 'vish.export', skill: 'Spot', stages: ['objective', 'pivot-bank'], rule: 'A **full payroll export from an outside address** means personal data has left.' },
    { id: 'vish.decoy', skill: 'Spot', when: 'decoy', rule: 'Not every alarm is an attack. **Check for a ticket, a travel form or an approved change** first. A pushy but real call is pressure, not proof.' },
    { id: 'vish.entry', skill: 'Understand', when: 'entry', rule: 'It started with **a phone call**, not a hack. Security keys could not help, because the helpdesk **reset them**.' },
    { id: 'vish.story', skill: 'Understand', when: 'story', rule: 'Before any MFA reset, **call back on a number you already know**, however urgent the caller sounds.' },
    ABSENT,
    { id: 'vish.callback', skill: 'Respond', responses: ['callback-verify'], rule: '**Call the real person on the directory number.** They will tell you they never called.' },
    { id: 'vish.undo', skill: 'Respond', responses: ['remove-mfa-method', 'revoke-sessions', 'reset-password'], rule: 'Undo the reset: **remove the attacker\'s authenticator, sign them out, set a new password**.' },
    { id: 'vish.scope', skill: 'Respond', when: 'scope', rule: 'Pressure is not evidence. **Remove the attacker, not the worker**: no disabling or cutting off the network.' },
  ],
  'infostealer-download': [
    { id: 'info.download', skill: 'Spot', stages: ['download'], rule: 'An installer from **an uncategorised site** instead of the Software Centre is the first sign.' },
    { id: 'info.unsigned', skill: 'Spot', stages: ['run-installer'], rule: 'An installer starting **an unsigned program from a user folder** is the signal, even when the tool works.' },
    { id: 'info.steal', skill: 'Spot', stages: ['steal', 'replay', 'objective', 'pivot-lateral'], rule: 'A program **reading saved passwords and cookies, then uploading**, is a stealer at work.' },
    { id: 'info.decoy', skill: 'Spot', when: 'decoy', rule: 'Not every alarm is an attack. A device **with a matching IT ticket**, or software from **the Software Centre**, is ordinary once you check.' },
    { id: 'info.entry', skill: 'Understand', when: 'entry', rule: 'It started with **the download**. Get software from **the official source or the company portal**, never a search ad.' },
    { id: 'info.story', skill: 'Understand', when: 'story', rule: '**EDR in audit mode** sees the problem but does not stop it. Someone has to **act on the alert** fast.' },
    ABSENT,
    { id: 'info.isolate', skill: 'Respond', responses: ['isolate-endpoint', 'preserve-evidence'], rule: 'Cut off **only that one laptop**, and **save its evidence** before anything is wiped.' },
    { id: 'info.sessions', skill: 'Respond', responses: ['revoke-sessions', 'reset-password'], rule: 'Stolen cookies work without a password. **Sign out every session** and change the passwords that were saved.' },
    { id: 'info.scope', skill: 'Respond', when: 'scope', rule: 'One laptop does not need the whole network cut. **Isolate the device, not the segment.**' },
  ],
  'exploited-service': [
    { id: 'vpn.exploit', skill: 'Spot', stages: ['scan', 'exploit'], rule: 'Scanning that **reads your VPN\'s version**, then **a huge login request that errors**, is an attacker checking for a known flaw and using it.' },
    { id: 'vpn.inside', skill: 'Spot', stages: ['persist', 'creds'], rule: 'A **file not in the vendor\'s firmware**, or **admin activity at night with no approved change**, means someone is inside.' },
    { id: 'vpn.spread', skill: 'Spot', stages: ['lateral', 'pivot-ransom', 'objective'], rule: '**Backups being deleted** or **gigabytes leaving at night** means act now, before ransomware.' },
    { id: 'vpn.decoy', skill: 'Spot', when: 'decoy', rule: 'Not every alarm is an attack. Scanning **the firewall already blocked**, or a big transfer **with an approved change**, is ordinary.' },
    { id: 'vpn.entry', skill: 'Understand', when: 'entry', rule: 'Nobody clicked. It started with **a known flaw whose fix was already out**. Patch **internet-facing systems first**.' },
    { id: 'vpn.story', skill: 'Understand', when: 'story', rule: '**Segmentation** stops a broken VPN reaching the file servers, and **offline backups** let you recover.' },
    ABSENT,
    { id: 'vpn.contain', skill: 'Respond', responses: ['preserve-evidence', 'isolate-endpoint'], rule: '**Save the evidence**, then take the appliance **off the internet until it is patched**.' },
    { id: 'vpn.creds', skill: 'Respond', responses: ['reset-password', 'revoke-sessions'], rule: 'The appliance held VPN passwords: **reset them all and end every VPN session**.' },
    { id: 'vpn.scope', skill: 'Respond', when: 'scope', rule: 'Big moves need big evidence. **Deleted backups** are what justify cutting off the server zone.' },
  ],
};

export const rulesFor = (threat: LabThreatId) => LAB_RULES[threat] ?? [];

/** The rule a moment teaches, if this lesson has one. */
export function ruleFor(threat: LabThreatId, q: { stage?: string; response?: LabResponseId; when?: LabRule['when'] }): LabRule | undefined {
  return rulesFor(threat).find((r) =>
    (q.stage !== undefined && r.stages?.includes(q.stage)) ||
    (q.response !== undefined && r.responses?.includes(q.response)) ||
    (q.when !== undefined && r.when === q.when));
}

export type LabLearned = Record<Skill, Array<{ id: string; rule: string; firstTry: boolean }>>;

/**
 * What this run taught, from what the learner got right. Each question is answered once, so every
 * rule here was right first time.
 */
export function labLearned(threat: LabThreatId, got: {
  /** Stage ids of real signals correctly called part of the attack. */
  spotStages: string[];
  /** At least one alarming-looking line correctly called ordinary. */
  decoyRight: boolean;
  entryRight: boolean;
  /** At least one "did this happen?" check answered right. */
  checkRight: boolean;
  /** Needed or helpful moves the learner picked. */
  goodMoves: LabResponseId[];
  /** The plan had nothing it did not need. */
  inScope: boolean;
}): LabLearned | undefined {
  const rules = rulesFor(threat);
  if (!rules.length) return undefined;
  const out: LabLearned = { Spot: [], Understand: [], Respond: [] };
  for (const r of rules) {
    const ok =
      (r.stages && r.stages.some((s) => got.spotStages.includes(s))) ||
      (r.responses && r.responses.some((x) => got.goodMoves.includes(x))) ||
      (r.when === 'decoy' && got.decoyRight) ||
      ((r.when === 'entry' || r.when === 'story') && got.entryRight) ||
      (r.when === 'absent' && got.checkRight) ||
      (r.when === 'scope' && got.inScope);
    if (ok) out[r.skill].push({ id: r.id, rule: r.rule, firstTry: true });
  }
  return out;
}
