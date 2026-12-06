// Signal Room — Risk Lab simulation core.
//
// Pure and deterministic: the same LabConfig (including `seed`) always produces the same LabRun.
// No Date, no Math.random. Every random choice is drawn from a hash of (seed, threat, stage, purpose),
// so switching one control on or off changes only the rolls that involve that control. That keeps
// "what if" comparisons honest: the rest of the story stays the same.
//
// Every person, organisation, host, domain and IP here is fictional (Merbau University, *.example
// domains, RFC 5737 addresses 192.0.2.x / 198.51.100.x / 203.0.113.x). Nothing here is real malware
// or exploit code; stages describe behaviour in plain language only.
//
// Probabilities and money figures are ILLUSTRATIVE teaching values, not measured rates. Where a
// direction is research-backed, the comment says so; see docs/research/risk-lab-research.md.

import { fmt } from '../time';

// ============================================================================ types

export type LabThreatId =
  | 'payroll-attachment'
  | 'aitm-phish'
  | 'mfa-fatigue'
  | 'vishing-helpdesk'
  | 'quishing'
  | 'infostealer-download'
  | 'exploited-service'
  | 'ransomware-precursor';

export type LabControlId =
  | 'attachment-sandbox'
  | 'lookalike-domain'
  | 'report-button'
  | 'mfa-push'
  | 'mfa-number-match'
  | 'mfa-fido2'
  | 'conditional-access'
  | 'edr-block'
  | 'edr-audit'
  | 'helpdesk-callback'
  | 'least-privilege'
  | 'allow-listing'
  | 'offline-backups'
  | 'segmentation'
  | 'patch-sla';

export type LabResponseId =
  | 'isolate-endpoint'
  | 'revoke-sessions'
  | 'remove-mfa-method'
  | 'reset-password'
  | 'block-sender'
  | 'purge-message'
  | 'callback-verify'
  | 'disable-account'
  | 'isolate-segment'
  | 'restore-backup'
  | 'notify-pdpa'
  | 'preserve-evidence';

export type TargetRole = 'new-starter' | 'payroll-lead' | 'developer' | 'helpdesk' | 'exec-assistant';
export type Awareness = 'new' | 'trained' | 'champion';
export type Workload = 'normal' | 'deadline';
export type ReportingCulture = 'blame' | 'neutral' | 'just';
export type LiveEventId = 'attacker-pivot' | 'second-wave' | 'vip-pressure' | 'legit-lookalike';
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface PeopleFactors {
  role: TargetRole;
  awareness: Awareness;
  workload: Workload;
  culture: ReportingCulture;
}

export interface LabConfig {
  seed: number;
  threatId: LabThreatId;
  /** Enabled defences. Controls in the same group (MFA type, EDR mode) are mutually exclusive; the last one wins. */
  controls: LabControlId[];
  people: PeopleFactors;
  difficulty: Difficulty;
  /** Night or weekend: people are tired and the on-call team is slower. */
  afterHours?: boolean;
  /** Minutes since midnight when the attack starts. Defaults to the threat's usual start. */
  startMinute?: number;
  /** 'auto' picks one at difficulty ≥ 4. 'none' disables. */
  liveEvent?: 'auto' | 'none' | LiveEventId;
}

export type StageOutcome = 'succeeded' | 'prevented' | 'detected' | 'not-reached';
export type EffectKind = 'prevents' | 'detects' | 'reduces';

export interface LabImpact {
  accounts: number;
  records: number;
  downtimeHours: number;
  moneyLow: number;
  moneyHigh: number;
}

interface SigT {
  src: string;
  text: string;
  /** Explicit wording shown only at difficulty 1–2 (e.g. "ALERT"). */
  alert?: string;
  why: string;
  /** Minutes after the stage time. */
  offset?: number;
}

interface HumanStep {
  /** Illustrative base chance the person takes the risky action. */
  base: number;
  /** What the person does when they fall for it. */
  action: string;
  /** What happened when they didn't. */
  resisted: string;
}

export interface LabStage {
  id: string;
  label: string;
  plain: string;
  attack?: string;
  /** True when the ATT&CK mapping is a best fit rather than a confident match. */
  attackUnsure?: boolean;
  gap: [number, number];
  human?: HumanStep;
  /** If none of these controls is enabled, the stage succeeds without the person's involvement. */
  needsAnyControl?: { ids: LabControlId[]; elseReason: string };
  signals: SigT[];
  blocked?: SigT;
  impact?: Partial<LabImpact>;
  /** Responses that become necessary once this stage has happened. */
  needs?: LabResponseId[];
  /** Side branch: being stopped here does not stop the main chain. */
  optional?: boolean;
}

export interface LabThreat {
  id: LabThreatId;
  name: string;
  plain: string;
  /** Matching card id in shared/content/threatLibrary.ts. */
  libraryIds: string[];
  defaultStart: number;
  defaultRole: TargetRole;
  entryStageId: string;
  source: string;
  stages: LabStage[];
  pivot: { after: string; stage: LabStage };
  /** Responses that are sensible here even if not strictly required (never penalised). */
  helpful: LabResponseId[];
}

export interface ControlEffect {
  stage: string;
  threats?: LabThreatId[];
  kind: EffectKind;
  /** 0..1. For prevents/detects: chance per attempt. For reduces: share of that stage's impact removed. */
  strength: number;
  reason: string;
}

export interface LabControl {
  id: LabControlId;
  name: string;
  plain: string;
  limits: string;
  group?: 'mfa' | 'edr';
  alertSource: string;
  effects: ControlEffect[];
}

export interface LabResponse {
  id: LabResponseId;
  label: string;
  plain: string;
  /** 0 harmless … 3 very disruptive. */
  disruption: 0 | 1 | 2 | 3;
  cost: string;
}

export interface StageResult {
  stageId: string;
  label: string;
  plain: string;
  attack?: string;
  attackUnsure?: boolean;
  outcome: StageOutcome;
  /** Minutes since midnight. */
  at: number;
  clock: string;
  /** Control id, 'person', 'report' or 'containment' — whatever decided this outcome. */
  by?: string;
  byName?: string;
  reason: string;
  notes: string[];
  optional?: boolean;
  live?: boolean;
}

export interface LabEvent {
  id: string;
  at: number;
  /** When the line appeared in the console (log ingestion delay at higher difficulty). */
  visibleAt: number;
  clock: string;
  source: string;
  line: string;
  isSignal: boolean;
  stageId?: string;
  /** Benign event that is designed to look alarming. */
  decoy?: boolean;
  live?: boolean;
  why: string;
}

export interface GroundTruth {
  threatId: LabThreatId;
  threatName: string;
  entryStageId: string;
  entryLabel: string;
  source: string;
  story: string[];
  trueSignalIds: string[];
  finalStageReached: string;
}

export interface WhatIf {
  controlId: LabControlId;
  controlName: string;
  change: 'add' | 'remove';
  /** Positive = more harm, negative = less harm. */
  harmDelta: number;
  impactDelta: LabImpact;
  stagesSucceededDelta: number;
  stoppedAt?: string;
  summary: string;
}

export interface LiveEventRecord {
  id: LiveEventId;
  label: string;
  at: number;
  clock: string;
  effect: string;
}

export interface LabRun {
  config: LabConfig;
  threat: { id: LabThreatId; name: string; plain: string };
  person: { name: string; first: string; user: string; host: string; roleLabel: string };
  chain: StageResult[];
  timeline: LabEvent[];
  truth: GroundTruth;
  impact: LabImpact & { harm: number; illustrative: true; note: string };
  report?: { reported: boolean; at?: number; clock?: string; reason: string };
  containedAt?: number;
  liveEvent?: LiveEventRecord;
  /** Responses that this run's outcome makes necessary (used by scoreResponse). */
  neededResponses: LabResponseId[];
  whatIf: WhatIf[];
  summary: string[];
}

// ============================================================================ deterministic randomness

function hashString(s: string): number {
  // FNV-1a 32-bit
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Independent, reproducible roll in [0,1) for a (seed, key...) pair. */
export function roll(seed: number, ...key: Array<string | number>): number {
  return mulberry32(hashString(`${seed}|${key.join('|')}`))();
}

function between(seed: number, range: [number, number], ...key: Array<string | number>): number {
  return range[0] + Math.floor(roll(seed, ...key) * (range[1] - range[0] + 1));
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const clockOf = (minute: number): string => fmt((((minute % 1440) + 1440) % 1440) * 60, false);
const pct = (p: number) => `${Math.round(p * 100)}%`;

// ============================================================================ people

const PEOPLE: Record<TargetRole, { name: string; first: string; user: string; host: string; roleLabel: string; mult: number }> = {
  // Weak evidence (vendor simulation data) suggests new hires click more in their first months.
  'new-starter': { name: 'Rin Hassan', first: 'Rin', user: 'rin.hassan', host: 'FIN-WS-1147', roleLabel: 'Payroll assistant, first week', mult: 1.25 },
  'payroll-lead': { name: 'Amina Rahman', first: 'Amina', user: 'amina.rahman', host: 'FIN-WS-1417', roleLabel: 'Payroll lead', mult: 1.0 },
  developer: { name: 'Daniel Wong', first: 'Daniel', user: 'daniel.wong', host: 'DEV-WS-1174', roleLabel: 'Web developer', mult: 0.95 },
  helpdesk: { name: 'Farid Ismail', first: 'Farid', user: 'farid.ismail', host: 'IT-WS-0420', roleLabel: 'IT helpdesk analyst', mult: 1.1 },
  // Assistants handle executives' urgent requests, so pressure-based lures fit their day.
  'exec-assistant': { name: 'Tan Mei Ling', first: 'Mei Ling', user: 'meiling.tan', host: 'EXE-WS-0310', roleLabel: 'Executive assistant to the Deputy VC', mult: 1.15 },
};

// Training has a small, inconsistent effect on clicking in large field studies (Ho et al., IEEE S&P 2025;
// Lain et al., IEEE S&P 2022). So awareness moves click chance only modestly; its bigger effect here is on
// reporting, which Lain et al. found fast and sustainable when made easy.
const AWARENESS_CLICK: Record<Awareness, number> = { new: 1.1, trained: 0.92, champion: 0.8 };
const AWARENESS_REPORT: Record<Awareness, number> = { new: 0.2, trained: 0.38, champion: 0.65 };
// Feeling rushed was the one significant predictor of clicking in a hospital field study (Jalali et al., JMIR 2020).
const WORKLOAD_CLICK: Record<Workload, number> = { normal: 1.0, deadline: 1.3 };
// NCSC guidance: blaming people who click suppresses reporting. Direction is guidance-based, size is illustrative.
const CULTURE_REPORT: Record<ReportingCulture, number> = { blame: 0.45, neutral: 1.0, just: 1.45 };
const CULTURE_DELAY: Record<ReportingCulture, [number, number]> = { blame: [45, 120], neutral: [12, 35], just: [3, 10] };

// ============================================================================ controls

export const LAB_CONTROLS: LabControl[] = [
  {
    id: 'attachment-sandbox',
    name: 'Attachment sandboxing and archive/script blocking',
    plain: 'Email attachments are opened in a safe test machine first, and risky types (zipped scripts, macros) are blocked before they reach anyone.',
    limits: 'Misses some new tricks, and cannot see a QR code printed inside an image or PDF very well.',
    alertSource: 'Mail filter',
    effects: [
      { stage: 'deliver', threats: ['payroll-attachment'], kind: 'prevents', strength: 0.85, reason: 'Attachment sandboxing blocked the zipped script before it reached the inbox.' },
      { stage: 'deliver', threats: ['quishing'], kind: 'prevents', strength: 0.25, reason: 'Attachment sandboxing read the QR code in the PDF and quarantined the message.' },
      { stage: 'download', threats: ['infostealer-download'], kind: 'detects', strength: 0.2, reason: 'The web gateway sandbox flagged the installer after download.' },
    ],
  },
  {
    id: 'lookalike-domain',
    name: 'DMARC enforcement and lookalike-domain detection',
    plain: 'Mail that fakes merbau.example is rejected, and mail from near-copies such as merbau-payrol1.example is labelled or held.',
    limits: 'DMARC only protects your own domain. A lookalike domain can pass its own checks, so detection is a separate, partial net.',
    alertSource: 'Mail filter',
    effects: [
      { stage: 'deliver', threats: ['payroll-attachment', 'aitm-phish'], kind: 'detects', strength: 0.6, reason: 'Lookalike-domain detection flagged the sender as a near-copy of merbau.example.' },
      { stage: 'deliver', threats: ['quishing'], kind: 'detects', strength: 0.45, reason: 'Lookalike-domain detection flagged the sender domain.' },
    ],
  },
  {
    id: 'report-button',
    name: 'One-click Report button and trained staff',
    plain: 'Anyone can report a suspicious message or call in one step, and IT replies with thanks. Reports are triaged quickly.',
    limits: 'Only works if people report, including after they clicked. Many reports are false alarms, which is fine.',
    alertSource: 'Report queue',
    // Effect is applied through the reporting model (raises report chance), not per stage.
    effects: [],
  },
  {
    id: 'mfa-push',
    name: 'Push MFA (approve / deny only)',
    plain: 'Signing in sends an "Approve?" prompt to your phone.',
    limits: 'People can be worn down by repeated prompts (MFA fatigue). Does not stop fake sign-in pages that pass your approval through.',
    group: 'mfa',
    alertSource: 'Identity',
    effects: [
      { stage: 'signin', threats: ['payroll-attachment', 'infostealer-download', 'ransomware-precursor'], kind: 'prevents', strength: 0.5, reason: 'Push MFA asked the real owner to approve the attacker\'s sign-in, and they denied it.' },
    ],
  },
  {
    id: 'mfa-number-match',
    name: 'Number-matching push MFA',
    plain: 'The prompt only works if you type the number shown on the sign-in screen, so you cannot approve a sign-in you did not start.',
    limits: 'CISA calls this an interim step. A fake sign-in page can still show you the number and relay it.',
    group: 'mfa',
    alertSource: 'Identity',
    effects: [
      { stage: 'mfa-approve', kind: 'prevents', strength: 0.92, reason: 'Number-matching MFA: the prompt needed the number from the attacker\'s screen, so a tired "approve" did nothing.' },
      { stage: 'signin', threats: ['payroll-attachment', 'infostealer-download', 'ransomware-precursor'], kind: 'prevents', strength: 0.8, reason: 'Number-matching MFA: the stolen password was not enough without the number on the attacker\'s screen.' },
    ],
  },
  {
    id: 'mfa-fido2',
    name: 'Phishing-resistant MFA (FIDO2 security key or passkey)',
    plain: 'Sign-in uses a key bound to the real Merbau sign-in site. A fake site cannot use it, and there is nothing to type or approve.',
    limits: 'Only phishing-resistant if older methods (SMS, push) are switched off. Does not stop the helpdesk being talked into registering a new key, or malware stealing a session after sign-in.',
    group: 'mfa',
    alertSource: 'Identity',
    effects: [
      { stage: 'session', threats: ['aitm-phish', 'quishing'], kind: 'prevents', strength: 0.97, reason: 'Phishing-resistant MFA (FIDO2): the key only answers the real sign-in site, so the fake page could not complete sign-in or capture a session.' },
      { stage: 'mfa-approve', kind: 'prevents', strength: 0.99, reason: 'Phishing-resistant MFA (FIDO2): there is no prompt to approve, so push spam has nothing to work with.' },
      { stage: 'signin', threats: ['payroll-attachment', 'infostealer-download', 'ransomware-precursor'], kind: 'prevents', strength: 0.95, reason: 'Phishing-resistant MFA (FIDO2): a stolen password alone could not sign in.' },
    ],
  },
  {
    id: 'conditional-access',
    name: 'Conditional access with device compliance',
    plain: 'Work accounts only open from Merbau-managed, healthy devices. A sign-in from an unknown laptop is blocked or challenged.',
    limits: 'Malware on a managed device rides along with the real device. Exceptions for "just this once" weaken it.',
    alertSource: 'Identity',
    effects: [
      { stage: 'replay', kind: 'prevents', strength: 0.75, reason: 'Conditional access blocked the stolen session because it came from a device Merbau does not manage.' },
      { stage: 'register-method', kind: 'detects', strength: 0.6, reason: 'Conditional access flagged a new sign-in method registered from an unmanaged device.' },
      { stage: 'signin', threats: ['vishing-helpdesk', 'mfa-fatigue'], kind: 'prevents', strength: 0.7, reason: 'Conditional access blocked the sign-in from an unmanaged device, even with valid MFA.' },
      { stage: 'signin', threats: ['ransomware-precursor'], kind: 'detects', strength: 0.5, reason: 'Conditional access flagged the remote-access sign-in from an unfamiliar device.' },
    ],
  },
  {
    id: 'edr-block',
    name: 'EDR in block mode',
    plain: 'The endpoint agent watches what programs do and stops harmful behaviour automatically, then alerts IT.',
    limits: 'Needs to be on every device; cannot run on most network appliances. Determined attackers try to switch it off.',
    group: 'edr',
    alertSource: 'Endpoint agent',
    effects: [
      { stage: 'execute', kind: 'prevents', strength: 0.85, reason: 'EDR in block mode stopped the script when it started reading saved browser passwords.' },
      { stage: 'run-installer', kind: 'prevents', strength: 0.7, reason: 'EDR in block mode stopped the installer\'s hidden stealer process.' },
      { stage: 'lateral', kind: 'prevents', strength: 0.5, reason: 'EDR in block mode stopped the remote-login tool on the first server it reached.' },
      { stage: 'tools', kind: 'prevents', strength: 0.6, reason: 'EDR in block mode quarantined the attacker\'s admin tools as they were copied in.' },
      { stage: 'encrypt', kind: 'prevents', strength: 0.6, reason: 'EDR in block mode stopped mass file encryption after the first few hundred files.' },
    ],
  },
  {
    id: 'edr-audit',
    name: 'EDR in audit (passive) mode',
    plain: 'The endpoint agent records and alerts on harmful behaviour but does not stop it. Someone has to read the alert.',
    limits: 'Useful evidence, slow protection: the action finishes before a person reacts. CISA has documented an unreviewed EDR alert delaying detection by weeks.',
    group: 'edr',
    alertSource: 'Endpoint agent',
    effects: [
      { stage: 'execute', kind: 'detects', strength: 0.85, reason: 'EDR in audit mode recorded the script reading saved passwords and raised an alert, but did not stop it.' },
      { stage: 'run-installer', kind: 'detects', strength: 0.7, reason: 'EDR in audit mode alerted on the installer\'s hidden process, but did not stop it.' },
      { stage: 'lateral', kind: 'detects', strength: 0.6, reason: 'EDR in audit mode alerted on remote logins between servers.' },
      { stage: 'tools', kind: 'detects', strength: 0.6, reason: 'EDR in audit mode alerted on admin tools being copied in.' },
      { stage: 'encrypt', kind: 'detects', strength: 0.9, reason: 'EDR in audit mode alerted on mass file changes, but did not stop them.' },
    ],
  },
  {
    id: 'helpdesk-callback',
    name: 'Helpdesk callback verification policy',
    plain: 'Before resetting a password or MFA, the helpdesk calls the person back on the number in the staff directory, or checks with their manager.',
    limits: 'Only works if followed under pressure. Attackers often push hardest with fake urgency from a "VIP".',
    alertSource: 'Helpdesk',
    effects: [
      { stage: 'helpdesk-reset', kind: 'prevents', strength: 0.9, reason: 'Helpdesk callback policy: Farid called the directory number back; the real staff member had not asked for a reset.' },
    ],
  },
  {
    id: 'least-privilege',
    name: 'Least privilege (no local admin)',
    plain: 'Everyday accounts cannot install software or change system settings. Admin rights are separate and used only when needed.',
    limits: 'Does not stop programs that run as the user, or stealing what the user can already reach.',
    alertSource: 'Endpoint',
    effects: [
      { stage: 'run-installer', kind: 'prevents', strength: 0.55, reason: 'Least privilege: the installer needed admin rights Daniel\'s everyday account does not have.' },
      { stage: 'persist', threats: ['payroll-attachment'], kind: 'reduces', strength: 0.3, reason: 'Least privilege limited what the script could change on the PC.' },
      { stage: 'backups', kind: 'prevents', strength: 0.45, reason: 'Least privilege: the stolen account was not allowed to delete backup copies.' },
      { stage: 'lateral', kind: 'reduces', strength: 0.3, reason: 'Least privilege: the harvested account reached fewer servers.' },
    ],
  },
  {
    id: 'allow-listing',
    name: 'Application allow-listing (Software Centre only)',
    plain: 'Only approved programs from the Merbau Software Centre can run. Unknown downloads and scripts are blocked.',
    limits: 'Needs upkeep; abuse of approved tools ("living off the land") still works.',
    alertSource: 'Endpoint',
    effects: [
      { stage: 'run-installer', kind: 'prevents', strength: 0.9, reason: 'Application allow-listing: the downloaded installer is not in the Software Centre, so it never ran.' },
      { stage: 'execute', kind: 'prevents', strength: 0.6, reason: 'Application allow-listing with script control blocked the unsigned script.' },
      { stage: 'tools', kind: 'prevents', strength: 0.5, reason: 'Application allow-listing blocked unapproved remote-access tools.' },
    ],
  },
  {
    id: 'offline-backups',
    name: 'Offline / immutable backups (tested)',
    plain: 'Copies of important data are kept where an attacker with a stolen account cannot delete or encrypt them, and restores are practised.',
    limits: 'Speeds recovery; does not stop data being stolen. Cloud "immutable" storage still needs careful setup.',
    alertSource: 'Backup',
    effects: [
      { stage: 'encrypt', kind: 'reduces', strength: 0.75, reason: 'Offline backups: files were restored from the untouched offline copy, cutting downtime.' },
      { stage: 'backups', kind: 'reduces', strength: 0.5, reason: 'Offline backups: online copies were deleted, but the offline copy was out of reach.' },
    ],
  },
  {
    id: 'segmentation',
    name: 'Network segmentation',
    plain: 'Office PCs, servers and appliances sit in separate network zones, so one compromised machine cannot reach everything.',
    limits: 'Rules drift over time. Does not stop attacks that only use cloud accounts.',
    alertSource: 'Firewall',
    effects: [
      { stage: 'lateral', kind: 'prevents', strength: 0.75, reason: 'Network segmentation: the VPN zone has no route to the file servers, so the remote login failed.' },
      { stage: 'encrypt', kind: 'reduces', strength: 0.5, reason: 'Network segmentation kept encryption to one zone.' },
      { stage: 'pivot-lateral', kind: 'prevents', strength: 0.7, reason: 'Network segmentation: the developer laptop could not reach the build servers directly.' },
    ],
  },
  {
    id: 'patch-sla',
    name: 'Patch SLA for internet-facing systems',
    plain: 'Security fixes for anything reachable from the internet are applied within days, fastest for flaws known to be exploited.',
    limits: 'No help before a fix exists (zero-day), and patching does not remove an attacker who got in earlier.',
    alertSource: 'Vulnerability scanner',
    effects: [
      { stage: 'exploit', kind: 'prevents', strength: 0.9, reason: 'Patch SLA: the VPN appliance fix was applied within the deadline, so the exploit attempt failed.' },
    ],
  },
];

const CONTROL_BY_ID = Object.fromEntries(LAB_CONTROLS.map((c) => [c.id, c])) as Record<LabControlId, LabControl>;

// ============================================================================ responses

export const LAB_RESPONSES: LabResponse[] = [
  { id: 'isolate-endpoint', label: 'Isolate the endpoint', plain: 'Cut one computer off the network while keeping it powered on for investigation.', disruption: 1, cost: 'One person loses their PC for a while.' },
  { id: 'revoke-sessions', label: 'Revoke sessions', plain: 'Sign the account out everywhere, ending any stolen logged-in session.', disruption: 0, cost: 'The person signs in again.' },
  { id: 'remove-mfa-method', label: 'Remove unknown MFA methods', plain: 'Delete any sign-in phone or key the person does not recognise.', disruption: 0, cost: 'Minimal.' },
  { id: 'reset-password', label: 'Reset the password', plain: 'Set a new password that the attacker does not know.', disruption: 0, cost: 'Minimal.' },
  { id: 'block-sender', label: 'Block sender and domain', plain: 'Stop more mail arriving from the attacker\'s address and domain.', disruption: 0, cost: 'None, unless the domain is a real partner.' },
  { id: 'purge-message', label: 'Purge the message everywhere', plain: 'Remove every copy of the message from all mailboxes, including any forwarded copies.', disruption: 0, cost: 'None.' },
  { id: 'callback-verify', label: 'Call back to verify', plain: 'Phone the person on the directory number to confirm what they did or asked for.', disruption: 0, cost: 'A few minutes.' },
  { id: 'disable-account', label: 'Disable the account', plain: 'Lock the account completely until it is checked.', disruption: 2, cost: 'The person cannot work; anything they own (payroll, releases) stops.' },
  { id: 'isolate-segment', label: 'Isolate a network segment', plain: 'Cut a whole floor or server zone off the network.', disruption: 3, cost: 'Everyone in that zone stops working; running jobs (backups, payroll) fail.' },
  { id: 'restore-backup', label: 'Restore from backup', plain: 'Wipe and roll systems back to a clean backup copy.', disruption: 2, cost: 'Work since the backup is lost; evidence on the system is overwritten.' },
  { id: 'notify-pdpa', label: 'Notify stakeholders / start PDPA assessment', plain: 'Tell management and the data protection officer, and assess whether personal data was affected and who must be told.', disruption: 0, cost: 'Staff time; legal review.' },
  { id: 'preserve-evidence', label: 'Preserve evidence (forensic image)', plain: 'Copy logs and a disk/memory image before anything is wiped or restored.', disruption: 0, cost: 'An hour of specialist time.' },
];

/** A sensible default order: contain, keep evidence, close the account doors together, clean up, recover, notify. */
export const RESPONSE_ORDER: LabResponseId[] = [
  'isolate-endpoint', 'isolate-segment', 'preserve-evidence', 'remove-mfa-method', 'revoke-sessions', 'reset-password',
  'disable-account', 'block-sender', 'purge-message', 'callback-verify', 'restore-backup', 'notify-pdpa',
];

const RESPONSE_BY_ID = Object.fromEntries(LAB_RESPONSES.map((r) => [r.id, r])) as Record<LabResponseId, LabResponse>;

// ============================================================================ threats

const T = (h: number, m: number) => h * 60 + m;

export const LAB_THREATS: LabThreat[] = [
  {
    id: 'payroll-attachment',
    name: 'Payroll phishing attachment',
    plain: 'A fake "updated payroll schedule" email carries a zipped script. Opening it lets the attacker steal saved passwords and take over the mailbox.',
    libraryIds: ['payroll-phishing', 'infostealer'],
    defaultStart: T(16, 31),
    defaultRole: 'payroll-lead',
    entryStageId: 'deliver',
    source: 'Email from the lookalike domain merbau-payrol1.example (digit one), sent to the Finance list.',
    helpful: ['block-sender', 'callback-verify', 'preserve-evidence'],
    stages: [
      {
        id: 'deliver', label: 'Lure delivered', attack: 'T1566.001', gap: [0, 0],
        plain: 'The email arrives in 7 Finance inboxes. It passes email checks for its own lookalike domain.',
        signals: [
          { src: 'Mail gateway', text: 'Delivered from payroll-notice@merbau-payrol1.example to 7 recipients · "Updated December payroll schedule" · attachment Dec_Payroll_Update.zip', why: 'The sender domain ends in a digit one, not merbau.example. A zipped script is not a schedule.' },
        ],
        blocked: { src: 'Mail filter', text: 'Quarantined: Dec_Payroll_Update.zip contains a script file (.js) · 7 recipients · from merbau-payrol1.example', alert: 'BLOCKED', why: 'The filter stopped the lure before anyone saw it.' },
        needs: ['purge-message', 'block-sender'],
      },
      {
        id: 'open', label: 'Attachment opened', attack: 'T1204.002', gap: [4, 12],
        plain: 'Someone under deadline pressure opens the zip and double-clicks the file inside.',
        human: { base: 0.35, action: 'opened the zip and double-clicked the file inside', resisted: 'checked the sender, noticed "payrol1", and left the attachment closed' },
        signals: [
          { src: 'Endpoint', text: '{host} · {user} · explorer.exe extracted Dec_Payroll_Update.js from Dec_Payroll_Update.zip', why: 'A script file pulled out of an email attachment on a Finance PC.' },
        ],
      },
      {
        id: 'execute', label: 'Script runs', attack: 'T1059.007', attackUnsure: true, gap: [0, 1],
        plain: 'The script runs and reads passwords and cookies saved in the browser.',
        signals: [
          { src: 'Endpoint', text: '{host} · wscript.exe ran Dec_Payroll_Update.js · read browser "Login Data" store · outbound 198.51.100.23:443', alert: 'HIGH', why: 'A script reading the browser password store and connecting out straight after the open.' },
        ],
        blocked: { src: 'Endpoint agent', text: '{host} · wscript.exe Dec_Payroll_Update.js terminated · credential-store access prevented', alert: 'BLOCKED', why: 'The endpoint agent stopped the script.' },
        needs: ['isolate-endpoint', 'preserve-evidence'],
      },
      {
        id: 'signin', label: 'Attacker signs in', attack: 'T1078', gap: [6, 14],
        plain: 'Using the stolen password, the attacker signs in to the mailbox from their own computer.',
        needsAnyControl: { ids: ['mfa-push', 'mfa-number-match', 'mfa-fido2'], elseReason: 'No MFA in place: the stolen password alone was enough.' },
        signals: [
          { src: 'Identity', text: 'Sign-in {user} · success · 203.0.113.58 · new device · browser Firefox/Linux', why: 'A successful sign-in from an address and device the person has never used, minutes after the script ran.' },
        ],
        blocked: { src: 'Identity', text: 'Sign-in {user} · password correct · MFA not completed · 203.0.113.58', why: 'Right password, failed second factor: the password is known to someone else.' },
        impact: { accounts: 1 },
        needs: ['reset-password', 'revoke-sessions'],
      },
      {
        id: 'persist', label: 'Hidden mailbox rule', attack: 'T1564.008', gap: [3, 8],
        plain: 'The attacker adds an inbox rule that hides replies, so the victim does not see warnings.',
        signals: [
          { src: 'Mailbox audit', text: 'New-InboxRule on {user} · name "." · move messages containing "payroll" or "phish" to RSS Feeds · from 203.0.113.58', why: 'A rule with a one-character name that hides security words is a classic takeover sign.' },
        ],
        impact: { records: 40 },
      },
      {
        id: 'objective', label: 'Lure sent from the real mailbox', attack: 'T1534', gap: [5, 15],
        plain: 'The attacker sends the same lure from the real mailbox to HR and IT, and reads payroll mail.',
        signals: [
          { src: 'Message trace', text: 'Outbound from {user}@merbau.example to huimin.tan, daniel.wong · "Updated December payroll schedule" · client IP 203.0.113.58', why: 'The real mailbox is now sending the lure, from the attacker\'s address.' },
          { src: 'Mailbox audit', text: 'MailItemsAccessed {user} · 312 items · folder Payroll/December · from 203.0.113.58', why: 'Payroll mail containing staff bank details was read from the attacker\'s address.', offset: 2 },
        ],
        impact: { accounts: 1, records: 860, moneyLow: 15000, moneyHigh: 120000 },
        needs: ['purge-message', 'notify-pdpa'],
      },
    ],
    pivot: {
      after: 'objective',
      stage: {
        id: 'pivot-bank', label: 'Pivot: bank-detail change request', attack: 'T1534', gap: [8, 15],
        plain: 'Mid-incident the attacker changes tactic: from the real mailbox they ask HR to change a staff member\'s salary bank account.',
        signals: [
          { src: 'Message trace', text: 'Outbound from {user}@merbau.example to huimin.tan · "Urgent: bank details change before payroll close" · client IP 203.0.113.58', why: 'A payment-detail change sent from the attacker\'s address.' },
        ],
        impact: { moneyLow: 8000, moneyHigh: 45000 },
        needs: ['callback-verify'],
      },
    },
  },
  {
    id: 'aitm-phish',
    name: 'Fake sign-in page that steals the session (AiTM)',
    plain: 'A link leads to a copy of the Merbau sign-in page that passes the password and MFA to the real site and keeps the logged-in session.',
    libraryIds: ['aitm-session-theft', 'payroll-phishing'],
    defaultStart: T(10, 12),
    defaultRole: 'payroll-lead',
    entryStageId: 'deliver',
    source: 'Email "Your payslip is ready" with a link to login.merbau-portal.example, a proxy of the real sign-in page.',
    helpful: ['block-sender', 'callback-verify'],
    stages: [
      {
        id: 'deliver', label: 'Link delivered', attack: 'T1566.002', gap: [0, 0],
        plain: 'An email "Your December payslip is ready" arrives with a sign-in link.',
        signals: [
          { src: 'Mail gateway', text: 'Delivered from no-reply@merbau-hr.example to 23 recipients · "Your December payslip is ready" · link login.merbau-portal.example', why: 'The link is not the real sign-in domain (login.merbau.example).' },
        ],
        needs: ['purge-message', 'block-sender'],
      },
      {
        id: 'credentials', label: 'Password entered on fake page', attack: 'T1557', gap: [3, 15],
        plain: 'The person clicks and types their password into a page that looks exactly like the real one.',
        human: { base: 0.3, action: 'clicked the link and typed their password into the copied sign-in page', resisted: 'noticed the address bar said merbau-portal.example and closed the page' },
        signals: [
          { src: 'Web proxy', text: '{user} · {host} · GET https://login.merbau-portal.example/?id=4f1a · category: newly registered', why: 'A Merbau-looking sign-in page on a domain registered this week.' },
        ],
        impact: { accounts: 1 },
        needs: ['reset-password'],
      },
      {
        id: 'session', label: 'MFA relayed, session captured', attack: 'T1539', gap: [0, 1],
        plain: 'The fake page passes the MFA step to the real site and keeps the session cookie. Push MFA and number matching do not stop this.',
        signals: [
          { src: 'Identity', text: 'Sign-in {user} · success · MFA satisfied · 198.51.100.77 · user agent differs from device', why: 'MFA passed, but from an address that is not the person\'s PC: the relay server.' },
        ],
        blocked: { src: 'Identity', text: 'Sign-in {user} · FIDO2 assertion refused: origin login.merbau-portal.example does not match', why: 'The security key refused to answer a fake site.' },
        needs: ['revoke-sessions'],
      },
      {
        id: 'replay', label: 'Session reused by attacker', attack: 'T1550.004', gap: [5, 20],
        plain: 'The attacker loads the stolen session into their own browser and is inside the mailbox without signing in.',
        signals: [
          { src: 'Identity', text: 'Token use {user} · 203.0.113.140 · unmanaged device · no interactive sign-in', why: 'The account is in use from a second place without any sign-in: a copied session.' },
        ],
        blocked: { src: 'Identity', text: 'Access blocked {user} · device not compliant · 203.0.113.140', why: 'The stolen session was rejected because the device is not managed.' },
      },
      {
        id: 'register-method', label: 'Attacker adds own MFA device', attack: 'T1098.005', gap: [2, 6],
        plain: 'The attacker registers their own phone as a sign-in method so they can come back after a password reset.',
        signals: [
          { src: 'Identity audit', text: 'Authentication method added for {user} · Authenticator app on "SM-A155F" · from 203.0.113.140', why: 'A new sign-in device the person never set up.' },
        ],
        needs: ['remove-mfa-method'],
      },
      {
        id: 'objective', label: 'Mail and files collected', attack: 'T1114.002', gap: [10, 30],
        plain: 'The attacker quietly downloads mail and OneDrive files, under 1,000 items an hour to avoid notice.',
        signals: [
          { src: 'Cloud audit', text: 'FileDownloaded {user} · 640 files · OneDrive/Finance · 203.0.113.140 · over 52 min', why: 'Steady downloads from the attacker\'s address.' },
        ],
        impact: { records: 2400, moneyLow: 20000, moneyHigh: 150000 },
        needs: ['notify-pdpa', 'preserve-evidence'],
      },
    ],
    pivot: {
      after: 'register-method',
      stage: {
        id: 'pivot-internal', label: 'Pivot: internal phishing', attack: 'T1534', gap: [4, 10],
        plain: 'Mid-incident the attacker uses the trusted mailbox to send the same link to IT and HR.',
        signals: [
          { src: 'Message trace', text: 'Outbound from {user}@merbau.example to 41 internal recipients · "Payslip portal moved" · client 203.0.113.140', why: 'Internal mail sent from the attacker\'s address.' },
        ],
        impact: { accounts: 2 },
        needs: ['purge-message'],
      },
    },
  },
  {
    id: 'mfa-fatigue',
    name: 'MFA fatigue (push bombing)',
    plain: 'With a password from an old breach, the attacker sends prompt after prompt until a tired person taps Approve.',
    libraryIds: ['mfa-fatigue-registered-method', 'password-reuse'],
    defaultStart: T(2, 4),
    defaultRole: 'exec-assistant',
    entryStageId: 'password',
    source: 'A reused password from a breach of an unrelated shopping site, tried against the Merbau sign-in page.',
    helpful: ['callback-verify'],
    stages: [
      {
        id: 'password', label: 'Reused password works', attack: 'T1078', gap: [0, 0],
        plain: 'The attacker tries a password leaked from another website. The person reused it at work.',
        signals: [
          { src: 'Identity', text: 'Sign-in {user} · password correct · MFA required · 198.51.100.140 · location: unfamiliar', why: 'The right password from a new place in the middle of the night.' },
        ],
        impact: { accounts: 1 },
        needs: ['reset-password'],
      },
      {
        id: 'mfa-approve', label: 'Push prompt approved', attack: 'T1621', gap: [3, 12],
        plain: 'Dozens of "Approve?" prompts arrive. Eventually one is approved to make them stop.',
        human: { base: 0.3, action: 'approved the 14th prompt to make the phone stop buzzing', resisted: 'denied every prompt and did not approve' },
        needsAnyControl: { ids: ['mfa-push', 'mfa-number-match', 'mfa-fido2'], elseReason: 'No MFA in place: the password alone let the attacker in.' },
        signals: [
          { src: 'Identity', text: 'MFA push {user} · 13 denied · 1 approved · 02:00–02:14 · 198.51.100.140', alert: 'HIGH', why: 'Many denied prompts followed by one approval is the pattern of push bombing.' },
        ],
        blocked: { src: 'Identity', text: 'MFA {user} · 9 attempts failed: number not matched / no key · 198.51.100.140', why: 'The attacker could not satisfy the stronger MFA.' },
      },
      {
        id: 'signin', label: 'Attacker signed in', attack: 'T1078', gap: [0, 2],
        plain: 'The attacker is now signed in to the account.',
        signals: [
          { src: 'Identity', text: 'Sign-in {user} · success · 198.51.100.140 · new device · Windows', why: 'Success from the same address that caused the prompts.' },
        ],
        needs: ['revoke-sessions'],
      },
      {
        id: 'register-method', label: 'Attacker adds own MFA device', attack: 'T1098.005', gap: [2, 6],
        plain: 'The attacker registers their own phone, so they no longer need the victim to approve anything.',
        signals: [
          { src: 'Identity audit', text: 'Authentication method added for {user} · phone +60 1X-XXX 0193 · from 198.51.100.140', why: 'A phone number the person does not own.' },
        ],
        needs: ['remove-mfa-method'],
      },
      {
        id: 'objective', label: 'Calendar and mail mined', attack: 'T1114.002', gap: [10, 30],
        plain: 'The attacker reads the Deputy VC\'s calendar and mail through the assistant\'s delegated access.',
        signals: [
          { src: 'Mailbox audit', text: 'MailItemsAccessed (delegate) dvc.office · 1,180 items · by {user} · 198.51.100.140', why: 'Delegated access to an executive mailbox, used from the attacker\'s address.' },
        ],
        impact: { accounts: 1, records: 1180, moneyLow: 10000, moneyHigh: 80000 },
        needs: ['notify-pdpa', 'preserve-evidence'],
      },
    ],
    pivot: {
      after: 'objective',
      stage: {
        id: 'pivot-invoice', label: 'Pivot: fake invoice approval', attack: 'T1534', gap: [5, 15],
        plain: 'Mid-incident the attacker uses the assistant\'s mailbox to "approve" a supplier bank change on the Deputy VC\'s behalf.',
        signals: [
          { src: 'Message trace', text: 'Outbound {user} → ap.team · "DVC approves new bank details for Kayu Supplies" · 198.51.100.140', why: 'A payment approval sent at 02:40 from the attacker\'s address.' },
        ],
        impact: { moneyLow: 30000, moneyHigh: 180000 },
        needs: ['callback-verify'],
      },
    },
  },
  {
    id: 'vishing-helpdesk',
    name: 'Helpdesk voice call resets MFA',
    plain: 'A caller posing as a stressed staff member persuades the helpdesk to reset their MFA, then signs in as them.',
    libraryIds: ['vishing-deepfake', 'mfa-fatigue-registered-method'],
    defaultStart: T(16, 40),
    defaultRole: 'helpdesk',
    entryStageId: 'call',
    source: 'A phone call to the IT helpdesk from an outside number, impersonating Amina Rahman (payroll lead), using details from her public profile.',
    helpful: ['callback-verify', 'reset-password'],
    stages: [
      {
        id: 'call', label: 'Impersonation call', attack: 'T1566.004', gap: [0, 0],
        plain: 'A caller says they are Amina from Payroll, locked out before the payroll deadline, and gives her staff number.',
        signals: [
          { src: 'Phone system', text: 'Inbound to helpdesk ext. 4400 · caller ID +60 3-0000 0417 · not in staff directory · 6 min', why: 'A "staff member" calling from a number that is not theirs.' },
        ],
        needs: ['callback-verify'],
      },
      {
        id: 'helpdesk-reset', label: 'Helpdesk resets MFA', attack: 'T1098.005', gap: [3, 8],
        plain: 'Wanting to help before the deadline, the helpdesk clears the MFA methods and issues a temporary pass.',
        human: { base: 0.45, action: 'reset the MFA and read out a temporary access pass', resisted: 'refused to reset over the phone and offered a callback to the directory number' },
        signals: [
          { src: 'Identity audit', text: 'Authentication methods reset for amina.rahman by {user} · temporary access pass issued · ticket INC-30981 "locked out, payroll deadline"', why: 'An MFA reset from a phone request, with no callback noted in the ticket.' },
        ],
        blocked: { src: 'Helpdesk', text: 'INC-30981 · callback to directory ext. 4410 · Amina: "I did not call" · reset refused', alert: 'ESCALATED', why: 'The callback exposed the impersonation.' },
        impact: { accounts: 1 },
        needs: ['remove-mfa-method', 'reset-password'],
      },
      {
        id: 'signin', label: 'Attacker signs in as Amina', attack: 'T1078', gap: [2, 6],
        plain: 'The caller uses the temporary pass and registers their own authenticator.',
        signals: [
          { src: 'Identity', text: 'Sign-in amina.rahman · temporary access pass · 203.0.113.9 · new device · new authenticator registered', why: 'A new device and a new authenticator straight after the reset.' },
        ],
        needs: ['revoke-sessions'],
      },
      {
        id: 'objective', label: 'Payroll export downloaded', attack: 'T1213', attackUnsure: true, gap: [5, 20],
        plain: 'The attacker downloads the December payroll file with staff bank details.',
        signals: [
          { src: 'Payroll system', text: 'Export "DEC-2026-FULL.csv" by amina.rahman · 4,312 rows · 203.0.113.9', why: 'A full payroll export from an outside address.' },
        ],
        impact: { records: 4312, moneyLow: 40000, moneyHigh: 250000 },
        needs: ['notify-pdpa', 'preserve-evidence'],
      },
    ],
    pivot: {
      after: 'signin',
      stage: {
        id: 'pivot-bank', label: 'Pivot: salary account change', attack: 'T1565.001', attackUnsure: true, gap: [3, 10],
        plain: 'Mid-incident the attacker changes the payroll lead\'s own salary account to a mule account.',
        signals: [
          { src: 'Payroll system', text: 'Bank account changed for employee 10417 (amina.rahman) · by amina.rahman · 203.0.113.9', why: 'Bank details changed from an outside address during the incident.' },
        ],
        impact: { moneyLow: 6000, moneyHigh: 15000 },
        needs: ['callback-verify'],
      },
    },
  },
  {
    id: 'quishing',
    name: 'QR-code phishing (quishing)',
    plain: 'A PDF "parking permit renewal" has a QR code. Scanning it on a personal phone leads to a fake sign-in page, away from work protections.',
    libraryIds: ['quishing', 'aitm-session-theft'],
    defaultStart: T(9, 5),
    defaultRole: 'new-starter',
    entryStageId: 'deliver',
    source: 'Email with a PDF attachment from facilities@merbau-parking.example containing a QR code to a sign-in proxy.',
    helpful: ['block-sender', 'callback-verify'],
    stages: [
      {
        id: 'deliver', label: 'PDF with QR code delivered', attack: 'T1566.001', gap: [0, 0],
        plain: 'An email about renewing a campus parking permit arrives with a PDF. The only link is a QR code image.',
        signals: [
          { src: 'Mail gateway', text: 'Delivered from facilities@merbau-parking.example to 58 recipients · "Parking permit renewal 2027" · Permit_Renewal.pdf (1 image, no text links)', why: 'A PDF whose only content is an image with a QR code hides the link from filters.' },
        ],
        blocked: { src: 'Mail filter', text: 'Quarantined: QR code in Permit_Renewal.pdf decodes to login.merbau-permits.example (newly registered)', alert: 'BLOCKED', why: 'The filter decoded the QR code.' },
        needs: ['purge-message', 'block-sender'],
      },
      {
        id: 'credentials', label: 'QR scanned, password entered on phone', attack: 'T1557', gap: [10, 40],
        plain: 'The person scans the code with their own phone and signs in on a fake page. The work web filter never sees it.',
        human: { base: 0.35, action: 'scanned the QR code on their personal phone and signed in', resisted: 'saw the permit request did not come through the staff portal and ignored the QR code' },
        signals: [
          { src: 'Identity', text: 'Sign-in {user} · success · MFA satisfied · 198.51.100.201 · mobile browser · not {user}\'s enrolled phone', why: 'A sign-in through a relay from a phone browser, not the person\'s usual app.' },
        ],
        impact: { accounts: 1 },
        needs: ['reset-password'],
      },
      {
        id: 'session', label: 'Session captured', attack: 'T1539', gap: [0, 1],
        plain: 'The fake page keeps the session cookie after MFA.',
        signals: [
          { src: 'Identity', text: 'Session issued {user} · 198.51.100.201 · user agent changes mid-session', why: 'The session moves between two browsers.' },
        ],
        blocked: { src: 'Identity', text: 'Sign-in {user} · FIDO2 assertion refused: origin login.merbau-permits.example does not match', why: 'The passkey refused to sign in to a fake site.' },
        needs: ['revoke-sessions'],
      },
      {
        id: 'replay', label: 'Session reused by attacker', attack: 'T1550.004', gap: [5, 20],
        plain: 'The attacker uses the stolen session to open the mailbox from their own laptop.',
        signals: [
          { src: 'Identity', text: 'Token use {user} · 203.0.113.88 · unmanaged device · Teams + Outlook web', why: 'Account use from a device Merbau does not manage, with no sign-in.' },
        ],
        blocked: { src: 'Identity', text: 'Access blocked {user} · device not compliant · 203.0.113.88', why: 'Unmanaged device refused.' },
      },
      {
        id: 'objective', label: 'Mail searched for payment data', attack: 'T1114.002', gap: [10, 30],
        plain: 'The attacker searches the mailbox for "invoice" and "bank" and saves what they find.',
        signals: [
          { src: 'Mailbox audit', text: 'SearchQueryInitiated {user} · "invoice OR bank OR IBAN" · 203.0.113.88', why: 'A payment-focused search from the attacker\'s address.' },
        ],
        impact: { records: 300, moneyLow: 5000, moneyHigh: 60000 },
        needs: ['notify-pdpa'],
      },
    ],
    pivot: {
      after: 'replay',
      stage: {
        id: 'pivot-teams', label: 'Pivot: Teams messages to colleagues', attack: 'T1534', gap: [3, 10],
        plain: 'Mid-incident the attacker messages colleagues on Teams from the account, sharing the same QR code.',
        signals: [
          { src: 'Collaboration audit', text: 'Teams chat from {user} to 12 colleagues · image attachment · 203.0.113.88', why: 'Messages sent from the attacker\'s address.' },
        ],
        impact: { accounts: 2 },
        needs: ['purge-message'],
      },
    },
  },
  {
    id: 'infostealer-download',
    name: 'Infostealer via fake software download',
    plain: 'A developer searches for a free tool, downloads a look-alike installer, and a hidden stealer copies saved passwords and access tokens.',
    libraryIds: ['fake-download', 'infostealer'],
    defaultStart: T(14, 10),
    defaultRole: 'developer',
    entryStageId: 'download',
    source: 'A sponsored search result linking to dbtools-pro.example, a copy of a real database tool\'s site, serving a trojanised installer.',
    helpful: ['preserve-evidence'],
    stages: [
      {
        id: 'download', label: 'Fake installer downloaded', attack: 'T1189', attackUnsure: true, gap: [0, 0],
        plain: 'A sponsored search result leads to a convincing copy of a tool\'s website. The installer is downloaded.',
        signals: [
          { src: 'Web proxy', text: '{user} · {host} · download DBToolsPro-Setup-24.3.exe (88 MB) from dbtools-pro.example · category: uncategorised', why: 'A tool installer from an uncategorised site rather than the Software Centre.' },
        ],
      },
      {
        id: 'run-installer', label: 'Installer runs', attack: 'T1204.002', gap: [1, 5],
        plain: 'The installer works as promised, while also dropping a hidden program.',
        human: { base: 0.6, action: 'ran the installer and clicked through the admin prompt', resisted: 'noticed the site was not the vendor\'s and asked for the tool through the Software Centre' },
        signals: [
          { src: 'Endpoint', text: '{host} · DBToolsPro-Setup-24.3.exe → child process updsvc.exe in AppData · unsigned', alert: 'MEDIUM', why: 'An installer quietly starting an unsigned program from a user folder.' },
        ],
        blocked: { src: 'Endpoint', text: '{host} · DBToolsPro-Setup-24.3.exe blocked · not approved / not permitted', alert: 'BLOCKED', why: 'The installer never ran.' },
        needs: ['isolate-endpoint', 'preserve-evidence'],
      },
      {
        id: 'steal', label: 'Passwords and tokens copied', attack: 'T1555.003', gap: [0, 2],
        plain: 'The stealer copies saved browser passwords, session cookies and code-hosting tokens and sends them out.',
        signals: [
          { src: 'Endpoint', text: '{host} · updsvc.exe read browser cookie store and ~/.git-credentials · upload 2.1 MB to 198.51.100.66', why: 'Credential files read and uploaded by an unknown program.' },
        ],
        impact: { accounts: 1 },
        needs: ['reset-password', 'revoke-sessions'],
      },
      {
        id: 'replay', label: 'Stolen tokens used', attack: 'T1550.004', gap: [30, 120],
        plain: 'Later, someone uses Daniel\'s session and code-hosting token from another country.',
        signals: [
          { src: 'Code hosting', text: 'Token use daniel.wong · clone merbau/staff-portal, merbau/payroll-api · 203.0.113.201 · new location', why: 'Repositories cloned with a token from an address Daniel has never used.' },
        ],
        blocked: { src: 'Identity', text: 'Access blocked daniel.wong · device not compliant · 203.0.113.201', why: 'The copied session was refused.' },
        needs: ['revoke-sessions'],
      },
      {
        id: 'objective', label: 'Source code and secrets taken', attack: 'T1552.001', attackUnsure: true, gap: [10, 40],
        plain: 'The attacker searches the cloned code for passwords and keys, and finds a database password.',
        signals: [
          { src: 'Database', text: 'Login payroll_svc · success · 203.0.113.201 · first time from outside the data centre', why: 'A service account used from outside: its password was in the code.' },
        ],
        impact: { records: 1500, downtimeHours: 4, moneyLow: 20000, moneyHigh: 200000 },
        needs: ['notify-pdpa', 'preserve-evidence'],
      },
    ],
    pivot: {
      after: 'steal',
      stage: {
        id: 'pivot-lateral', label: 'Pivot: remote login to build server', attack: 'T1021.004', attackUnsure: true, gap: [5, 15],
        plain: 'Mid-incident the stealer\'s operator uses saved SSH keys from the laptop to reach a build server.',
        signals: [
          { src: 'Server', text: 'SSH login daniel.wong@build-02 from {host} · key fingerprint SHA256:9fQ… · 03:12 session', why: 'A build-server login from the infected laptop.' },
        ],
        impact: { downtimeHours: 3 },
        needs: ['isolate-endpoint'],
      },
    },
  },
  {
    id: 'exploited-service',
    name: 'Unpatched internet-facing VPN appliance',
    plain: 'A known, already-fixed flaw in the VPN appliance is exploited from the internet. No one clicks anything.',
    libraryIds: ['exploited-internet-service', 'data-exposure'],
    defaultStart: T(1, 47),
    defaultRole: 'helpdesk',
    entryStageId: 'exploit',
    source: 'The vpn.merbau.example appliance, running firmware 9.1 without the security fix released three weeks earlier.',
    helpful: ['preserve-evidence', 'reset-password'],
    stages: [
      {
        id: 'scan', label: 'Appliance found by scanning', attack: 'T1595.002', attackUnsure: true, gap: [0, 0],
        plain: 'Automated scanners find the VPN login page and its version.',
        signals: [
          { src: 'VPN appliance', text: 'GET /remote/info · 192.0.2.44 · 41 requests in 3 s · version banner returned', why: 'Fast automated probing of the version page.' },
        ],
      },
      {
        id: 'exploit', label: 'Known flaw exploited', attack: 'T1190', gap: [20, 90],
        plain: 'The attacker sends a crafted request that runs commands on the appliance without a password.',
        signals: [
          { src: 'VPN appliance', text: 'POST /remote/logincheck · 192.0.2.44 · 500 response · payload size 14,882 bytes', alert: 'HIGH', why: 'A huge login request that errored: a typical exploit attempt.' },
        ],
        blocked: { src: 'VPN appliance', text: 'POST /remote/logincheck · 192.0.2.44 · rejected (malformed request) · firmware 9.1.4 (patched)', why: 'The patched appliance rejected the request.' },
        needs: ['preserve-evidence', 'isolate-endpoint'],
      },
      {
        id: 'persist', label: 'Backdoor left on appliance', attack: 'T1505.003', attackUnsure: true, gap: [2, 10],
        plain: 'The attacker leaves a hidden web page on the appliance to get back in later.',
        signals: [
          { src: 'File integrity', text: 'vpn.merbau.example · new file /web/static/err_403.cgi · not in firmware manifest', why: 'A file that is not part of the vendor\'s firmware.' },
        ],
      },
      {
        id: 'creds', label: 'VPN user passwords harvested', attack: 'T1078', gap: [10, 40],
        plain: 'The appliance holds VPN user sessions and passwords. The attacker collects them.',
        signals: [
          { src: 'VPN appliance', text: 'Admin config export · user "admin" · from 127.0.0.1 · 03:02 (no change window)', why: 'A config export run from the appliance itself, at night, with no approved change.' },
        ],
        impact: { accounts: 35 },
        needs: ['reset-password', 'revoke-sessions'],
      },
      {
        id: 'lateral', label: 'Remote login to file server', attack: 'T1021.001', gap: [10, 30],
        plain: 'With a harvested account, the attacker connects from the VPN zone to the Finance file server.',
        signals: [
          { src: 'Server', text: 'RDP logon FIN-FS-01 · svc_backup · from 10.20.0.14 (VPN pool) · 03:31', why: 'A backup service account logging in interactively from the VPN pool at night.' },
        ],
        blocked: { src: 'Firewall', text: 'Deny 10.20.0.14 → FIN-FS-01:3389 · zone VPN → SERVERS not permitted', why: 'Segmentation stopped the connection.' },
        needs: ['isolate-endpoint', 'preserve-evidence'],
      },
      {
        id: 'objective', label: 'Staff and student data copied out', attack: 'T1567.002', gap: [20, 60],
        plain: 'Files with staff and student records are compressed and uploaded to a cloud storage site.',
        signals: [
          { src: 'Firewall', text: 'Outbound FIN-FS-01 → 198.51.100.200:443 · 4.6 GB · 47 min · category: file sharing', why: 'A file server uploading gigabytes to a file-sharing site at night.' },
        ],
        impact: { records: 18000, downtimeHours: 6, moneyLow: 80000, moneyHigh: 600000 },
        needs: ['notify-pdpa', 'isolate-segment'],
      },
    ],
    pivot: {
      after: 'lateral',
      stage: {
        id: 'pivot-ransom', label: 'Pivot: ransomware staging', attack: 'T1490', gap: [10, 25],
        plain: 'Mid-incident the attacker starts deleting backup copies on the file server, preparing for encryption.',
        signals: [
          { src: 'Server', text: 'FIN-FS-01 · shadow copies deleted (12) · backup agent service stopped · svc_backup', why: 'Backups removed: a classic step before ransomware.' },
        ],
        impact: { downtimeHours: 12, moneyLow: 50000, moneyHigh: 300000 },
        needs: ['isolate-segment', 'restore-backup'],
      },
    },
  },
  {
    id: 'ransomware-precursor',
    name: 'Ransomware precursor',
    plain: 'A stolen remote-access account is used to bring in tools, delete backups and start encrypting the Finance file server.',
    libraryIds: ['ransomware', 'password-reuse'],
    defaultStart: T(23, 20),
    defaultRole: 'payroll-lead',
    entryStageId: 'signin',
    source: 'Amina\'s remote-access password, bought from an infostealer log market, used against the VPN.',
    helpful: ['preserve-evidence', 'reset-password'],
    stages: [
      {
        id: 'signin', label: 'Remote access with stolen password', attack: 'T1133', gap: [0, 0],
        plain: 'Late at night, the attacker signs in to the VPN with a password stolen months ago.',
        needsAnyControl: { ids: ['mfa-push', 'mfa-number-match', 'mfa-fido2', 'conditional-access'], elseReason: 'No MFA on the VPN: the stolen password alone was enough.' },
        signals: [
          { src: 'VPN', text: 'VPN login {user} · success · 203.0.113.61 · 23:20 · first login from this country', why: 'A night-time login from a country the person never logs in from.' },
        ],
        blocked: { src: 'VPN', text: 'VPN login {user} · password correct · MFA failed · 203.0.113.61', why: 'The password is known to someone else.' },
        impact: { accounts: 1 },
        needs: ['reset-password', 'revoke-sessions', 'disable-account'],
      },
      {
        id: 'tools', label: 'Tools brought in', attack: 'T1105', gap: [10, 30],
        plain: 'The attacker copies in remote-control and network-scanning tools.',
        signals: [
          { src: 'Endpoint', text: '{host} · new files rclone.exe, netscan.exe in C:\\ProgramData\\ · via VPN session {user}', why: 'Tools for moving data and mapping the network appearing on a Finance PC.' },
        ],
        blocked: { src: 'Endpoint', text: '{host} · rclone.exe, netscan.exe quarantined', alert: 'BLOCKED', why: 'The tools were removed before use.' },
        needs: ['isolate-endpoint', 'preserve-evidence'],
      },
      {
        id: 'backups', label: 'Backups deleted', attack: 'T1490', gap: [15, 40], optional: true,
        plain: 'The attacker deletes backup copies so the organisation cannot simply restore.',
        signals: [
          { src: 'Backup', text: 'VAULT-2 · 9 restore points deleted by svc_backup · 00:21 · no change ticket', alert: 'HIGH', why: 'Backups deleted at midnight with no approved change.' },
        ],
        blocked: { src: 'Backup', text: 'VAULT-2 · delete restore point denied for svc_backup · insufficient rights', why: 'The account could not delete backups.' },
      },
      {
        id: 'lateral', label: 'Spread to file server', attack: 'T1021.001', gap: [10, 25],
        plain: 'The attacker logs in to the Finance file server from the compromised PC.',
        signals: [
          { src: 'Server', text: 'RDP logon FIN-FS-01 · {user} · from {host} · 00:40', why: 'A payroll user logging in to a server they never manage, after midnight.' },
        ],
        blocked: { src: 'Firewall', text: 'Deny {host} → FIN-FS-01:3389 · zone OFFICE → SERVERS not permitted', why: 'Segmentation blocked the login.' },
      },
      {
        id: 'encrypt', label: 'Files encrypted', attack: 'T1486', gap: [15, 45],
        plain: 'Files on the file server are encrypted and a ransom note appears.',
        signals: [
          { src: 'File server', text: 'FIN-FS-01 · 38,000 files renamed *.mrbx in 9 min · README_RESTORE.txt created', alert: 'CRITICAL', why: 'Mass file renaming with a ransom note.' },
        ],
        impact: { records: 9000, downtimeHours: 48, moneyLow: 150000, moneyHigh: 900000 },
        needs: ['isolate-segment', 'restore-backup', 'preserve-evidence', 'notify-pdpa'],
      },
    ],
    pivot: {
      after: 'tools',
      stage: {
        id: 'pivot-exfil', label: 'Pivot: data stolen before encryption', attack: 'T1567.002', gap: [10, 20],
        plain: 'Mid-incident the attacker also uploads Finance files, to threaten a leak as well as encryption.',
        signals: [
          { src: 'Firewall', text: 'Outbound {host} → 198.51.100.200:443 · 2.2 GB · rclone user agent', why: 'A large upload by a data-copying tool.' },
        ],
        impact: { records: 6000, moneyLow: 40000, moneyHigh: 250000 },
        needs: ['notify-pdpa'],
      },
    },
  },
];

const THREAT_BY_ID = Object.fromEntries(LAB_THREATS.map((t) => [t.id, t])) as Record<LabThreatId, LabThreat>;
export const getLabThreat = (id: LabThreatId): LabThreat => THREAT_BY_ID[id];
export const getLabControl = (id: LabControlId): LabControl => CONTROL_BY_ID[id];

// ============================================================================ noise

interface NoiseT { src: string; text: string; why: string; alarming?: boolean }

const NOISE: NoiseT[] = [
  { src: 'Mail gateway', text: 'Delivered from news@merbau-alumni.example to 2,140 recipients · "December alumni newsletter"', why: 'Routine bulk mail from a known sender.' },
  { src: 'Mail gateway', text: 'Delivered from offers@kopi-kita.example to {n} recipients · "Year-end promo"', why: 'Marketing mail. Annoying, not dangerous.' },
  { src: 'Identity', text: 'Password reset huimin.tan · self-service · verified via registered phone · FIN-WS-1209', why: 'A normal self-service reset from her own PC and phone.' },
  { src: 'Identity', text: 'Sign-in prof.lim · success · 203.0.113.{n} · Singapore · compliant device', why: 'Prof. Lim is at a conference in Singapore (travel form TRV-0912) on her managed laptop.', alarming: true },
  { src: 'Identity', text: 'New device registered daniel.wong · laptop DEV-LT-2207 · enrolled by IT (INC-30417)', why: 'IT issued Daniel a new laptop this week; enrolment matches the ticket.', alarming: true },
  { src: 'Backup', text: 'BKP-FRI-1644 · FIN-FS-01 → VAULT-2 · 41 GB transferred · approved change CHG-2210', why: 'The scheduled weekly backup; high volume is expected.', alarming: true },
  { src: 'Firewall', text: 'Outbound FIN-FS-01 → VAULT-2 (192.0.2.10) · 38 GB · 25 min', why: 'Backup traffic to the university\'s own backup vault.', alarming: true },
  { src: 'Endpoint', text: '{host2} · Software Centre installed "Zoom Workplace 6.4" · signed', why: 'An approved install from the Software Centre.' },
  { src: 'Endpoint', text: 'Definition update applied on 214 devices · engine 1.1.24110', why: 'Routine antivirus update.' },
  { src: 'Identity', text: 'Sign-in failed tan.kl · wrong password ×2 · FIN-WS-1302 · then success', why: 'A typo, then a normal sign-in from their own PC.' },
  { src: 'VPN', text: 'VPN login daniel.wong · success · 198.51.100.{n} · home ISP · compliant device', why: 'Daniel working from home on his managed laptop.' },
  { src: 'Web proxy', text: '{user2} · GET https://payroll.merbau.example/schedule · 200', why: 'The real payroll portal.' },
  { src: 'Helpdesk', text: 'INC-30977 · "Printer on Level 3 jammed" · resolved', why: 'A printer ticket.' },
  { src: 'Helpdesk', text: 'INC-30979 · password reset for siti.aziz · caller verified by callback to ext. 4433', why: 'A reset done the right way, with a callback.' },
  { src: 'Mailbox audit', text: 'New-InboxRule on huimin.tan · "Newsletters" · move from news@merbau-alumni.example', why: 'An ordinary tidy-up rule with a clear name.', alarming: true },
  { src: 'Vulnerability scanner', text: 'Weekly scan complete · 3 medium findings on staging web server · ticket VULN-1188', why: 'Scheduled scan; findings are tracked.' },
  { src: 'Code hosting', text: 'daniel.wong pushed 3 commits to merbau/staff-search · CI passed', why: 'Normal development work.' },
  { src: 'Endpoint', text: '{host2} · PowerShell script "map-drives.ps1" run at sign-in · signed by Merbau IT', why: 'The standard sign-in script, signed by IT.', alarming: true },
  { src: 'Identity', text: 'MFA push denied amina.rahman · 1 prompt · 09:14 sign-in retried and approved', why: 'One mis-tap, then a normal approval of her own sign-in.', alarming: true },
  { src: 'Phone system', text: 'Inbound to helpdesk ext. 4400 · caller ID ext. 4421 (HR) · 3 min', why: 'An internal call from HR.' },
  { src: 'Server', text: 'Scheduled task "LogRotate" ran on FIN-FS-01 · svc_maint', why: 'Routine maintenance.' },
  { src: 'Firewall', text: 'Deny 192.0.2.{n} → vpn.merbau.example:22 · 120 attempts', why: 'Background internet scanning that the firewall already blocks.', alarming: true },
  { src: 'Cloud audit', text: 'FileDownloaded registrar.office · 12 files · Exams/Timetable · campus network', why: 'Exam office staff downloading timetables.' },
  { src: 'Mail gateway', text: 'Quarantined 37 spam messages · bulk "crypto giveaway" campaign', why: 'Spam already handled automatically.' },
  { src: 'Identity', text: 'Sign-in dvc.office · success · campus Wi-Fi · compliant device', why: 'The Deputy VC\'s office signing in on campus.' },
  { src: 'Endpoint', text: 'Windows updates installed on 61 devices · reboot pending', why: 'Patch Tuesday catch-up.' },
];

const DECOYS: NoiseT[] = [
  { src: 'Identity', text: 'Unusual sign-in: bursar.ng · 203.0.113.212 · Jakarta · new device', why: 'The Bursar is travelling for a partner visit (TRV-0931) and IT gave her a loan laptop. Legitimate, though it looks bad.', alarming: true },
  { src: 'Endpoint', text: 'Mass file changes on FIN-WS-1302 · 6,200 files modified in 4 min', why: 'OneDrive is re-syncing after a reinstall (INC-30988). Not encryption: the files open fine.', alarming: true },
  { src: 'Firewall', text: 'Outbound FIN-WS-1209 → 198.51.100.90:443 · 1.8 GB', why: 'Hui Min uploading the approved HR video to the university\'s video host. Legitimate.', alarming: true },
];

// ============================================================================ defaults & presets

export function defaultConfig(): LabConfig {
  return {
    seed: 1031,
    threatId: 'payroll-attachment',
    controls: ['lookalike-domain', 'report-button', 'mfa-push', 'edr-audit'],
    people: { role: 'payroll-lead', awareness: 'trained', workload: 'deadline', culture: 'neutral' },
    difficulty: 2,
    liveEvent: 'auto',
  };
}

export interface LabPreset {
  id: string;
  name: string;
  watchFor: string;
  config: LabConfig;
}

export const LAB_PRESETS: LabPreset[] = [
  {
    id: 'payroll-friday-no-blocking',
    name: 'Payroll Friday, no attachment blocking',
    watchFor: 'The zipped script reaches the inbox. EDR in audit mode sees it run but does not stop it, so watch the gap between alert and action.',
    config: {
      seed: 49, threatId: 'payroll-attachment', difficulty: 2, liveEvent: 'auto',
      controls: ['lookalike-domain', 'report-button', 'mfa-push', 'edr-audit'],
      people: { role: 'payroll-lead', awareness: 'trained', workload: 'deadline', culture: 'neutral' },
    },
  },
  {
    id: 'push-bombing-2am',
    name: 'Push bombing at 2 AM',
    watchFor: 'Count the denied prompts before the single approval. Then check whether a new phone was added to the account.',
    config: {
      seed: 2024, threatId: 'mfa-fatigue', difficulty: 3, afterHours: true, startMinute: T(2, 0), liveEvent: 'auto',
      controls: ['mfa-push', 'report-button'],
      people: { role: 'exec-assistant', awareness: 'trained', workload: 'normal', culture: 'neutral' },
    },
  },
  {
    id: 'helpdesk-voice-reset',
    name: 'Helpdesk voice call resets MFA',
    watchFor: 'Security keys are on, yet the attack still works: the weak point is the reset process, not the sign-in.',
    config: {
      seed: 4410, threatId: 'vishing-helpdesk', difficulty: 3, liveEvent: 'vip-pressure',
      controls: ['mfa-fido2', 'edr-block', 'report-button'],
      people: { role: 'helpdesk', awareness: 'trained', workload: 'deadline', culture: 'neutral' },
    },
  },
  {
    id: 'fake-download-dev',
    name: 'Fake software download on a dev laptop',
    watchFor: 'The installer works as promised, so nothing looks wrong to Daniel. The signal is an unsigned program starting from a user folder.',
    config: {
      seed: 1174, threatId: 'infostealer-download', difficulty: 3, liveEvent: 'auto',
      controls: ['edr-audit', 'mfa-number-match'],
      people: { role: 'developer', awareness: 'trained', workload: 'deadline', culture: 'just' },
    },
  },
  {
    id: 'unpatched-vpn',
    name: 'Unpatched VPN appliance',
    watchFor: 'Nobody clicks anything. The first sign is a strange request to the VPN at night, buried among routine internet scanning.',
    config: {
      seed: 1947, threatId: 'exploited-service', difficulty: 4, afterHours: true, liveEvent: 'attacker-pivot',
      controls: ['edr-block', 'offline-backups', 'mfa-number-match'],
      people: { role: 'helpdesk', awareness: 'trained', workload: 'normal', culture: 'neutral' },
    },
  },
];

// ============================================================================ simulation

const ZERO: LabImpact = { accounts: 0, records: 0, downtimeHours: 0, moneyLow: 0, moneyHigh: 0 };

/** One number for ranking: illustrative weighting of the impact fields. */
export function harmScore(i: LabImpact): number {
  return Math.round(i.accounts * 10 + i.records / 100 + i.downtimeHours * 5 + (i.moneyLow + i.moneyHigh) / 2 / 2000);
}

/** Resolve mutually exclusive groups (last one wins) and de-duplicate. */
export function normaliseControls(ids: LabControlId[]): LabControlId[] {
  const out: LabControlId[] = [];
  for (const id of ids) {
    const c = CONTROL_BY_ID[id];
    if (!c) continue;
    for (let i = out.length - 1; i >= 0; i--) {
      const o = CONTROL_BY_ID[out[i]];
      if (out[i] === id || (c.group && o.group === c.group)) out.splice(i, 1);
    }
    out.push(id);
  }
  return out;
}

const LIVE_LABEL: Record<LiveEventId, string> = {
  'attacker-pivot': 'The attacker changes tactic',
  'second-wave': 'A second wave of the same lure',
  'vip-pressure': 'A VIP pressure call',
  'legit-lookalike': 'A legitimate event that looks malicious',
};

function fill(text: string, p: (typeof PEOPLE)[TargetRole], seed: number, key: string): string {
  return text
    .replace(/\{user\}/g, p.user)
    .replace(/\{host\}/g, p.host)
    .replace(/\{name\}/g, p.name)
    .replace(/\{first\}/g, p.first)
    .replace(/\{user2\}/g, ['tan.kl', 'siti.aziz', 'huimin.tan', 'farah.k'][Math.floor(roll(seed, key, 'u2') * 4)])
    .replace(/\{host2\}/g, ['FIN-WS-1302', 'FIN-WS-1209', 'HR-WS-0611', 'LIB-WS-0042'][Math.floor(roll(seed, key, 'h2') * 4)])
    .replace(/\{n\}/g, String(10 + Math.floor(roll(seed, key, 'n') * 240)));
}

function ingestionDelay(seed: number, difficulty: Difficulty, src: string, key: string): number {
  // Higher difficulty: cloud/identity/audit logs arrive late, as they often do in practice.
  if (difficulty <= 2) return 0;
  const slow = /Identity|audit|Cloud|Message trace|Code hosting/i.test(src);
  const range: [number, number] = difficulty === 3 ? [0, slow ? 6 : 2] : difficulty === 4 ? [slow ? 4 : 1, slow ? 14 : 5] : [slow ? 8 : 2, slow ? 25 : 8];
  return between(seed, range, key, 'ingest');
}

function addImpact(a: LabImpact, b: Partial<LabImpact>, factor = 1): LabImpact {
  return {
    accounts: a.accounts + Math.round((b.accounts ?? 0) * factor),
    records: a.records + Math.round((b.records ?? 0) * factor),
    downtimeHours: a.downtimeHours + Math.round((b.downtimeHours ?? 0) * factor * 10) / 10,
    moneyLow: a.moneyLow + Math.round((b.moneyLow ?? 0) * factor),
    moneyHigh: a.moneyHigh + Math.round((b.moneyHigh ?? 0) * factor),
  };
}

function resolveLiveEvent(config: LabConfig, threat: LabThreat): LiveEventId | undefined {
  const le = config.liveEvent ?? 'auto';
  if (le === 'none') return undefined;
  if (le !== 'auto') return le;
  if (config.difficulty < 4) return undefined;
  const hasHuman = threat.stages.some((s) => s.human);
  const options: LiveEventId[] = hasHuman ? ['attacker-pivot', 'second-wave', 'vip-pressure', 'legit-lookalike'] : ['attacker-pivot', 'legit-lookalike', 'vip-pressure'];
  return options[Math.floor(roll(config.seed, threat.id, 'live-pick') * options.length)];
}

function simulate(rawConfig: LabConfig): Omit<LabRun, 'whatIf'> {
  const config: LabConfig = { ...rawConfig, controls: normaliseControls(rawConfig.controls) };
  const { seed, difficulty } = config;
  const threat = THREAT_BY_ID[config.threatId];
  if (!threat) throw new Error(`Unknown Risk Lab threat: ${config.threatId}`);
  const enabled = new Set(config.controls);
  const person = PEOPLE[config.people.role];
  const start = config.startMinute ?? threat.defaultStart;
  const live = resolveLiveEvent(config, threat);

  // ---- assemble the stage list (live events can add stages)
  const stages: Array<LabStage & { live?: boolean }> = [...threat.stages];
  if (live === 'attacker-pivot') {
    const idx = stages.findIndex((s) => s.id === threat.pivot.after);
    stages.splice(idx + 1, 0, { ...threat.pivot.stage, live: true });
  }
  if (live === 'second-wave') {
    const idx = stages.findIndex((s) => s.human);
    stages.splice(idx + 1, 0, {
      id: 'second-wave', label: 'Second wave to more staff', attack: threat.stages[0].attack, gap: [20, 35], optional: true, live: true,
      plain: 'Mid-incident the attacker re-sends a reworded lure to 31 more staff. Each new recipient is another chance for someone to fall for it.',
      human: { base: 0.25, action: 'fell for the reworded lure', resisted: 'recognised the reworded lure' },
      signals: [{ src: 'Mail gateway', text: 'Delivered to 31 recipients · reworded subject "RE: action needed today" · same sending infrastructure as earlier lure', why: 'Same attacker, new wording, more targets.' }],
      impact: { accounts: 3, records: 120 },
      needs: ['purge-message', 'block-sender'],
    });
  }

  const pressure = live === 'vip-pressure';
  const timeline: LabEvent[] = [];
  const chain: StageResult[] = [];
  const truthSignalIds: string[] = [];
  let impact: LabImpact = { ...ZERO };
  const needed = new Set<LabResponseId>();
  let containAt: number | undefined;
  let containBy = '';
  let halted: string | undefined;
  let cursor = start;
  let report: LabRun['report'];
  let reportDone = false;
  let liveRecord: LiveEventRecord | undefined;
  const lagBase = (config.afterHours ? 60 : 0) + (pressure ? 10 : 0);

  const emit = (sig: SigT, at: number, key: string, isSignal: boolean, stageId?: string, liveFlag?: boolean) => {
    const id = `${threat.id}.${key}`;
    const occurred = at + (sig.offset ?? 0);
    const visibleAt = occurred + ingestionDelay(seed, difficulty, sig.src, key);
    const line = (difficulty <= 2 && sig.alert ? `${sig.alert}: ` : '') + fill(sig.text, person, seed, key);
    timeline.push({ id, at: occurred, visibleAt, clock: clockOf(occurred), source: sig.src, line, isSignal, stageId, why: sig.why, live: liveFlag });
    if (isSignal) truthSignalIds.push(id);
    return visibleAt;
  };

  const scheduleContain = (visibleAt: number, by: string, key: string) => {
    const lag = 15 + Math.floor(roll(seed, threat.id, key, 'lag') * 20) + lagBase;
    const t = visibleAt + lag;
    if (containAt === undefined || t < containAt) {
      containAt = t;
      containBy = by;
    }
  };

  if (pressure) {
    const at = start + 3 + Math.floor(roll(seed, threat.id, 'vip-at') * 6);
    const sig: SigT = {
      src: 'Phone system',
      text: 'Inbound call from Deputy VC\'s office · "needs this sorted in the next 10 minutes" · to {user}',
      why: 'A real but pressuring call. It is not the attack, but it rushes people and pulls the on-call team away.',
    };
    emit(sig, at, 'live.vip', false, undefined, true);
    liveRecord = { id: 'vip-pressure', label: LIVE_LABEL['vip-pressure'], at, clock: clockOf(at), effect: 'Everyone is rushed: risky clicks are more likely, reports come later, and the on-call team responds 10 minutes slower.' };
  }

  stages.forEach((stage, i) => {
    const key = stage.id;
    const at = cursor + between(seed, stage.gap, threat.id, key, 'gap');
    if (!stage.optional) cursor = at;
    const base: StageResult = {
      stageId: stage.id, label: stage.label, plain: stage.plain, attack: stage.attack, attackUnsure: stage.attackUnsure,
      outcome: 'not-reached', at, clock: clockOf(at), reason: '', notes: [], optional: stage.optional, live: stage.live,
    };
    if (stage.live && live !== 'vip-pressure' && !liveRecord) {
      liveRecord = { id: live as LiveEventId, label: LIVE_LABEL[live as LiveEventId], at, clock: clockOf(at), effect: stage.plain };
    }
    if (halted) {
      chain.push({ ...base, reason: halted });
      return;
    }
    if (containAt !== undefined && at >= containAt) {
      const reason = `Not reached: the on-call team contained the incident at ${clockOf(containAt)} after ${containBy}.`;
      chain.push({ ...base, by: 'containment', byName: containBy, reason });
      if (!stage.optional) halted = reason;
      return;
    }

    // 1) preventive controls, strongest first
    const effects = config.controls
      .flatMap((cid) => CONTROL_BY_ID[cid].effects.map((e) => ({ e, c: CONTROL_BY_ID[cid] })))
      .filter(({ e }) => e.stage === stage.id && (!e.threats || e.threats.includes(threat.id)));
    const notes: string[] = [];
    for (const { e, c } of effects.filter((x) => x.e.kind === 'prevents').sort((a, b) => b.e.strength - a.e.strength)) {
      if (roll(seed, threat.id, key, c.id, 'prevent') < e.strength) {
        const r: StageResult = { ...base, outcome: 'prevented', by: c.id, byName: c.name, reason: e.reason, notes };
        chain.push(r);
        if (stage.blocked) emit(stage.blocked, at, `${key}.blocked`, true, stage.id, stage.live);
        if (!stage.optional) halted = `Not reached: the chain stopped at "${stage.label}" (${c.name}).`;
        return;
      }
      notes.push(`${c.name} was on but did not stop this attempt (illustrative catch rate about ${pct(e.strength)}).`);
    }

    // 2) the person
    let reason = '';
    if (stage.human) {
      const noControl = stage.needsAnyControl && !stage.needsAnyControl.ids.some((id) => enabled.has(id));
      if (noControl && stage.needsAnyControl) {
        reason = stage.needsAnyControl.elseReason;
      } else {
        const f = config.people;
        let p = stage.human.base * person.mult * AWARENESS_CLICK[f.awareness] * WORKLOAD_CLICK[f.workload];
        if (config.afterHours) p *= 1.2; // tired, alone, no one to ask
        if (pressure) p *= 1.3;
        p = clamp(p, 0.03, 0.95);
        const fell = roll(seed, threat.id, key, 'human') < p;

        // reporting (first human step only)
        if (!reportDone) {
          reportDone = true;
          let rp = AWARENESS_REPORT[f.awareness] * CULTURE_REPORT[f.culture] * (enabled.has('report-button') ? 1.5 : 0.7);
          // Under a blame culture, people who clicked are even less likely to own up (NCSC guidance).
          if (fell && f.culture === 'blame') rp *= 0.5;
          rp = clamp(rp, 0.02, 0.95);
          const reported = roll(seed, threat.id, key, 'report') < rp;
          if (reported) {
            const d = CULTURE_DELAY[f.culture];
            const delay = between(seed, d, threat.id, key, 'report-delay') + (f.workload === 'deadline' ? 10 : 0) + (pressure ? 15 : 0);
            const rAt = at + delay;
            const rKey = `${key}.report`;
            emit({
              src: 'Report queue',
              text: fell ? `Report from ${person.name}: "I think I ${stage.human.action.split(' and ')[0]}. Sorry, flagging it now."` : `Report from ${person.name}: "This looks suspicious, flagging it."`,
              alert: 'USER REPORT',
              why: 'A person telling IT what they saw, and when, is one of the strongest early signals.',
            }, rAt, rKey, true, stage.id);
            report = { reported: true, at: rAt, clock: clockOf(rAt), reason: `${person.name} reported at ${clockOf(rAt)} (chance about ${pct(rp)}: ${f.awareness} awareness, ${f.culture} culture${enabled.has('report-button') ? ', one-click Report button' : ', no Report button'}).` };
            if (fell) scheduleContain(rAt, `${person.first}'s report at ${clockOf(rAt)}`, rKey);
          } else {
            report = { reported: false, reason: `${person.name} did not report (chance about ${pct(rp)}: ${f.awareness} awareness, ${f.culture} culture).` };
          }
        }

        if (!fell) {
          const why = `${person.name} ${stage.human.resisted} (illustrative chance of falling for it: ${pct(p)}).`;
          chain.push({ ...base, outcome: 'prevented', by: 'person', byName: person.name, reason: why, notes });
          if (!stage.optional) halted = `Not reached: the chain stopped when ${person.first} did not take the bait.`;
          return;
        }
        reason = `${stage.id === 'second-wave' ? 'At least one more person' : person.name} ${stage.human.action} (illustrative chance: ${pct(p)}${config.people.workload === 'deadline' ? ', raised by deadline pressure' : ''}).`;
      }
    } else if (stage.needsAnyControl && !stage.needsAnyControl.ids.some((id) => enabled.has(id))) {
      reason = stage.needsAnyControl.elseReason;
    }

    // 3) it happened: emit signals, then detection and reduction
    stage.signals.forEach((s, j) => {
      const vis = emit(s, at, `${key}.${j}`, true, stage.id, stage.live);
      void vis;
    });
    let outcome: StageOutcome = 'succeeded';
    let by: string | undefined;
    let byName: string | undefined;
    for (const { e, c } of effects.filter((x) => x.e.kind === 'detects').sort((a, b) => b.e.strength - a.e.strength)) {
      if (roll(seed, threat.id, key, c.id, 'detect') < e.strength) {
        outcome = 'detected';
        by = c.id;
        byName = c.name;
        reason = (reason ? reason + ' ' : '') + e.reason;
        const subject = ['deliver', 'call', 'scan', 'exploit', 'download'].includes(stage.id) ? '' : ' · {user} · {host}';
        const vis = emit({ src: c.alertSource, text: `${c.name}: ${stage.label.toLowerCase()}${subject}`, alert: 'ALERT', why: e.reason }, at, `${key}.detect`, true, stage.id, stage.live);
        scheduleContain(vis, `the ${c.name} alert at ${clockOf(vis)}`, `${key}.detect`);
        break;
      }
      notes.push(`${c.name} was on but did not flag this (illustrative detection rate about ${pct(e.strength)}).`);
    }
    let factor = 1;
    for (const { e, c } of effects.filter((x) => x.e.kind === 'reduces')) {
      factor *= 1 - e.strength;
      notes.push(e.reason + ` (impact of this step cut by about ${pct(e.strength)})`);
      void c;
    }
    if (!reason) {
      const couldHelp = LAB_CONTROLS.filter((c) => !enabled.has(c.id) && c.effects.some((e) => e.stage === stage.id && e.kind !== 'reduces' && (!e.threats || e.threats.includes(threat.id)))).map((c) => c.name);
      reason = notes.length
        ? notes.join(' ')
        : `No enabled defence covers this step.${couldHelp.length ? ` Could help here: ${couldHelp.join('; ')}.` : ''}`;
    }
    if (stage.impact) impact = addImpact(impact, stage.impact, factor);
    for (const n of stage.needs ?? []) needed.add(n);
    chain.push({ ...base, outcome, by, byName, reason, notes });
    void i;
  });

  if (live === 'legit-lookalike') {
    const pick = Math.floor(roll(seed, threat.id, 'decoy-pick') * DECOYS.length);
    const at = start + 8 + Math.floor(roll(seed, threat.id, 'decoy-at') * 20);
    const d = DECOYS[pick];
    const line = (difficulty <= 2 ? 'ALERT: ' : '') + d.text;
    const id = `${threat.id}.live.decoy`;
    timeline.push({ id, at, visibleAt: at + ingestionDelay(seed, difficulty, d.src, 'decoy'), clock: clockOf(at), source: d.src, line, isSignal: false, decoy: true, live: true, why: d.why });
    liveRecord = { id: 'legit-lookalike', label: LIVE_LABEL['legit-lookalike'], at, clock: clockOf(at), effect: 'A legitimate event that looks like part of the attack appears in the logs. Acting on it would disrupt someone doing their job.' };
  }

  // ---- noise
  const end = Math.max(cursor, ...chain.map((c) => c.at)) + 20;
  const noiseCount = 4 + difficulty * 4;
  const order = NOISE.map((n, idx) => ({ n, idx, k: roll(seed, 'noise-order', idx) })).sort((a, b) => a.k - b.k);
  for (let j = 0; j < noiseCount; j++) {
    const { n, idx } = order[j % order.length];
    // Calm noise first; alarming-looking noise only appears at difficulty ≥ 3.
    if (difficulty < 3 && n.alarming && j < order.length) continue;
    const at = start - 15 + Math.floor(roll(seed, 'noise-at', j) * (end - start + 30));
    const key = `noise.${j}`;
    const tag = difficulty >= 3 && n.alarming ? '[Medium] ' : '';
    timeline.push({
      id: `${threat.id}.${key}`, at, visibleAt: at + ingestionDelay(seed, difficulty, n.src, key), clock: clockOf(at),
      source: n.src, line: tag + fill(n.text, person, seed, `${key}.${idx}`), isSignal: false, decoy: Boolean(n.alarming && difficulty >= 3), why: n.why,
    });
  }
  timeline.sort((a, b) => a.visibleAt - b.visibleAt || a.at - b.at || a.id.localeCompare(b.id));
  for (const e of timeline) e.clock = clockOf(e.at);

  if (impact.records > 0) needed.add('notify-pdpa');
  const reached = chain.filter((c) => c.outcome === 'succeeded' || c.outcome === 'detected');
  const lastReached = reached.length ? reached[reached.length - 1] : undefined;
  const entry = threat.stages.find((s) => s.id === threat.entryStageId) ?? threat.stages[0];

  const story: string[] = [`Source: ${threat.source}`];
  for (const c of chain) {
    if (c.outcome === 'not-reached') continue;
    story.push(`${c.clock} ${c.label}: ${c.outcome}${c.byName ? ` (${c.byName})` : ''}. ${c.reason}`);
  }
  if (containAt !== undefined) story.push(`${clockOf(containAt)} Contained after ${containBy}.`);

  const harm = harmScore(impact);
  const summary: string[] = [];
  const stopped = chain.find((c) => c.outcome === 'prevented' && !c.optional);
  if (stopped) summary.push(`Stopped at "${stopped.label}" by ${stopped.byName}.`);
  else if (containAt !== undefined) summary.push(`Detected and contained at ${clockOf(containAt)} after ${containBy}.`);
  else summary.push(`The attack reached its goal: ${lastReached?.label ?? 'nothing'}.`);
  if (liveRecord) summary.push(`Live event at ${liveRecord.clock}: ${liveRecord.label}.`);
  if (report) summary.push(report.reason);

  return {
    config,
    threat: { id: threat.id, name: threat.name, plain: threat.plain },
    person: { name: person.name, first: person.first, user: person.user, host: person.host, roleLabel: person.roleLabel },
    chain,
    timeline,
    truth: {
      threatId: threat.id, threatName: threat.name, entryStageId: entry.id, entryLabel: entry.label, source: threat.source,
      story, trueSignalIds: truthSignalIds, finalStageReached: lastReached?.stageId ?? 'none',
    },
    impact: { ...impact, harm, illustrative: true, note: 'Illustrative, fictional figures for comparison only (RM). Real costs vary widely.' },
    report,
    containedAt: containAt,
    liveEvent: liveRecord,
    neededResponses: RESPONSE_ORDER.filter((id) => needed.has(id)),
    summary,
  };
}

function diffImpact(a: LabImpact, b: LabImpact): LabImpact {
  return {
    accounts: a.accounts - b.accounts,
    records: a.records - b.records,
    downtimeHours: Math.round((a.downtimeHours - b.downtimeHours) * 10) / 10,
    moneyLow: a.moneyLow - b.moneyLow,
    moneyHigh: a.moneyHigh - b.moneyHigh,
  };
}

const succeededCount = (r: Omit<LabRun, 'whatIf'>) => r.chain.filter((c) => !c.optional && (c.outcome === 'succeeded' || c.outcome === 'detected')).length;

function describeWhatIf(change: 'add' | 'remove', c: LabControl, base: Omit<LabRun, 'whatIf'>, alt: Omit<LabRun, 'whatIf'>): string {
  const verb = change === 'add' ? `With ${c.name}` : `Without ${c.name}`;
  const altStop = alt.chain.find((s) => s.outcome === 'prevented' && !s.optional);
  const baseStop = base.chain.find((s) => s.outcome === 'prevented' && !s.optional);
  const d = alt.impact.harm - base.impact.harm;
  const bits: string[] = [];
  if (altStop && altStop.stageId !== baseStop?.stageId) bits.push(`the chain stops at "${altStop.label}"`);
  else if (!altStop && baseStop) bits.push(`"${baseStop.label}" is no longer stopped`);
  const detBase = base.chain.filter((s) => s.outcome === 'detected').length;
  const detAlt = alt.chain.filter((s) => s.outcome === 'detected').length;
  if (detAlt !== detBase) bits.push(detAlt > detBase ? 'it gets detected earlier' : 'a detection is lost');
  if (alt.impact.records !== base.impact.records) bits.push(`records exposed ${base.impact.records} → ${alt.impact.records}`);
  if (alt.impact.downtimeHours !== base.impact.downtimeHours) bits.push(`downtime ${base.impact.downtimeHours}h → ${alt.impact.downtimeHours}h`);
  if (alt.impact.moneyHigh !== base.impact.moneyHigh) bits.push(`money at risk up to RM ${base.impact.moneyHigh.toLocaleString('en-US')} → RM ${alt.impact.moneyHigh.toLocaleString('en-US')}`);
  if (!bits.length) return `${verb}: no change in this run (it does not cover the steps this attack took, or did not trigger).`;
  return `${verb}: ${bits.join('; ')} (harm ${d > 0 ? '+' : ''}${d}).`;
}

export function computeWhatIf(config: LabConfig, base?: Omit<LabRun, 'whatIf'>): WhatIf[] {
  const b = base ?? simulate(config);
  const current = b.config.controls;
  const out: WhatIf[] = [];
  for (const c of LAB_CONTROLS) {
    const on = current.includes(c.id);
    const controls = on ? current.filter((id) => id !== c.id) : normaliseControls([...current, c.id]);
    const alt = simulate({ ...b.config, controls });
    const stop = alt.chain.find((s) => s.outcome === 'prevented' && !s.optional);
    out.push({
      controlId: c.id,
      controlName: c.name,
      change: on ? 'remove' : 'add',
      harmDelta: alt.impact.harm - b.impact.harm,
      impactDelta: diffImpact(alt.impact, b.impact),
      stagesSucceededDelta: succeededCount(alt) - succeededCount(b),
      stoppedAt: stop?.stageId,
      summary: describeWhatIf(on ? 'remove' : 'add', c, b, alt),
    });
  }
  return out.sort((x, y) => Math.abs(y.harmDelta) - Math.abs(x.harmDelta) || Math.abs(y.stagesSucceededDelta) - Math.abs(x.stagesSucceededDelta) || x.controlId.localeCompare(y.controlId));
}

export function runLab(config: LabConfig): LabRun {
  const base = simulate(config);
  return { ...base, whatIf: computeWhatIf(config, base) };
}

// ============================================================================ scoring

export interface ResponseScore {
  spot: { score: number; precision: number; recall: number; truePicked: string[]; noisePicked: string[]; missed: string[]; decoysPicked: string[] };
  understand: { score: number; correct: boolean; note: string };
  respond: { score: number; covered: LabResponseId[]; missing: LabResponseId[]; penalties: Array<{ id: LabResponseId; points: number; reason: string }>; orderNotes: string[] };
  total: number;
  wentWell: string[];
  improvement: string;
  uncertainty: string[];
}

const UNNEEDED_PENALTY: Partial<Record<LabResponseId, { points: number; reason: (run: LabRun) => string }>> = {
  'isolate-segment': { points: 25, reason: (r) => r.neededResponses.includes('isolate-endpoint')
    ? `Isolating the whole segment took every PC in the zone offline (including running payroll and the backup job) when isolating ${r.person.host} alone would have contained it.`
    : 'Isolating a whole segment stopped everyone in that zone working, and nothing in this run needed it.' },
  'disable-account': { points: 10, reason: (r) => `Disabling ${r.person.name}'s account stopped their work. Revoking sessions and resetting the password was enough here.` },
  'restore-backup': { points: 20, reason: () => 'Restoring from backup rolled back a day of work and overwrote evidence, and nothing was encrypted or destroyed.' },
  'isolate-endpoint': { points: 5, reason: (r) => `Isolating ${r.person.host} cost ${r.person.first} their PC, though nothing ran on it in this run.` },
};

/**
 * Score the learner's investigation and response.
 * @param chosenSignalIds timeline event ids the learner marked as meaningful
 * @param chosenEntryStage stage id the learner names as the entry point / source
 * @param chosenResponses actions in the order the learner chose them
 */
export function scoreResponse(run: LabRun, chosenSignalIds: string[], chosenEntryStage: string, chosenResponses: LabResponseId[]): ResponseScore {
  // ---- spot
  const byId = new Map(run.timeline.map((e) => [e.id, e]));
  const picked = [...new Set(chosenSignalIds)].filter((id) => byId.has(id));
  const truePicked = picked.filter((id) => byId.get(id)?.isSignal);
  const noisePicked = picked.filter((id) => !byId.get(id)?.isSignal);
  const decoysPicked = noisePicked.filter((id) => byId.get(id)?.decoy);
  const allTrue = run.timeline.filter((e) => e.isSignal).map((e) => e.id);
  const missed = allTrue.filter((id) => !truePicked.includes(id));
  const precision = picked.length ? truePicked.length / picked.length : 0;
  const recall = allTrue.length ? truePicked.length / allTrue.length : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const spotScore = Math.round(f1 * 100);

  // ---- understand
  const threat = THREAT_BY_ID[run.threat.id];
  const correct = chosenEntryStage === run.truth.entryStageId;
  const inChain = run.chain.find((c) => c.stageId === chosenEntryStage);
  const understandScore = correct ? 100 : inChain ? 40 : 0;
  const understandNote = correct
    ? `Correct: it started at "${run.truth.entryLabel}". ${threat.source}`
    : inChain
      ? `"${inChain.label}" is part of the chain, but it is where the attack showed up, not where it started. It started at "${run.truth.entryLabel}".`
      : `It started at "${run.truth.entryLabel}". ${threat.source}`;

  // ---- respond
  const chosen = [...new Set(chosenResponses)];
  const needed = run.neededResponses;
  const covered = needed.filter((r) => chosen.includes(r));
  const missing = needed.filter((r) => !chosen.includes(r));
  const penalties: ResponseScore['respond']['penalties'] = [];
  for (const r of chosen) {
    if (needed.includes(r) || threat.helpful.includes(r)) continue;
    const p = UNNEEDED_PENALTY[r];
    if (p) penalties.push({ id: r, points: p.points, reason: p.reason(run) });
    else if (RESPONSE_BY_ID[r].disruption > 0) penalties.push({ id: r, points: 3, reason: `${RESPONSE_BY_ID[r].label} was not needed here. ${RESPONSE_BY_ID[r].cost}` });
  }
  const orderNotes: string[] = [];
  let orderPenalty = 0;
  const pos = (id: LabResponseId) => chosen.indexOf(id);
  if (pos('restore-backup') >= 0 && pos('preserve-evidence') >= 0 && pos('restore-backup') < pos('preserve-evidence')) {
    orderPenalty += 10;
    orderNotes.push('Evidence was preserved after restoring, so the restore had already overwritten what happened. Image first, then restore.');
  }
  if (pos('restore-backup') >= 0 && pos('preserve-evidence') < 0 && needed.includes('restore-backup')) {
    orderPenalty += 5;
    orderNotes.push('Restoring without preserving evidence first means you may never learn how they got in.');
  }
  const methodAdded = run.chain.some((c) => (c.stageId === 'register-method' || c.stageId === 'helpdesk-reset' || c.stageId === 'signin') && (c.outcome === 'succeeded' || c.outcome === 'detected')) && needed.includes('remove-mfa-method');
  if (methodAdded && pos('revoke-sessions') >= 0 && pos('remove-mfa-method') < 0) {
    orderPenalty += 10;
    orderNotes.push('Sessions were revoked but the attacker\'s own MFA method stayed, so they can simply sign in again. Remove the unknown method alongside revoking.');
  } else if (methodAdded && pos('revoke-sessions') >= 0 && pos('remove-mfa-method') > pos('revoke-sessions') + 1) {
    orderPenalty += 4;
    orderNotes.push('The unknown MFA method was removed well after revoking sessions, leaving a window to sign back in. Do them together.');
  }
  const coverage = needed.length ? covered.length / needed.length : chosen.length === 0 ? 1 : 0.9;
  const respondScore = Math.max(0, Math.round(coverage * 100 - penalties.reduce((s, p) => s + p.points, 0) - orderPenalty));

  const total = Math.round(spotScore * 0.3 + understandScore * 0.3 + respondScore * 0.4);

  // ---- feedback
  const wentWell: string[] = [];
  if (recall >= 0.7) wentWell.push(`You found ${truePicked.length} of ${allTrue.length} real signals.`);
  if (precision >= 0.8 && picked.length) wentWell.push('Almost everything you flagged was a real signal, not noise.');
  if (correct) wentWell.push(`You traced it back to its source: ${run.truth.entryLabel}.`);
  if (needed.length && missing.length === 0) wentWell.push('You took every necessary containment step.');
  if (!penalties.length && chosen.length) wentWell.push('You contained at the right scope without disrupting people who were not involved.');
  if (methodAdded && pos('remove-mfa-method') >= 0 && pos('revoke-sessions') >= 0 && !orderNotes.length) wentWell.push('You revoked sessions and removed the attacker\'s MFA method together, so they could not come back.');
  if (!needed.length && !chosen.some((r) => RESPONSE_BY_ID[r].disruption > 0)) wentWell.push('Nothing got through, and you did not disrupt anyone unnecessarily.');

  let improvement: string;
  if (missing.length) {
    const m = RESPONSE_BY_ID[missing[0]];
    improvement = `Main improvement: ${m.label.toLowerCase()}. ${m.plain}`;
  } else if (penalties.length) {
    improvement = `Main improvement: ${penalties.sort((a, b) => b.points - a.points)[0].reason}`;
  } else if (orderNotes.length) {
    improvement = `Main improvement: ${orderNotes[0]}`;
  } else if (!correct) {
    improvement = `Main improvement: trace the chain back further. ${understandNote}`;
  } else if (recall < 0.6) {
    improvement = `Main improvement: you missed ${missed.length} real signal(s). Look for the earliest one: ${byId.get(missed[0])?.line ?? ''}`;
  } else if (precision < 0.6) {
    improvement = `Main improvement: ${noisePicked.length} of your picks were routine activity. Check each against approved changes, tickets and travel before flagging it.`;
  } else {
    improvement = 'Main improvement: none stood out. Try a higher difficulty or remove a control and compare.';
  }

  const uncertainty: string[] = [
    'Chances and money figures in Risk Lab are illustrative teaching values, not measured rates.',
  ];
  if (run.impact.records > 0) uncertainty.push('Logs show data was reachable or downloaded; they rarely prove exactly which personal data was read. That is why the PDPA assessment is a judgement, not a lookup.');
  if (run.containedAt !== undefined) uncertainty.push('Containment ends the attacker\'s access that we know about. It does not prove nothing else was set up earlier.');
  if (run.config.difficulty >= 3) uncertainty.push('Some logs arrived late. In real incidents, missing log lines are not proof that nothing happened.');
  if (decoysPicked.length) uncertainty.push('Some events looked alarming but were legitimate (approved changes, travel, IT tickets). Checking context before acting is part of the job.');

  return {
    spot: { score: spotScore, precision: Math.round(precision * 100) / 100, recall: Math.round(recall * 100) / 100, truePicked, noisePicked, missed, decoysPicked },
    understand: { score: understandScore, correct, note: understandNote },
    respond: { score: respondScore, covered, missing, penalties, orderNotes },
    total,
    wentWell,
    improvement,
    uncertainty,
  };
}
