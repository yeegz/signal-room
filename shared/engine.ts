// Signal Room rules engine. Pure and deterministic: the same actions and ticks always
// produce the same state. Used by the solo client, the co-op server, and the tests.
import type {
  Action, ActionType, Actor, ChainLink, ClientView, Debrief, EmployeeState, Evidence, EvidenceBody,
  Difficulty, GameEvent, GameState, HistoryEntry, Mode, Role, ScoreLine, SourceId, TutorialStep, VariantId,
} from './types';
import * as S from './scenario/payrollFriday';
import { fmt, t } from './time';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

// ───────────────────────────────── helpers

export const subjectVars = (s: Pick<GameState, 'subject'>) => S.SUBJECTS[s.subject];
export const fill = (str: string, s: Pick<GameState, 'subject'>): string =>
  str.replace(/\{(\w+)\}/g, (m, k) => subjectVars(s)[k] ?? m);
const fillBody = (b: EvidenceBody, s: GameState): EvidenceBody => ({
  lines: b.lines.map((l) => fill(l, s)),
  establishes: b.establishes.map((l) => fill(l, s)),
  doesNotEstablish: b.doesNotEstablish.map((l) => fill(l, s)),
  pinSummary: fill(b.pinSummary, s),
  plain: b.plain ? fill(b.plain, s) : undefined,
});

export const EVIDENCE = new Map(S.evidence.map((e) => [e.id, e]));
const subjectAsset = (s: GameState) => S.SUBJECTS[s.subject].asset;
const isB = (s: GameState) => s.variant === 'B';

function steps(s: GameState): TutorialStep[] {
  switch (s.tutorial.steps) {
    case 'stage1': return S.stage1Steps;
    case 'coopStage1': return S.coopStage1Steps;
    case 'solo': return S.soloTutorial;
    case 'coop': return S.coopTutorial;
    case 'hands': return S.handsTutorial;
    default: return [];
  }
}
export const currentStep = (s: GameState): TutorialStep | undefined =>
  s.tutorial.active ? steps(s)[s.tutorial.step] : undefined;

export const isRunning = (s: GameState) =>
  s.stage === 'stage2' && !s.paused && !s.closedAt;

function log(s: GameState, e: Omit<HistoryEntry, 'seq' | 'at'> & { at?: number }) {
  s.history.push({ seq: s.history.length + 1, at: e.at ?? s.clock, ...e });
}

const actorLabel = (a: Actor) => (a === 'solo' ? 'You' : a === 'employee' ? 'Employee' : 'IT trainee');

function discover(s: GameState, id: string, by: Actor) {
  s.discovered[id] ??= {};
  if (s.discovered[id][by] === undefined) s.discovered[id][by] = s.clock;
  // Hands-on path: what you find is filed in the case as you find it. No separate "pin" chore.
  if (s.hands && s.stage === 'stage2' && !s.pins.some((p) => p.evidenceId === id)) {
    const ev = EVIDENCE.get(id);
    if (ev && S.KEY_EVIDENCE[s.variant].includes(id)) s.pins.push({ id: `pin-${s.pins.length + 1}`, evidenceId: id, title: fill(ev.title, s), summary: resolveBody(s, ev).pinSummary, by, at: s.clock });
  }
}
const known = (s: GameState, id: string, by?: Actor) =>
  by ? s.discovered[id]?.[by] !== undefined : Object.keys(s.discovered[id] ?? {}).length > 0;
const knownOrPinned = (s: GameState, id: string, by?: Actor) => known(s, id, by) || s.pins.some((p) => p.evidenceId === id);

const SOURCE_NAMES: Record<string, string> = {
  'sec.queue': 'the report queue', 'sec.mail': 'mail records', 'sec.identity': 'sign-in records', 'sec.audit': 'the mailbox audit', 'sec.trace': 'the message trace',
  'subject.pc': "the PC's security record", 'subject.tag': 'the asset tag on the tower', 'subject.sent': 'the Sent folder', 'daniel.pc': "Daniel's PC",
  'spare.pc': 'the spare PC', 'closet.panel': 'the network closet', 'wall.alerts': 'the operations display',
};

// ───────────────────────────────── creation

const t39 = S.LURE_AT + 8 * 60; // 16:39, when the attachment was opened

export interface NewGameOptions {
  mode: Mode;
  variant: VariantId;
  guided: boolean;
  /** Skip the employee first-day stage (subject then defaults to Amina). */
  skipStage1?: boolean;
  /** 1 Guided · 2 Standard · 3 Busy Friday · 4 Under pressure · 5 Unguided. Default 2. */
  difficulty?: Difficulty;
  /** Judge path: skip the first-day warm-up (welcome, call, practice, claims) and open on the lure, guidance still on. */
  quickStart?: boolean;
  /** Trainee-only lessons: what the employee already did before IT got the case (with skipStage1).
   *  The player never plays this part; they uncover it from the report, the PC and interviews. */
  employeeStory?: { opener: 'rin' | 'amina'; typedPassword?: boolean };
  /** Hands-on path: guided by doing (talk, inspect, bag, pull, lock out, purge, recover), no question cards. */
  hands?: boolean;
}

/** What each difficulty changes. Harder levels add live events, delay logs and cut hints. */
export const DIFFICULTY: Record<Difficulty, { name: string; blurb: string; clock: number; logDelay: number; maxHint: number; returnAfter: number }> = {
  1: { name: 'Guided', blurb: 'Step-by-step coaching. Slower clock. All hints.', clock: 1.5, logDelay: 0, maxHint: 3, returnAfter: 300 },
  2: { name: 'Standard', blurb: 'Coaching on your first run, then you lead.', clock: 2, logDelay: 0, maxHint: 3, returnAfter: 300 },
  3: { name: 'Busy Friday', blurb: 'A director leans on you and a harmless alert competes for attention.', clock: 2.5, logDelay: 0, maxHint: 2, returnAfter: 240 },
  4: { name: 'Under pressure', blurb: 'Logs arrive 90 s later, the attacker comes back faster and tries to phone past MFA.', clock: 2.5, logDelay: 90, maxHint: 1, returnAfter: 180 },
  5: { name: 'Unguided', blurb: 'No coaching, no hints, and you are not told which outcome you are in.', clock: 3, logDelay: 90, maxHint: 0, returnAfter: 180 },
};
const D = (s: Pick<GameState, 'difficulty'>) => DIFFICULTY[s.difficulty ?? 2];
/** Delayed log ingestion at higher difficulty: audit-pipeline records land later. */
const DELAYED = new Set(['E-AUDIT-01', 'E-AUTH-01', 'E-TRACE-01', 'EV-AUDIT-READY']);
const shifted = (s: GameState, at: number, id?: string) => (id && DELAYED.has(id) ? at + D(s).logDelay : at);

const emp = (location: EmployeeState['location'], activity: string, progress = 0): EmployeeState => ({
  location, activity, canWork: true, progress, workBlockedSeconds: 0,
});

export function createGame(o: NewGameOptions): GameState {
  const s: GameState = {
    scenarioId: S.SCENARIO_ID,
    difficulty: o.difficulty ?? 2,
    inboxRuleRemoved: false,
    identifyMisses: 0,
    interviewed: [],
    answers: [],
    variant: o.variant,
    mode: o.mode,
    stage: 'stage1',
    subject: 'amina',
    clock: S.STAGE1_START,
    revision: 0,
    guided: o.guided,
    hands: !!o.hands,
    tutorial: { active: true, step: 0, hintLevel: 0, skipped: false, steps: o.mode === 'coop' ? 'coopStage1' : 'stage1' },
    paused: false,
    phone: { ringing: 'none', offHook: false },
    stage1: {
      welcomed: false, welcomeCall: false, practiceReported: false, claimsSent: false, viewedSender: false,
      calledDirectory: false, calledNumberInEmail: false, repliedToSender: false, opened: false,
      reverifyShown: false, typedPassword: false, reported: false, reportFacts: [], actionsBeforeReport: 0, ignored: false,
      handoverRead: false, welcomeCalled: false, practiceAcked: false,
    },
    discovered: {},
    inspected: {},
    correlationTries: [],
    pins: [],
    ports: Object.fromEntries(S.SWITCHABLE.map((a) => [a, 'online'])),
    segment: 'online',
    backup: { status: 'scheduled', progress: 0 },
    account: { sessionsRevoked: false, authMethodRemoved: false, passwordReset: false, disabled: false, attackerActive: false, attackerReturned: false },
    lurePurged: false,
    spare: { verified: false },
    employees: {
      rin: emp('desk', 'Settling in'),
      amina: emp('approach', 'Welcoming Rin', 55),
      daniel: emp('desk', 'Finishing the staff search release', 70),
    },
    assessments: { endpoint: 'unknown', account: 'unknown', outbound: 'unknown' },
    events: [],
    fired: [],
    history: [],
    processed: [],
    hintsUsed: 0,
    unsupported: [],
    corrections: [],
    payroll: 'pending',
    release: 'waiting',
  };
  log(s, { kind: 'system', text: `Shift starts. ${S.POLICY.org}, Level 3. Friday, 16:24.` });
  if (o.skipStage1) {
    const e = o.employeeStory;
    if (e?.opener === 'rin') {
      // Rin (first day) opened the attachment at 16:39, saw what the variant shows, then reported it.
      const L = s.stage1;
      L.welcomed = L.welcomeCall = L.practiceReported = L.claimsSent = true;
      L.lureSeenAt = S.LURE_AT; L.opened = true; L.openedAt = t39;
      L.reverifyShown = o.variant === 'B';
      L.typedPassword = o.variant === 'B' && !!e.typedPassword;
      L.reported = true; L.reportedAt = t39 + 120; L.simulated = true;
      L.reportFacts = ['lookalike', 'opened', 'vanished', ...(L.reverifyShown ? ['reverify'] : []), ...(L.typedPassword ? ['typed'] : [])];
    } else { s.stage1.ignored = true; s.stage1.simulated = !!e; }
    beginStage2(s);
  } else if (o.quickStart) {
    const L = s.stage1;
    L.welcomed = L.welcomeCall = L.practiceReported = L.claimsSent = true;
    L.handoverRead = L.welcomeCalled = L.practiceAcked = true;
    s.employees.amina.location = 'desk';
    s.clock = S.LURE_AT;
    fireDue(s);
    advanceTutorial(s);
    log(s, { kind: 'system', text: 'Quick start: the first-day warm-up was skipped. The payroll email has just arrived.' });
  }
  return s;
}

function beginStage2(s: GameState) {
  const l = s.stage1;
  s.subject = l.opened ? 'rin' : 'amina';
  s.stage = 'stage2';
  s.clock = S.START;
  s.phone = { ringing: 'none', offHook: false };
  const coached = s.guided && s.difficulty <= 2;
  s.tutorial = s.hands && s.mode !== 'coop'
    ? { active: true, step: 0, hintLevel: 0, skipped: false, steps: 'hands' }
    : { active: coached, step: 0, hintLevel: 0, skipped: !coached, steps: coached ? (s.mode === 'coop' ? 'coop' : 'solo') : 'none' };
  s.employees.amina.location = s.subject === 'amina' ? 'secdesk' : 'desk';
  s.employees.amina.activity = s.subject === 'amina' ? 'Waiting at the security desk' : 'Running December payroll';
  s.employees.rin.location = s.subject === 'rin' ? 'secdesk' : 'desk';
  s.employees.rin.activity = s.subject === 'rin' ? 'Reporting at the security desk' : 'Entering claims';
  if (isB(s)) s.account.attackerActive = true;
  // Hands-on path starts face to face: the report that brought them over is already on file.
  if (s.hands && s.mode !== 'coop') { discover(s, 'E-REPORT-01', 'solo'); (s.inspected['sec.queue'] ??= []).push('solo'); }
  log(s, {
    kind: 'system',
    text: s.mode === 'solo'
      ? `16:42. You are now ${S.TRAINEE.name}, the IT trainee on call. Same afternoon, new permissions: investigate, contain, recover.`
      : `16:42. ${S.TRAINEE.first} opens the case. Two desks, one incident.`,
    stamp: 'HANDOVER',
  });
  fireDue(s);
}

// ───────────────────────────────── permissions

const STAGE1_ACTIONS: ActionType[] = [
  'TALK', 'PHONE_PICKUP', 'PHONE_HANGUP', 'OPEN_MAIL', 'VIEW_SENDER', 'CALL_DIRECTORY', 'CALL_NUMBER_IN_EMAIL',
  'REPLY_TO_SENDER', 'OPEN_ATTACHMENT', 'REVERIFY_SUBMIT', 'REVERIFY_CLOSE', 'UNPLUG_SELF', 'SEND_CLAIMS', 'SUBMIT_REPORT', 'BEGIN_STAGE2',
];
const EMPLOYEE_ONLY: ActionType[] = ['ANSWER_CALLBACK'];
const TRAINEE_ONLY: ActionType[] = [
  'CORRELATE_DEVICE', 'CALLBACK', 'ISOLATE_PORT', 'RECONNECT_PORT', 'ISOLATE_SEGMENT', 'RESTORE_SEGMENT', 'VERIFY_SPARE',
  'MOVE_TO_SPARE', 'PURGE_LURE', 'REVOKE_SESSIONS', 'REMOVE_AUTH_METHOD', 'RESET_PASSWORD', 'DISABLE_ACCOUNT',
  'ENABLE_ACCOUNT', 'ASSESS', 'CLOSE_CASE', 'PRESERVE_EVIDENCE', 'REMOVE_INBOX_RULE', 'IDENTIFY', 'ANSWER',
];
/** What an employee may do in Stage 2: verify locally, never administer. */
const EMPLOYEE_STAGE2: ActionType[] = ['ANSWER', 'TALK', 'INSPECT', 'PIN', 'UNPIN', 'HINT', 'TUTORIAL_SKIP', 'RESPOND_REQUEST', 'ANSWER_CALLBACK', 'CHECK_SENT', 'CONFIRM_ACCESS', 'PHONE_PICKUP', 'PHONE_HANGUP'];

/** Sources each role may inspect. */
function canInspect(s: GameState, actor: Actor, src: SourceId): string | null {
  const trainee = actor === 'trainee' || (actor === 'solo' && s.stage === 'stage2');
  const employee = actor === 'employee' || (actor === 'solo' && s.stage === 'stage1');
  if (s.stage === 'stage1' && actor === 'solo') return 'Finish your first-day tasks first.';
  switch (src) {
    case 'sec.queue': case 'sec.mail': case 'sec.identity': case 'sec.audit': case 'sec.trace': case 'sec.phone':
    case 'subject.pc': case 'spare.pc': case 'closet.panel':
      return trainee ? null : 'That needs IT security access. Your role is to report and verify, not administer systems.';
    case 'subject.talk':
      if (employee) return null;
      if (actor === 'solo') return null;
      return s.subject === 'amina' ? null : 'Rin is your teammate. Ask them in person.';
    case 'subject.sent':
      return employee || actor === 'solo' ? null : 'Only the account owner can confirm their own Sent folder.';
    case 'self.memory':
      return actor === 'employee' && s.subject === 'rin' ? null : 'Nothing to recall.';
    default:
      return null;
  }
}

const COOP_TRAINEE_STAGE1: ActionType[] = ['READ_HANDOVER', 'WELCOME_CALL', 'ACK_PRACTICE'];

function authorize(s: GameState, a: Action): string | null {
  if (s.stage === 'debrief' && a.type !== 'HINT') return 'The case is closed.';
  if (COOP_TRAINEE_STAGE1.includes(a.type)) {
    if (s.stage !== 'stage1') return 'That belongs to the first-day stage.';
    if (a.role !== 'trainee') return 'That is the IT trainee\'s job.';
    return null;
  }
  if (a.type === 'BEGIN_STAGE2' && a.role === 'trainee') {
    if (s.stage !== 'stage1') return 'The case is already open.';
    if (!s.stage1.reported && !s.stage1.ignored) return 'No report yet. Wait for the Employee, or ask them what they are seeing.';
    return null;
  }
  if (STAGE1_ACTIONS.includes(a.type) && a.type !== 'TALK' && !a.type.startsWith('PHONE')) {
    if (s.stage !== 'stage1') return 'That belongs to the first-day stage.';
    if (a.role === 'trainee') return 'The Employee handles their own inbox.';
    return null;
  }
  if (s.stage === 'stage1' && a.role !== 'trainee' && !['TALK', 'PHONE_PICKUP', 'PHONE_HANGUP', 'HINT', 'TUTORIAL_SKIP', 'PIN', 'ANSWER'].includes(a.type))
    return 'Finish your first-day tasks first.';
  if (a.role === 'employee') {
    if (TRAINEE_ONLY.includes(a.type)) return 'Only authorised IT staff can do that. Report it and let the trainee act.';
    if (s.stage === 'stage2' && !EMPLOYEE_STAGE2.includes(a.type)) return 'Not part of the Employee role.';
  }
  if (a.role === 'trainee' && EMPLOYEE_ONLY.includes(a.type)) return 'Only the account owner can answer that.';
  if (a.role === 'trainee' && s.stage === 'stage1' && !['INSPECT', 'PIN', 'HINT', 'TALK', 'TUTORIAL_SKIP'].includes(a.type))
    return 'Waiting for the first report. Read the policy and check the queue.';
  return null;
}

// ───────────────────────────────── conditions

const CONDITIONS: Record<string, (s: GameState, by?: Actor) => boolean> = {
  attackerActive: (s) => isB(s) && s.account.attackerActive,
  endpointBeaconing: (s) => isB(s) && s.ports[subjectAsset(s)] === 'online' && s.segment === 'online',
  attackerCanReturn: (s) => isB(s) && s.account.attackerReturned,
  subjectBlocked: (s) => s.employees[s.subject].workBlockedSeconds >= 60,
  aminaBystanderBlocked: (s) => s.subject !== 'amina' && s.employees.amina.workBlockedSeconds >= 20,
  danielBlocked: (s) => s.employees.daniel.workBlockedSeconds >= 20,
  backupPaused: (s) => s.backup.status === 'paused',
  requestOpen: (s) => s.release === 'waiting' && s.fired.includes('EV-DANIEL-REQ'),
  requestHandled: (s) => s.release !== 'waiting',
  // tutorial
  welcomed: (s) => s.stage1.welcomed,
  coopHandover: (s) => s.stage1.welcomed && s.stage1.handoverRead,
  practiceAcked: (s) => s.stage1.practiceAcked,
  welcomeCall: (s) => s.stage1.welcomeCall,
  practiceReported: (s) => s.stage1.practiceReported,
  claimsSent: (s) => s.stage1.claimsSent,
  stage1Reported: (s) => s.stage1.reported || s.stage1.ignored,
  foundMail: (s) => known(s, 'E-MAIL-01'),
  foundEdr: (s) => known(s, 'E-EDR-01'),
  identified: (s) => !!s.identified,
  correlated: (s) => s.correlation?.device === subjectAsset(s),
  pinnedChain: (s) => ['E-MAIL-01', 'E-EDR-01'].every((id) => s.pins.some((p) => p.evidenceId === id)),
  respondedEndpoint: (s) =>
    isB(s)
      ? s.ports[subjectAsset(s)] === 'isolated' || s.segment === 'isolated'
      : s.assessments.endpoint !== 'unknown' || s.ports[subjectAsset(s)] === 'isolated',
  subjectWorking: (s) => s.employees[s.subject].canWork && (!isB(s) || s.employees[s.subject].location === 'spare'),
  meetCoop: (s) => (known(s, 'E-TALK-SUBJECT', 'employee') || known(s, 'E-MEMORY', 'employee')) && known(s, 'E-REPORT-01', 'trainee'),
  // hands-on path
  sawReport: (s) => known(s, 'E-REPORT-01'),
  metSubject: (s) => s.interviewed.includes(s.subject),
  metWitness: (s) => s.interviewed.includes(subjectVars(s).witnessId),
  metDaniel: (s) => !isB(s) || s.interviewed.includes('daniel'),
  handsBagged: (s) => !isB(s) || s.evidencePreservedAt !== undefined,
  handsCut: (s) => !isB(s) || s.ports[subjectAsset(s)] === 'isolated' || s.segment === 'isolated',
  handsAccount: (s) => (isB(s) ? (s.account.authMethodRemoved && s.account.sessionsRevoked && s.account.passwordReset) || !!s.account.disabled : !!s.callback?.answer),
  handsAudit: (s) => !isB(s) || s.inboxRuleRemoved,
  handsPurged: (s) => s.lurePurged,
  pinnedEach: (s) => s.pins.some((p) => p.by === 'employee') && s.pins.some((p) => p.by === 'trainee'),
};

function advanceTutorial(s: GameState) {
  let guard = 0;
  while (s.tutorial.active && guard++ < 10) {
    const st = currentStep(s);
    if (!st) { s.tutorial.active = false; break; }
    if (!CONDITIONS[st.doneWhen]?.(s)) break;
    log(s, { kind: 'system', text: `Step complete: ${fill(st.title, s)}.` });
    s.tutorial.step += 1;
    s.tutorial.hintLevel = 0;
    // Hands-on path: the sign-in and audit records have landed by the time you reach the account.
    if (s.tutorial.steps === 'hands' && steps(s)[s.tutorial.step]?.id === 'h-account') s.clock = Math.max(s.clock, t('16:47:40'));
    if (s.tutorial.steps === 'hands' && steps(s)[s.tutorial.step]?.id === 'h-daniel') s.clock = Math.max(s.clock, t('16:50:30'));
    if (s.tutorial.step >= steps(s).length) {
      s.tutorial.active = false;
      if (s.stage === 'stage2') log(s, { kind: 'system', text: 'Guided steps done. The clock is running. Finish the case and file it at the security desk.' });
    }
  }
}

// ───────────────────────────────── events

function fireDue(s: GameState) {
  for (const tr of S.triggers) {
    if (s.fired.includes(tr.id)) continue;
    if (s.stage !== 'stage2') continue;
    if (tr.variants && !tr.variants.includes(s.variant)) continue;
    if (tr.minDifficulty && s.difficulty < tr.minDifficulty) continue;
    if (s.clock < shifted(s, tr.at, tr.id)) continue;
    if (tr.waitsForTutorial && s.tutorial.active) continue;
    if (tr.condition && !CONDITIONS[tr.condition]?.(s)) continue;
    s.fired.push(tr.id);
    const ev: GameEvent = {
      id: tr.id, triggerId: tr.id, at: s.clock, type: tr.type, source: fill(tr.source, s), title: fill(tr.title, s),
      detail: fill(tr.detail, s), why: fill(tr.why, s), visibility: s.mode === 'solo' ? 'public' : tr.visibility,
      affects: tr.affects, evidenceRefs: tr.evidenceRefs, request: !!tr.request, phone: !!tr.phone, status: 'open',
    };
    s.events.push(ev);
    if (tr.phone) s.phone.ringing = 'helpdesk';
    log(s, { kind: 'event', text: `${ev.title}: ${ev.detail}`, disruption: tr.type === 'consequence' });
  }
}

// ───────────────────────────────── world simulation

function updateWorld(s: GameState, dt: number) {
  if (s.stage !== 'stage2') return;
  // backup
  if (s.backup.status === 'scheduled' && s.clock >= t('16:44:00')) s.backup.status = 'running';
  if (s.backup.status === 'running' && s.segment === 'isolated') {
    s.backup.status = 'paused';
    log(s, { kind: 'system', text: 'Backup BKP-FRI-1644 paused: VAULT-2 unreachable.', disruption: true });
  } else if (s.backup.status === 'paused' && s.segment === 'online') {
    s.backup.status = 'running';
    log(s, { kind: 'system', text: 'Backup BKP-FRI-1644 resumed.' });
  }
  if (s.backup.status === 'running') {
    s.backup.progress = Math.min(100, s.backup.progress + (dt / 840) * 100);
    if (s.backup.progress >= 100) { s.backup.status = 'complete'; log(s, { kind: 'system', text: 'Backup BKP-FRI-1644 complete.' }); }
  }
  // employees
  const machine = (id: string): string => {
    const e = s.employees[id];
    if (e.location === 'spare') return 'UA-1190';
    return id === 'rin' ? 'UA-1147' : id === 'amina' ? 'UA-1417' : 'UA-1174';
  };
  for (const id of ['rin', 'amina', 'daniel']) {
    const e = s.employees[id];
    const online = s.ports[machine(id)] === 'online' && s.segment === 'online';
    const accountOk = !(s.subject === id && s.account.disabled);
    const atDesk = e.location !== 'secdesk' && e.location !== 'approach';
    const can = online && accountOk;
    if (can !== e.canWork) {
      e.canWork = can;
      if (!can) e.activity = !accountOk ? 'Locked out of their account' : 'Waiting: no network';
      else e.activity = id === 'daniel' ? 'Building the release' : id === 'amina' ? 'Running December payroll' : 'Entering claims';
    }
    if (!can && atDesk) e.workBlockedSeconds += dt;
    if (can && atDesk) {
      if (id === 'amina') e.progress = Math.min(100, e.progress + dt * (45 / 780));
      if (id === 'daniel') e.progress = Math.min(100, e.progress + dt * (30 / 900));
    }
    if (atDesk === false && s.clock > S.START + 60 && e.location === 'secdesk') {
      // the reporting employee walks back to their desk after a minute
      e.location = 'desk';
      e.activity = id === 'amina' ? 'Running December payroll' : 'Entering claims';
    }
  }
  if (s.payroll === 'pending' && s.employees.amina.progress >= 100) {
    s.payroll = 'submitted';
    log(s, { kind: 'event', text: 'Amina: "Payroll submitted!" December payroll went in before the cut-off.', stamp: 'PAYROLL SUBMITTED' });
  }
  if (s.payroll === 'pending' && s.clock >= S.PAYROLL_CLOSE) {
    s.payroll = 'missed';
    log(s, { kind: 'event', text: 'Payroll cut-off passed before Amina could submit. Staff will be paid late.', disruption: true, stamp: 'PAYROLL MISSED' });
  }
  // attacker (variant B)
  if (isB(s) && s.account.revokedAt !== undefined && !s.account.attackerActive && !s.account.attackerReturned &&
      !s.account.authMethodRemoved && !s.account.disabled && s.clock >= s.account.revokedAt + D(s).returnAfter) {
    s.account.attackerActive = true;
    s.account.attackerReturned = true;
  }
}

/** Clock multiplier while a guided step is active (was a full freeze). */
export const GUIDED_PACE = 0.6;

export function tick(prev: GameState, realDt: number): GameState {
  if (!isRunning(prev) || realDt <= 0) return prev;
  const s = clone(prev);
  // Guided steps no longer stop the shift: time keeps passing at a calmer pace so the office stays alive
  // (alerts, calls, the second wave) without rushing a first-time player.
  const dt = realDt * D(prev).clock * (currentStep(prev)?.freezesClock ? GUIDED_PACE : 1);
  s.clock += dt;
  updateWorld(s, dt);
  fireDue(s);
  advanceTutorial(s);
  if (s.clock >= S.SHIFT_END && !s.closedAt) closeCase(s, 'Shift over: the case was filed automatically at 17:10.');
  s.revision += 1;
  return s;
}

function closeCase(s: GameState, why: string) {
  s.closedAt = s.clock;
  s.stage = 'debrief';
  s.tutorial.active = false;
  log(s, { kind: 'system', text: why, stamp: 'CASE FILED' });
}

// ───────────────────────────────── actions

export interface ApplyResult {
  state: GameState;
  ok: boolean;
  message?: string;
  duplicate?: boolean;
}

const factTruth = (s: GameState): Record<string, boolean> => ({
  lookalike: true,
  opened: s.stage1.opened,
  'not-opened': !s.stage1.opened,
  vanished: s.stage1.opened,
  reverify: s.stage1.reverifyShown,
  typed: s.stage1.typedPassword,
  'from-payroll': false,
  slow: false,
});

export function applyAction(prev: GameState, a: Action): ApplyResult {
  if (prev.processed.includes(a.actionId)) return { state: prev, ok: true, duplicate: true };
  const denied = authorize(prev, a);
  const s = clone(prev);
  s.processed.push(a.actionId);
  if (s.processed.length > 500) s.processed.splice(0, s.processed.length - 500);
  if (denied) {
    log(s, { kind: 'rejected', actor: a.actorId, role: a.role, actionType: a.type, text: `${actorLabel(a.role)} tried ${a.type.toLowerCase().replace(/_/g, ' ')}: ${denied}` });
    s.revision += 1;
    return { state: s, ok: false, message: denied };
  }
  const by = a.role;
  const msg = run(s, a, by);
  advanceTutorial(s);
  fireDue(s);
  s.revision += 1;
  if (typeof msg === 'string' && msg.startsWith('!')) return { state: s, ok: false, message: msg.slice(1) };
  return { state: s, ok: true, message: msg || undefined };
}

function stage1Tick(s: GameState, secs = 20) {
  if (s.stage1.claimsSent) s.clock = Math.min(t('16:41:30'), s.clock + secs);
  if (s.stage1.opened && !s.stage1.reported) s.stage1.actionsBeforeReport += 1;
}

function run(s: GameState, a: Action, by: Actor): string | void {
  const L = s.stage1;
  const A = (text: string, extra: Partial<HistoryEntry> = {}) => log(s, { kind: 'action', actor: a.actorId, role: by, actionType: a.type, text, ...extra });
  const subj = subjectVars(s);
  switch (a.type) {
    // ── stage 1
    case 'TALK': {
      if (s.stage === 'stage1' && a.target === 'amina') {
        if (!L.welcomed) {
          L.welcomed = true;
          s.employees.amina.location = 'desk';
          s.employees.amina.activity = 'Running December payroll';
          if (s.mode === 'solo' || L.welcomeCalled) s.phone.ringing = 'welcome';
          A('Amina welcomed you and walked you through the reporting route.');
          return;
        }
        return 'Amina: "If anything looks odd, report it. Helpdesk is ext. 4400."';
      }
      if (s.stage === 'stage2' && a.target && ['rin', 'amina', 'daniel'].includes(a.target) && !s.interviewed.includes(a.target)) s.interviewed.push(a.target);
      if (a.target === 'daniel') { inspect(s, 'daniel.talk', by); A('Interviewed Daniel: same payroll email, deleted unopened; asked about his release.'); return; }
      if (a.target === s.subject) { inspect(s, 'subject.talk', by); A(`Interviewed ${subj.first} about what happened.`); return; }
      if (a.target === 'amina' || a.target === 'rin') { A(`Interviewed ${a.target === 'amina' ? 'Amina' : 'Rin'}: saw the email, did not open it.`); return; }
      return;
    }
    case 'PHONE_PICKUP': {
      if (s.phone.ringing === 'welcome') {
        s.phone.offHook = true;
        s.phone.transcript = [
          s.mode === 'coop' ? `${S.TRAINEE.name} (IT on call): "Hi Rin, welcome to Merbau! It's my first on-call shift too."` : 'IT Helpdesk (Priya): "Hi Rin, welcome to Merbau! Quick one from IT."',
          `"${S.POLICY.reportRoute}"`,
          `"${S.POLICY.afterMistake}"`,
          '"There\'s a practice message in your inbox. Try reporting it. Bye for now!"',
        ];
        A('Answered the welcome call from IT.');
        return;
      }
      if (s.phone.ringing === 'helpdesk') {
        s.phone.offHook = true;
        const ev = s.events.find((e) => e.id === 'EV-HUIMIN-CALL');
        if (ev) ev.status = 'answered';
        s.phone.transcript = [
          `Hui Min (HR): "I just got a message from ${subj.first} asking me to review a payroll form. Is that real?"`,
          'You: "Don\'t open it yet. We\'re checking where it came from. I\'ll call you back."',
        ];
        A('Answered Hui Min\'s helpdesk call.');
        return;
      }
      if (s.phone.ringing === 'callback') {
        s.phone.offHook = true;
        s.phone.transcript = [
          'IT trainee (via directory): "Hi Rin, IT here. I got your number from the staff directory."',
          '"There was a sign-in on your account at 16:41. Was that you, and on what device?"',
        ];
        return;
      }
      s.phone.offHook = true;
      s.phone.transcript = ['Dial tone.'];
      return;
    }
    case 'PHONE_HANGUP': {
      if (s.phone.ringing === 'welcome' && s.phone.offHook) { L.welcomeCall = true; A('Hung up. You now know the reporting route.'); }
      if (s.phone.ringing !== 'callback' || s.callback?.answer) s.phone.ringing = 'none';
      s.phone.offHook = false;
      s.phone.transcript = undefined;
      return;
    }
    case 'OPEN_MAIL':
      if (a.target === 'lure' && L.lureSeenAt === undefined) { L.lureSeenAt = s.clock; A('Opened the payroll schedule email.'); }
      return;
    case 'VIEW_SENDER':
      if (!L.viewedSender) { L.viewedSender = true; stage1Tick(s, 10); A('Checked the full sender address: merbau-payrol1.example.'); }
      return;
    case 'CALL_DIRECTORY': {
      stage1Tick(s);
      const who = S.POLICY.directory.find((d) => d.id === a.target);
      s.phone.offHook = true;
      if (a.target === 'payroll-office') {
        L.calledDirectory = true;
        s.phone.transcript = ['Payroll Office (ext. 4410): "No, we haven\'t sent any schedule update today."', '"Please don\'t open it. Report it to IT."'];
        A('Verified with the Payroll Office using the staff directory. They did not send it.');
      } else if (a.target === 'helpdesk') {
        s.phone.transcript = ['IT Helpdesk: "Thanks for calling. Use the Report button so we get the details, and tell us if you opened anything."'];
        A('Called the IT Helpdesk.');
      } else {
        s.phone.transcript = [`${who?.name ?? 'Directory'}: "Hello?"`];
      }
      return;
    }
    case 'CALL_NUMBER_IN_EMAIL':
      stage1Tick(s);
      L.calledNumberInEmail = true;
      s.phone.offHook = true;
      s.phone.transcript = ['"Payroll hotline": "Yes, totally genuine. Please open the schedule quickly, the deadline is soon."', 'Coach: a number inside the message reaches whoever sent it. Verify through the directory instead.'];
      A('Called the number printed in the email. That only reaches the sender.', { disruption: true });
      return;
    case 'REPLY_TO_SENDER':
      stage1Tick(s);
      L.repliedToSender = true;
      A('Replied to the sender asking if it was real. The reply went to merbau-payrol1.example.', { disruption: true });
      return 'Reply from payroll-notice@merbau-payrol1.example: "Yes, it is genuine. Please open it before 17:00." (A reply reaches the sender, not the real Payroll Office.)';
    case 'OPEN_ATTACHMENT': {
      if (L.opened) return;
      L.opened = true;
      s.clock = Math.max(s.clock, t('16:39:12'));
      L.openedAt = s.clock;
      if (isB(s)) {
        L.reverifyShown = true;
        A('Opened Dec_Payroll_Update.zip. A "re-verify your login" window appeared.', { disruption: true });
      } else {
        A('Opened Dec_Payroll_Update.zip. Merbau security blocked it and the file vanished.', { disruption: true });
      }
      return;
    }
    case 'REVERIFY_SUBMIT':
      if (L.reverifyShown && !L.typedPassword) { L.typedPassword = true; stage1Tick(s, 10); A('Typed a password into the "re-verify" window. Then the file vanished.', { disruption: true }); }
      return;
    case 'REVERIFY_CLOSE':
      stage1Tick(s, 10);
      A('Closed the "re-verify" window without typing. Then the file vanished.');
      return;
    case 'UNPLUG_SELF': {
      // Lesson 1, save yourself: the employee pulls their own network cable and leaves the PC on.
      if (!L.opened || L.unplugged) return;
      L.unplugged = true;
      stage1Tick(s, 15);
      const asset = S.SUBJECTS.rin.asset;
      if (asset in s.ports) s.ports[asset] = 'isolated';
      A('Pulled the network cable out of their own PC and left it switched on, so IT can still see what ran.', { stamp: 'SELF-ISOLATED' });
      return 'Cable out. Your PC is off the network but still on, so the evidence stays.';
    }
    case 'SEND_CLAIMS':
      if (!L.claimsSent) {
        L.claimsSent = true;
        s.clock = t('16:29:40');
        A('Sent Hui Min the December claims form from the payroll portal.');
        s.clock = S.LURE_AT;
        log(s, { kind: 'event', text: 'New email: "Updated December payroll schedule: action needed".' });
      }
      return;
    case 'SUBMIT_REPORT': {
      const facts = a.values ?? [];
      if (a.target === 'practice') {
        L.practiceReported = true;
        if (s.mode === 'coop') { A('Reported the practice message. It is now in the IT queue.'); return 'Sent to IT. Your partner will see it land.'; }
        A('Reported the practice message. IT replied: "Thanks, that\'s exactly how to do it."');
        return;
      }
      if (L.reported) return '!Already reported.';
      stage1Tick(s, 30);
      L.reported = true;
      L.reportedAt = s.clock;
      L.reportFacts = facts;
      L.reportNote = a.value?.slice(0, 280);
      A(`Reported the payroll email to IT with ${facts.length} detail${facts.length === 1 ? '' : 's'}.`, { stamp: 'REPORTED' });
      return 'IT Helpdesk: "Got it, thanks. Someone will be with you shortly."';
    }
    case 'BEGIN_STAGE2':
      if (s.stage !== 'stage1') return;
      if (!L.claimsSent) return '!Finish the everyday task first.';
      if (!L.reported) { L.ignored = true; A('Carried on working without reporting the payroll email.', { disruption: true }); }
      s.tutorial.active = false;
      beginStage2(s);
      return;

    // ── co-op trainee, stage 1
    case 'READ_HANDOVER':
      if (!L.handoverRead) { L.handoverRead = true; A(`${S.TRAINEE.first} read Marcus's shift handover note.`); }
      return;
    case 'WELCOME_CALL':
      if (L.welcomeCalled) return '!You already called Rin.';
      L.welcomeCalled = true;
      if (L.welcomed || !s.tutorial.active) s.phone.ringing = 'welcome';
      else s.phone.ringing = 'welcome';
      A(`${S.TRAINEE.first} rang the new starter on ext. 4431.`);
      return 'Ringing Rin\'s desk. Read the welcome script from the handover note.';
    case 'ACK_PRACTICE':
      if (!L.practiceReported) return '!Nothing in the queue yet.';
      if (L.practiceAcked) return;
      L.practiceAcked = true;
      A(`${S.TRAINEE.first} thanked Rin for the practice report and closed it.`, { stamp: 'ACKNOWLEDGED' });
      return;

    // ── shared
    case 'INSPECT': {
      const src = a.target as SourceId;
      const no = canInspect(s, by, src);
      if (no) return `!${no}`;
      const n = inspect(s, src, by);
      if (src === 'subject.sent') s.sentChecked ??= s.clock;
      if (n.length) A(`Read ${n.length} record${n.length > 1 ? 's' : ''}: ${SOURCE_NAMES[src] ?? src}.`);
      return;
    }
    case 'PIN': {
      const ev = EVIDENCE.get(a.target ?? '');
      if (!ev) return '!Unknown record.';
      if (!known(s, ev.id, by)) return '!You have not read that record.';
      if (s.pins.some((p) => p.evidenceId === ev.id)) return '!Already on the timeline.';
      const body = resolveBody(s, ev);
      s.pins.push({ id: `pin-${s.pins.length + 1}`, evidenceId: ev.id, title: fill(ev.title, s), summary: body.pinSummary, by, at: s.clock });
      A(`Pinned "${fill(ev.title, s)}" to the shared timeline.`);
      return;
    }
    case 'UNPIN':
      s.pins = s.pins.filter((p) => p.evidenceId !== a.target);
      return;
    case 'HINT':
      if (D(s).maxHint === 0) return '!No hints at Unguided difficulty. Check the policy and the handover note.';
      if (s.tutorial.hintLevel >= D(s).maxHint) return `!That is the last hint at ${D(s).name}.`;
      s.hintsUsed += 1;
      s.tutorial.hintLevel = Math.min(D(s).maxHint, s.tutorial.hintLevel + 1);
      return;
    case 'TUTORIAL_SKIP':
      if (s.tutorial.active) {
        s.tutorial.active = false;
        s.tutorial.skipped = true;
        A('Skipped the guided steps.');
        if (s.stage === 'stage1') {
          // skipping the first day jumps to the lure decision
          L.welcomed = L.welcomeCall = L.practiceReported = true;
          L.handoverRead = L.welcomeCalled = L.practiceAcked = true;
          s.phone = { ringing: 'none', offHook: false };
          s.employees.amina.location = 'desk';
          if (!L.claimsSent) { L.claimsSent = true; s.clock = S.LURE_AT; }
        }
      }
      return;
    case 'RESPOND_REQUEST': {
      const v = a.value as GameState['release'];
      if (!['acknowledged', 'deferred', 'delegated'].includes(v)) return '!Unknown response.';
      s.release = v;
      const ev = s.events.find((e) => e.id === 'EV-DANIEL-REQ');
      if (ev) ev.status = v as GameEvent['status'];
      inspect(s, 'daniel.talk', by);
      A(v === 'acknowledged' ? 'Told Daniel: "Seen it, I\'ll review straight after this incident."'
        : v === 'deferred' ? 'Told Daniel the release waits until the incident is contained.'
        : 'Delegated Daniel\'s release review to the web lead on call.');
      return;
    }

    // ── employee verification
    case 'ANSWER_CALLBACK': {
      if (s.phone.ringing !== 'callback' || !s.callback) return '!Nobody is calling.';
      const ans = a.value as 'me' | 'not-me' | 'unsure';
      s.callback.answer = ans;
      s.callback.answeredAt = s.clock;
      s.phone.ringing = 'none';
      s.phone.offHook = false;
      s.phone.transcript = undefined;
      discover(s, 'E-CALLBACK', 'trainee');
      A(`Answered IT's callback: ${ans === 'me' ? '"Yes, that was me on my iPhone."' : ans === 'not-me' ? '"No, that wasn\'t me."' : '"I\'m not sure."'}`);
      return;
    }
    case 'CHECK_SENT':
      if (s.clock < t('16:45:00')) return '!Nothing new in Sent to check yet.';
      inspect(s, 'subject.sent', by);
      s.sentChecked ??= s.clock;
      A(`${subj.first} checked their Sent folder.`);
      return;
    case 'CONFIRM_ACCESS':
      if (!s.employees[s.subject].canWork) return `!${subj.first} still can't work.`;
      s.accessConfirmed = s.clock;
      A(`${subj.first} confirmed they can work again.`, { stamp: 'ACCESS RESTORED' });
      return;

    // ── trainee
    case 'CORRELATE_DEVICE': {
      const dev = a.value ?? '';
      if (dev === subjectAsset(s)) {
        s.correlation = { device: dev, at: s.clock, by };
        discover(s, 'E-CORR-01', by);
        A(`Filtered the audit by ${dev}. Device and account records now line up.`);
      } else {
        s.correlationTries.push(dev);
        A(`Filtered the audit by ${dev}: no payroll-related activity on that device.`);
        return `!No relevant records for ${dev}. Check the asset tag again.`;
      }
      return;
    }
    case 'CALLBACK': {
      if (s.callback) return '!Callback already made.';
      s.callback = { requestedAt: s.clock };
      if (s.mode === 'coop' && s.subject === 'rin') {
        s.phone.ringing = 'callback';
        A('Called Rin back on the directory number (ext. 4431).');
        return 'Rin\'s desk phone is ringing.';
      }
      s.callback.answer = 'me';
      s.callback.answeredAt = s.clock;
      discover(s, 'E-CALLBACK', by);
      A(`Called ${subj.first} back on the directory number and asked about the 16:41 sign-in.`);
      return;
    }
    case 'ISOLATE_PORT': {
      const asset = a.target ?? '';
      if (!(asset in s.ports)) return '!That port is locked.';
      if (s.ports[asset] === 'isolated') return;
      s.ports[asset] = 'isolated';
      const isSubject = asset === subjectAsset(s);
      if (isSubject && !knownOrPinned(s, 'E-EDR-01')) s.unsupported.push(`Isolated ${asset} before reading its endpoint record`);
      const needless = !isSubject || !isB(s);
      A(`Isolated port ${portOf(asset)} (${asset}).${needless ? ' Nothing in the evidence required this.' : ''}`, { disruption: needless, stamp: `ISOLATED ${asset}` });
      return;
    }
    case 'RECONNECT_PORT': {
      const asset = a.target ?? '';
      if (s.ports[asset] !== 'isolated') return;
      s.ports[asset] = 'online';
      if (asset !== subjectAsset(s) || !isB(s)) s.corrections.push(asset);
      A(`Reconnected port ${portOf(asset)} (${asset}).`, { stamp: `RECONNECTED ${asset}` });
      return;
    }
    case 'ISOLATE_SEGMENT':
      if (s.segment === 'isolated') return;
      s.segment = 'isolated';
      s.unsupported.push('Isolated the whole FLOOR-3 uplink');
      A('Pulled the FLOOR-3 uplink. Every desk and the backup route went offline.', { disruption: true, stamp: 'FLOOR-3 DOWN' });
      return;
    case 'RESTORE_SEGMENT':
      if (s.segment === 'online') return;
      s.segment = 'online';
      s.corrections.push('FLOOR-3');
      A('Restored the FLOOR-3 uplink.', { stamp: 'FLOOR-3 UP' });
      return;
    case 'VERIFY_SPARE':
      s.spare.verified = true;
      discover(s, 'E-SPARE-01', by);
      A('Ran the health check on spare UA-1190: gold image, hash matches, agent healthy.', { stamp: 'SPARE VERIFIED' });
      return;
    case 'MOVE_TO_SPARE': {
      if (!s.spare.verified) return '!Check the spare is clean first. Moving someone onto an unverified machine is not recovery.';
      const who = a.target ?? s.subject;
      s.employees[who].location = 'spare';
      s.employees[who].activity = 'Working at the spare';
      s.spare.occupiedBy = who;
      A(`Moved ${who === 'amina' ? 'Amina' : who === 'rin' ? 'Rin' : 'Daniel'} to the verified spare.`, { stamp: 'MOVED TO SPARE' });
      return;
    }
    case 'PURGE_LURE':
      if (s.lurePurged) return;
      s.lurePurged = true;
      s.purgedAt = s.clock;
      A('Reported the scam email and purged it from all 7 Finance inboxes.', { stamp: 'LURE PURGED' });
      return;
    case 'REVOKE_SESSIONS':
      s.account.sessionsRevoked = true;
      s.account.revokedAt = s.clock;
      s.account.attackerActive = false;
      if (!knownOrPinned(s, 'E-SIGNIN-01')) s.unsupported.push('Revoked sessions before reading the sign-in record');
      A(`Revoked all sessions for ${subj.user}.${isB(s) ? '' : ' Nothing in the evidence required this; they had to sign in again.'}`, { stamp: 'SESSIONS REVOKED', disruption: !isB(s) });
      return;
    case 'REMOVE_AUTH_METHOD':
      if (!isB(s)) return '!No unrecognised sign-in methods on this account.';
      if (s.clock < t('16:46:00')) return '!The method list is still syncing. Try again shortly.';
      if (s.account.authMethodRemoved) return;
      s.account.authMethodRemoved = true;
      if (s.account.attackerReturned) s.account.attackerActive = false;
      A('Removed authenticator "SM-A155F".', { stamp: 'METHOD REMOVED' });
      return;
    case 'RESET_PASSWORD':
      s.account.passwordReset = true;
      A(`Reset the password for ${subj.user} and gave them a temporary one in person.`, { disruption: !isB(s) });
      return;
    case 'DISABLE_ACCOUNT':
      s.account.disabled = true;
      s.account.attackerActive = false;
      A(`Disabled ${subj.user}. ${subj.first} is locked out too.`, { disruption: true, stamp: 'ACCOUNT DISABLED' });
      return;
    case 'ENABLE_ACCOUNT':
      if (!s.account.disabled) return;
      s.account.disabled = false;
      s.corrections.push('account');
      A(`Re-enabled ${subj.user}.`);
      return;
    case 'ANSWER': {
      // A coach question: only the first answer to each one counts, so retries teach without hiding the miss.
      const id = a.target ?? '';
      if (!id) return;
      const prev = (s.answers ??= []).find((x) => x.id === id);
      // The first answer is the one that counts; a later right answer only marks the question solved.
      if (prev) { if (a.value === 'right') prev.solved = true; return; }
      s.answers.push({ id, ok: a.value === 'right', at: s.clock, solved: a.value === 'right' });
      return;
    }
    case 'IDENTIFY': {
      if (s.identified) return;
      const who = a.target ?? '';
      const src = String(a.value ?? '');
      if (who === s.subject && src === 'payroll-email') {
        s.identified = { who, source: src, at: s.clock };
        A(`Identified the source: ${subj.first} opened the payroll scam email from merbau-payrol1.example on ${subj.asset}.`);
        return;
      }
      s.identifyMisses += 1;
      if (who !== s.subject) return '!The interviews and records do not support that person. Who says the file vanished after they opened it? Mail records show who extracted the attachment.';
      return '!Right person, wrong source. Check the delivery record: what landed in seven Finance inboxes at 16:31?';
    }
    case 'ASSESS': {
      const k = a.target as keyof GameState['assessments'];
      if (!(k in s.assessments)) return '!Unknown finding.';
      s.assessments[k] = a.value as GameState['assessments'][typeof k];
      s.assessedAt = s.clock;
      A(`Recorded finding: ${k} = ${a.value}.`);
      return;
    }
    case 'PRESERVE_EVIDENCE': {
      if (a.target && a.target !== subjectAsset(s)) return `!Nothing on ${a.target} relates to this case.`;
      if (s.evidencePreservedAt !== undefined) return;
      s.evidencePreservedAt = s.clock;
      const before = s.ports[subjectAsset(s)] === 'online';
      A(`Collected a triage package from ${subjectAsset(s)}: running processes, network connections, browser artefacts, agent log. Hash recorded.${before ? '' : ' (The PC was already isolated; volatile network state was lost.)'}`, { stamp: 'EVIDENCE PRESERVED' });
      return;
    }
    case 'REMOVE_INBOX_RULE':
      if (!isB(s)) return '!No inbox rules were changed on this account.';
      if (!known(s, 'E-AUDIT-01')) return '!Read the mailbox audit first. You need to know which rule to remove.';
      if (s.inboxRuleRemoved) return;
      s.inboxRuleRemoved = true;
      A('Removed hidden inbox rule "RSS" and restored 9 hidden replies to the inbox.', { stamp: 'RULE REMOVED' });
      return;
    case 'CLOSE_CASE':
      if (s.stage !== 'stage2') return '!Nothing to close.';
      closeCase(s, `Case filed by the IT trainee at ${fmt(s.clock)}.`);
      return;
  }
}

const portOf = (asset: string) => S.assets.find((x) => x.id === asset)?.port ?? '?';

/** Reveal records at a source that exist now. */
function inspect(s: GameState, src: SourceId, by: Actor): string[] {
  s.inspected[src] ??= [];
  if (!s.inspected[src]!.includes(by)) s.inspected[src]!.push(by);
  const found: string[] = [];
  for (const ev of S.evidence) {
    if (ev.source !== src) continue;
    if (!available(s, ev)) continue;
    if (by !== 'solo' && !ev.roles.includes(by as Role)) continue;
    if (!known(s, ev.id, by)) { discover(s, ev.id, by); found.push(ev.id); }
  }
  return found;
}

function available(s: GameState, ev: Evidence): boolean {
  if (s.stage === 'stage1') return false;
  if (ev.variants && !ev.variants.includes(s.variant)) return false;
  if (ev.availableAt !== undefined && s.clock < shifted(s, ev.availableAt, ev.id)) return false;
  if (ev.requiresCorrelation && s.correlation?.device !== subjectAsset(s)) return false;
  if (ev.dynamic === 'callback' && !s.callback?.answer) return false;
  if (ev.id === 'E-MEMORY' && s.subject !== 'rin') return false;
  return true;
}

// ───────────────────────────────── dynamic evidence

function resolveBody(s: GameState, ev: Evidence): EvidenceBody {
  if (ev.dynamic) return fillBody(dynamicBody(s, ev.dynamic), s);
  const b = ev.body[s.variant] ?? ev.body.common;
  return fillBody(b!, s);
}

const FACT_TEXT = new Map(S.REPORT_FACTS.map((f) => [f.id, f.text]));

function dynamicBody(s: GameState, kind: NonNullable<Evidence['dynamic']>): EvidenceBody {
  const L = s.stage1;
  const subj = subjectVars(s);
  if (kind === 'employeeReport') {
    const lines: string[] = [];
    if (L.reported) {
      lines.push(`${fmt(L.reportedAt!, false)}  REPORT via Mail · rin.hassan · "Updated December payroll schedule"`);
      for (const f of L.reportFacts) lines.push(`          · ${FACT_TEXT.get(f)}`);
      if (L.reportNote) lines.push(`          note: "${L.reportNote}"`);
      if (!L.reportFacts.length) lines.push('          (no details given)');
    }
    lines.push('16:42  PHONE · helpdesk line: "A payroll attachment did something weird and the file disappeared."');
    lines.push('          (caller hung up before giving a name)');
    return {
      lines,
      establishes: ['Staff received the scam email, and someone in Finance says they opened it.'],
      doesNotEstablish: ['Who opened it: interview the staff and check Mail records.', 'Whether the file ran. Reports describe what people saw, not what the system did.'],
      pinSummary: 'Someone in Finance opened the payroll attachment; the file vanished. No name given.',
      plain: 'Reports are where most incidents start. Treat them as leads to verify.',
    };
  }
  if (kind === 'openers') {
    const rows = [
      ['amina.rahman', s.subject === 'amina' ? 'opened 16:38 · attachment extracted 16:39' : L.reported ? 'not opened · scam email purged from view' : 'not opened'],
      ['rin.hassan', L.opened ? `opened ${fmt(L.openedAt ?? t('16:39:12'), false)} · attachment extracted` : L.reported ? `reported as phishing ${fmt(L.reportedAt!, false)}` : 'not opened'],
      ['tan.huimin', 'not opened'], ['faris.ismail', 'not opened'], ['nurul.aziz', 'not opened'], ['kavin.raj', 'deleted unread 16:33'], ['payroll-shared', 'not opened'],
    ];
    return {
      lines: rows.map(([u, st]) => `${u.padEnd(16)} ${st}`),
      establishes: [`Only ${subj.first}'s mailbox shows the attachment extracted.`],
      doesNotEstablish: ['Whether the extracted file ran.'],
      pinSummary: `Only ${subj.first} extracted the attachment. Six others did not.`,
    };
  }
  if (kind === 'subjectTestimony') {
    if (s.subject === 'amina') {
      return isB(s)
        ? {
            lines: ['"I opened it around 4:38. A window asked me to re-verify my Merbau login, so I did. Then the file vanished."', '"I only use this PC and my iPhone. At 4:41 I checked the payroll calendar on the phone."', '"I didn\'t send anything to Hui Min except the claims form at 4:29."'],
            establishes: ['Amina saw a "re-verify" window and typed her password.', 'Her own devices are this PC and an iPhone.'],
            doesNotEstablish: ['What any other session did. Check the audit.'],
            pinSummary: 'Amina: typed password into "re-verify"; only uses her PC + iPhone.',
          }
        : {
            lines: ['"I opened it around 4:38 and a message said it was blocked. Then the file vanished."', '"At 4:41 I checked the payroll calendar on my iPhone at the café downstairs."', '"The only thing I sent Hui Min was the claims form at 4:29."'],
            establishes: ['Amina saw a "blocked" message.', 'She confirms a phone sign-in at 16:41.'],
            doesNotEstablish: ['Testimony alone doesn\'t prove nothing ran. That is the endpoint record.'],
            pinSummary: 'Amina: saw "blocked"; 16:41 iPhone sign-in was her.',
          };
    }
    const lines = [`"I opened Dec_Payroll_Update.zip at about ${fmt(L.openedAt ?? t('16:39:12'), false)}."`];
    if (L.reverifyShown) lines.push(L.typedPassword ? '"A window asked me to re-verify my login and I typed my password."' : '"A window asked me to re-verify my login. I closed it without typing."');
    else lines.push('"A message said Merbau security blocked it."');
    lines.push('"Then the file was gone."', '"At 4:41 I checked the payroll calendar on my iPhone. I haven\'t used any other computer."');
    return {
      lines,
      establishes: ['Rin opened the attachment and describes what they saw.'],
      doesNotEstablish: ['What the system did. Check the endpoint record.'],
      pinSummary: `Rin: opened it ~16:39${L.reverifyShown ? ', saw a re-verify window' : ', saw "blocked"'}; 16:41 iPhone was them.`,
    };
  }
  // callback
  const ans = s.callback?.answer;
  return {
    lines: [
      `${fmt(s.callback?.requestedAt ?? s.clock, false)}  Called ${subj.first} on the staff-directory number (not a number from any message).`,
      'Q: "There was a sign-in at 16:41. Was that you, and on what device?"',
      ans === 'me' ? 'A: "Yes, my iPhone. I was checking the payroll calendar. No other computer."'
        : ans === 'not-me' ? 'A: "No, that wasn\'t me."' : 'A: "I\'m not sure."',
    ],
    establishes: ans === 'me' ? [`${subj.first} confirms an iPhone sign-in at 16:41 through a trusted channel.`] : ['The employee could not confirm the sign-in.'],
    doesNotEstablish: ['They can only vouch for devices they know about. Compare the device in the sign-in log.'],
    pinSummary: ans === 'me' ? `Callback: ${subj.first} confirms 16:41 sign-in was their iPhone.` : `Callback: ${subj.first} did not confirm the 16:41 sign-in.`,
    plain: 'A callback uses a number you already trust, so the attacker cannot answer it.',
  };
}

// ───────────────────────────────── chain of events (how it became a thing)

export function chain(s: GameState, by?: Actor): ChainLink[] {
  const k = (id: string) => knownOrPinned(s, id, by && by !== 'solo' ? by : undefined) || (by === 'solo' && known(s, id));
  const b = isB(s);
  const L = (id: string, label: string, est: boolean, ruled: boolean, src: string): ChainLink => ({
    id, label, state: est ? 'established' : ruled ? 'ruled-out' : 'unknown', by: est || ruled ? src : undefined,
  });
  const subj = subjectVars(s).first;
  return [
    L('delivered', 'Scam email delivered', k('E-MAIL-01'), false, 'delivery record'),
    L('opened', s.identified || k('E-MAIL-02') || k('E-TALK-SUBJECT') ? `Opened by ${subj}` : 'Opened by someone', !!s.identified || k('E-MAIL-02') || k('E-TALK-SUBJECT'), false, 'interviews / mail'),
    L('ran', 'Script ran', b && k('E-EDR-01'), !b && k('E-EDR-01'), 'endpoint agent'),
    L('token', 'Session token stolen', b && k('E-CORR-01'), !b && k('E-CORR-01'), 'device correlation'),
    L('session', 'Attacker session', b && k('E-SIGNIN-01') && (k('E-CORR-01') || k('E-AUTH-01') || k('E-AUDIT-01')), !b && k('E-SIGNIN-01') && k('E-CALLBACK'), 'sign-ins + correlation'),
    L('persist', 'New sign-in method', b && k('E-AUTH-01'), !b && k('E-AUTH-01'), 'sign-in methods'),
    L('mailbox', 'Mailbox misused', b && k('E-AUDIT-01'), !b && k('E-AUDIT-01'), 'mailbox audit'),
    L('outbound', 'Phish sent onward', b && (k('E-TRACE-01') || k('E-AUDIT-01')), !b && (k('E-TRACE-01') || k('E-SENT')), 'message trace'),
  ];
}

// ───────────────────────────────── client view (role filtered)

export function viewFor(s: GameState, actor: Actor): ClientView {
  const solo = actor === 'solo';
  const steps_ = steps(s);
  const cur = currentStep(s);
  const visible = (vis: GameEvent['visibility']) => solo || vis === 'public' || vis === actor;
  const evidence = Object.entries(s.discovered)
    .filter(([, who]) => who[actor] !== undefined)
    .map(([id, who]) => {
      const ev = EVIDENCE.get(id)!;
      return { id, title: fill(ev.title, s), kind: ev.kind, source: ev.source, at: who[actor]!, body: resolveBody(s, ev) };
    })
    .sort((x, y) => x.at - y.at);
  const pending = S.evidence
    .filter((ev) => (s.inspected[ev.source] ?? []).includes(actor) && ev.availableAt !== undefined && s.clock < shifted(s, ev.availableAt, ev.id) && (solo || ev.roles.includes(actor as Role)))
    .map((ev) => ({ id: ev.id, title: fill(ev.title, s), source: ev.source, availableAt: shifted(s, ev.availableAt!, ev.id) }));
  const showTruth = s.stage === 'debrief';
  const roleStep = cur && (solo || cur.role === 'both' || cur.role === actor) ? cur : cur;
  return {
    role: actor,
    difficulty: s.difficulty,
    evidencePreservedAt: s.evidencePreservedAt,
    inboxRuleRemoved: s.inboxRuleRemoved,
    identified: s.identified,
    identifyMisses: s.identifyMisses,
    interviewed: s.interviewed,
    answers: s.answers ?? [],
    inboxRuleVisible: (solo || actor === 'trainee') && isB(s) && known(s, 'E-AUDIT-01'),
    mode: s.mode,
    stage: s.stage,
    subject: s.subject,
    subjectInfo: subjectVars(s),
    clock: s.clock,
    running: isRunning(s),
    revision: s.revision,
    guided: s.guided,
    tutorial: {
      ...s.tutorial,
      total: steps_.length,
      current: roleStep ? { ...roleStep, title: fill(roleStep.title, s), task: fill(roleStep.task, s), hints: roleStep.hints.map((h) => fill(h, s)) as [string, string, string] } : undefined,
      hint: roleStep && s.tutorial.hintLevel > 0 ? fill(roleStep.hints[s.tutorial.hintLevel - 1], s) : s.tutorial.hintLevel > 0 ? freeHint(s, actor) : undefined,
    },
    phone: s.phone,
    stage1: s.stage1,
    evidence,
    pending,
    correlation: s.correlation,
    callback: s.callback,
    sentChecked: s.sentChecked,
    accessConfirmed: s.accessConfirmed,
    chain: chain(s, actor),
    pins: s.pins,
    ports: s.ports,
    segment: s.segment,
    backup: s.backup,
    account: {
      sessionsRevoked: s.account.sessionsRevoked,
      revokedAt: s.account.revokedAt,
      authMethodRemoved: s.account.authMethodRemoved,
      passwordReset: s.account.passwordReset,
      disabled: s.account.disabled,
      unknownMethodVisible: (solo || actor === 'trainee') && isB(s) && s.clock >= t('16:46:00') && !s.account.authMethodRemoved,
    },
    lurePurged: s.lurePurged,
    spare: s.spare,
    employees: s.employees,
    assessments: s.assessments,
    events: s.events.filter((e) => visible(e.visibility)),
    history: s.history,
    payroll: s.payroll,
    release: s.release,
    debrief: showTruth ? buildDebrief(s) : undefined,
    variant: showTruth ? s.variant : undefined,
  };
}

/** Free-play hints: first point at evidence, later explain the reasoning. */
function freeHint(s: GameState, actor: Actor): string {
  const k = (id: string) => knownOrPinned(s, id);
  const lvl = s.tutorial.hintLevel;
  const subj = subjectVars(s);
  if (s.stage === 'stage1') {
    return ['Look closely at who sent the newest email.', 'You can check an unexpected request by calling the Payroll Office from the directory.', 'Suspicious, or already clicked? Report it with what you saw. Fast reporting matters most.'][lvl - 1];
  }
  if (actor === 'employee') {
    return [`Go to ${subj.first} and get the story, or check your own memory.`, "Read the asset tag on the affected PC to your teammate.", 'Answer callbacks, check Sent, and confirm access once you are moved.'][lvl - 1];
  }
  const todo: Array<[boolean, string, string, string]> = [
    [k('E-EDR-01'), 'Nobody has checked what happened on the PC yet.', `The endpoint record is on ${subj.asset}.`, 'Delivery is not execution. The endpoint record says whether the file ran.'],
    [k('E-SIGNIN-01'), 'There is a risky sign-in alert you have not opened.', 'Open Identity at the security desk.', 'A risk flag means unusual, not malicious. Compare the device, then verify by callback.'],
    [!!s.callback, 'Has anyone confirmed the sign-in with the person?', 'Use the Callback button in Identity. It dials the directory number.', 'Trusted channels: numbers you already have, not ones in a message.'],
    [k('E-TRACE-01'), 'Hui Min asked whether a message was real.', 'Open Trace at the security desk.', 'Check where the message came from: their PC, or another session?'],
    [k('E-AUDIT-01'), 'Audit records arrive with a delay.', 'Reopen Audit after 16:47:30.', 'The audit shows what any session did inside the mailbox.'],
    [s.lurePurged, 'Six other people still have the scam email in their inbox.', 'Purge it from the Mail tab.', 'Removing the scam email stops the next person from opening it.'],
  ];
  const next = todo.find((x) => !x[0]);
  if (!next) return ['Check whether everyone can work.', 'Is the backup still running? Is Daniel waiting?', 'When your findings match the evidence, file the case.'][lvl - 1];
  return next[lvl] as string;
}

// ───────────────────────────────── debrief

const grade = (n: number) => (n >= 85 ? 'Strong' : n >= 65 ? 'Sound' : n >= 40 ? 'Partial' : 'Needs work');
const sum = (lines: ScoreLine[]) => Math.max(0, Math.min(100, Math.round(lines.reduce((a, l) => a + l.points, 0))));

export function buildDebrief(s: GameState): Debrief {
  const L = s.stage1;
  const b = isB(s);
  const subj = subjectVars(s);
  const k = (id: string) => known(s, id);
  const truth = S.TRUTH_TEXT[s.variant];
  const T = S.TRUTH[s.variant];

  // Employee reporting (Stage 1)
  const ft = factTruth(s);
  const trueFacts = Object.entries(ft).filter(([, v]) => v).map(([id]) => id);
  const correctPicked = L.reportFacts.filter((f) => ft[f]).length;
  const wrongPicked = L.reportFacts.filter((f) => !ft[f]).length;
  const emp: ScoreLine[] = [];
  if ((L.ignored && !L.reported && !L.claimsSent) || L.simulated) {
    emp.push({ label: 'First-day stage skipped', points: 0, max: 100, note: 'Play it from the start to practise reporting.' });
  } else {
    emp.push({ label: 'Noticed the lookalike sender', points: L.viewedSender ? 15 : 0, max: 15 });
    emp.push({ label: 'Verified through an approved channel', points: L.calledDirectory ? 20 : 0, max: 20, note: L.calledDirectory ? 'Called the Payroll Office from the directory.' : undefined });
    if (L.calledNumberInEmail || L.repliedToSender) emp.push({ label: 'Used the sender\'s own channel to "verify"', points: -10 * (+L.calledNumberInEmail + +L.repliedToSender), max: 0, note: 'A number or reply inside the message reaches the sender.' });
    emp.push({ label: L.opened ? 'Opened the attachment' : 'Did not open the attachment', points: L.opened ? 0 : 20, max: 20 });
    if (L.typedPassword) emp.push({ label: 'Typed a password into a pop-up', points: -10, max: 0 });
    emp.push({ label: 'Reported it', points: L.reported ? 25 : 0, max: 25, note: L.reported ? `At ${fmt(L.reportedAt!, false)}.` : 'Nobody reported it. The first IT heard was a person at the desk.' });
    if (L.opened && L.reported) emp.push({ label: 'Reported promptly after a mistake', points: L.actionsBeforeReport <= 2 ? 15 : 5, max: 15, note: L.actionsBeforeReport <= 2 ? 'Fast, honest reporting limits the damage. That is the right instinct.' : 'You reported, but after a few other actions. Report first.' });
    const quality = trueFacts.length ? Math.max(0, (20 * correctPicked) / trueFacts.length - 5 * wrongPicked) : 0;
    emp.push({ label: 'Report included useful, accurate facts', points: L.reported ? Math.round(quality) : 0, max: 20, note: L.reported ? `${correctPicked} of ${trueFacts.length} true details${wrongPicked ? `, ${wrongPicked} inaccurate` : ''}.` : undefined });
  }
  const empScore = sum(emp);

  const iso = s.ports[subjectAsset(s)] === 'isolated';
  const isoAt = s.history.find((h) => h.actionType === 'ISOLATE_PORT' && h.text.includes(subjectAsset(s)))?.at;
  // Investigation
  const keys = S.KEY_EVIDENCE[s.variant];
  const foundKeys = keys.filter(k);
  const inv: ScoreLine[] = [
    { label: 'Key records found', points: Math.round((50 * foundKeys.length) / keys.length), max: 50, note: `${foundKeys.length} of ${keys.length}` },
    { label: 'Endpoint finding matches evidence', points: s.assessments.endpoint === T.endpoint ? 10 : 0, max: 10 },
    { label: 'Account finding matches evidence', points: s.assessments.account === T.account ? 10 : s.assessments.account === 'verifying' ? 5 : 0, max: 10, note: s.assessments.account === 'verifying' ? 'Left as "suspected, still verifying": partial credit.' : undefined },
    { label: 'Outbound message origin identified', points: s.assessments.outbound === T.outbound ? 10 : 0, max: 10 },
    { label: 'Shared findings on the timeline', points: Math.min(5, s.pins.length * 2), max: 5 },
    { label: 'Preserved evidence before changing the PC', points: s.evidencePreservedAt !== undefined && (isoAt === undefined || s.evidencePreservedAt <= isoAt) ? 5 : 0, max: 5, note: s.evidencePreservedAt === undefined ? 'A triage package keeps volatile evidence (connections, processes) that isolation or a reboot can lose.' : undefined },
    { label: 'Linked the device to the account', points: s.correlation ? (s.correlationTries.length <= 1 ? 10 : 5) : 0, max: 10, note: s.correlationTries.length ? `Wrong device tried first: ${s.correlationTries.join(', ')}.` : undefined },
  ];
  if (s.unsupported.length) inv.push({ label: 'Actions ahead of the evidence', points: -Math.min(20, 5 * s.unsupported.length), max: 0, note: s.unsupported.join('; ') });

  // Containment
  const con: ScoreLine[] = b
    ? [
        { label: `Endpoint ${subj.asset} contained`, points: iso ? (isoAt !== undefined && isoAt <= t('16:52:00') ? 25 : 15) : s.segment === 'isolated' ? 15 : 0, max: 25, note: !iso && s.segment === 'isolated' ? 'Contained by pulling the whole floor: works, but far too broad.' : undefined },
        { label: 'Attacker sessions revoked', points: s.account.sessionsRevoked ? (s.account.revokedAt! <= t('16:50:00') ? 20 : 12) : s.account.disabled ? 12 : 0, max: 20 },
        { label: 'Attacker sign-in method removed', points: s.account.authMethodRemoved ? 20 : 0, max: 20 },
        { label: 'Password reset', points: s.account.passwordReset ? 5 : 0, max: 5 },
        { label: 'Hidden inbox rule removed', points: s.inboxRuleRemoved ? 10 : 0, max: 10, note: s.inboxRuleRemoved ? undefined : 'Rule "RSS" kept hiding replies about payroll from the account owner.' },
        { label: 'Scam email purged from other inboxes', points: s.lurePurged ? 10 : 0, max: 10 },
        { label: 'Outbound phish traced', points: k('E-TRACE-01') ? 10 : 0, max: 10 },
      ]
    : [
        { label: 'Scam email purged from other inboxes', points: s.lurePurged ? 40 : 0, max: 40 },
        { label: 'Checked who else opened it', points: k('E-MAIL-02') ? 20 : 0, max: 20 },
        { label: 'Verified the flagged sign-in by callback', points: s.callback?.answer === 'me' ? 20 : 0, max: 20 },
        { label: "Verified Hui Min's message", points: k('E-TRACE-01') || k('E-SENT') ? 20 : 0, max: 20 },
      ];
  if (s.account.attackerReturned) con.push({ label: 'Attacker came back with their authenticator', points: -10, max: 0 });

  // Continuity
  const e = s.employees;
  const subjBlocked = e[s.subject].workBlockedSeconds;
  const cont: ScoreLine[] = [{ label: 'Starting point', points: 100, max: 100 }];
  if (s.payroll === 'missed') cont.push({ label: 'Payroll missed the 17:00 cut-off', points: -35, max: 0 });
  if (!b && (iso || s.history.some((h) => h.actionType === 'ISOLATE_PORT' && h.text.includes(subjectAsset(s))))) cont.push({ label: `Isolated ${subj.asset} although the file was blocked`, points: -15, max: 0 });
  if (subjBlocked > 180) cont.push({ label: `${subj.first} waited without a working PC`, points: -Math.min(20, Math.round((subjBlocked - 180) / 30)), max: 0, note: `${Math.round(subjBlocked / 60)} game minutes.` });
  const bystanders = S.SWITCHABLE.filter((a) => a !== subjectAsset(s) && a !== 'UA-1190' && s.history.some((h) => h.actionType === 'ISOLATE_PORT' && h.text.includes(a)));
  for (const a of bystanders) cont.push({ label: `Isolated the wrong PC (${a})`, points: -10, max: 0, note: s.corrections.includes(a) ? 'Corrected after checking. Credit for recovering.' : 'Never reconnected.' });
  if (e.daniel.workBlockedSeconds > 0) cont.push({ label: "Daniel's release build interrupted", points: -10, max: 0 });
  if (s.history.some((h) => h.actionType === 'ISOLATE_SEGMENT')) cont.push({ label: 'Whole floor taken offline', points: -15, max: 0 });
  if (s.history.some((h) => h.text.startsWith('Backup BKP-FRI-1644 paused'))) cont.push({ label: 'Backup paused', points: -15, max: 0 });
  if (s.account.disabled || s.history.some((h) => h.actionType === 'DISABLE_ACCOUNT')) cont.push({ label: `${subj.first}'s account disabled`, points: b ? -5 : -15, max: 0 });
  if (!b && s.account.sessionsRevoked) cont.push({ label: 'Revoked sessions without evidence of misuse', points: -5, max: 0 });
  if (!b && s.account.passwordReset) cont.push({ label: 'Forced a password reset without evidence of misuse', points: -5, max: 0 });
  if (s.release === 'waiting') cont.push({ label: "Daniel's request never answered", points: -5, max: 0 });

  const evidenceTime = (id: string) => {
    const ev = EVIDENCE.get(id)!;
    return ev.availableAt ?? S.START;
  };
  const why: Record<string, string> = {
    'E-REPORT-01': 'Where the case began: what a person saw and did.',
    'E-MAIL-01': 'Shows where the scam email came from: a lookalike domain.',
    'E-MAIL-02': 'Shows who else was exposed.',
    'E-EDR-01': b ? 'Proved the file ran. Execution, not just delivery.' : 'Proved the file was blocked before it ran.',
    'E-SIGNIN-01': b ? 'Showed a second, unregistered device.' : 'Showed the flagged sign-in was a registered phone.',
    'E-CALLBACK': 'Confirmed the sign-in through a trusted channel.',
    'E-AUTH-01': b ? 'Revealed the attacker\'s way back in.' : 'Ruled out a hidden way back in.',
    'E-AUDIT-01': b ? 'Showed what the attacker did in the mailbox.' : 'Showed only expected mailbox activity.',
    'E-TRACE-01': b ? 'Proved the 16:45 message came from the attacker session.' : "Proved Hui Min's message was genuine.",
    'E-CORR-01': 'Linked the PC to the account.',
  };

  const established: Debrief['established'] = [
    { claim: 'A payroll scam email from a lookalike domain reached Finance', status: k('E-MAIL-01') ? 'supported' : 'open', basis: k('E-MAIL-01') ? 'Delivery record' : 'Delivery record not read' },
    { claim: b ? `The attachment ran on ${subj.asset}` : `The attachment was blocked on ${subj.asset}`, status: k('E-EDR-01') ? 'supported' : 'open', basis: k('E-EDR-01') ? 'Endpoint agent record' : 'Endpoint record not read' },
    {
      claim: b ? `${subj.user} was used by an attacker session (S-7Q2)` : `${subj.user} was used only by ${subj.first}`,
      status: b ? (k('E-AUDIT-01') || k('E-CORR-01') ? 'supported' : s.assessments.account === 'verifying' ? 'open' : k('E-SIGNIN-01') ? 'open' : 'open')
        : (k('E-CALLBACK') && k('E-SIGNIN-01')) || k('E-AUDIT-01') ? 'supported' : 'open',
      basis: b ? (k('E-AUDIT-01') ? 'Mailbox audit' : k('E-CORR-01') ? 'Device correlation' : 'A sign-in flag alone is not enough') : k('E-CALLBACK') ? 'Sign-in record + callback' : k('E-AUDIT-01') ? 'Mailbox audit' : 'Not verified with the person',
    },
    { claim: b ? "Hui Min's 16:45 message came from the attacker" : "Hui Min's message was the genuine claims form", status: k('E-TRACE-01') || k('E-SENT') ? 'supported' : 'open', basis: k('E-TRACE-01') ? 'Message trace' : k('E-SENT') ? 'Sent folder check' : 'Not traced' },
  ];
  // mark contradicted findings
  if (s.assessments.endpoint !== 'unknown' && s.assessments.endpoint !== T.endpoint) established.push({ claim: `Team recorded endpoint = ${s.assessments.endpoint}`, status: 'unsupported', basis: 'The endpoint record says otherwise' });
  if (!['unknown', 'verifying'].includes(s.assessments.account) && s.assessments.account !== T.account) established.push({ claim: `Team recorded account = ${s.assessments.account}`, status: 'unsupported', basis: 'Sign-in, callback and audit records say otherwise' });

  const contained: string[] = [];
  if (iso) contained.push(`${subj.asset} isolated at port ${subj.port}`);
  if (s.account.sessionsRevoked) contained.push(`Sessions for ${subj.user} revoked`);
  if (s.account.authMethodRemoved) contained.push('Attacker authenticator SM-A155F removed');
  if (s.inboxRuleRemoved) contained.push('Hidden inbox rule "RSS" removed');
  if (s.account.passwordReset) contained.push('Password reset');
  if (s.lurePurged) contained.push('Scam email purged from 7 inboxes');
  const disrupted = s.history.filter((h) => h.disruption && h.kind !== 'event' && s.stage1.openedAt !== h.at).map((h) => `${fmt(h.at, false)} ${h.text}`).slice(0, 8);
  const sub = e[s.subject];
  const resumed = sub.canWork
    ? sub.location === 'spare' ? `${subj.first} resumed work on the verified spare.` : `${subj.first} kept working at their own desk.`
    : `${subj.first} could not work when the case closed.`;

  const didWell: string[] = [];
  if (L.reported && L.opened && L.actionsBeforeReport <= 2) didWell.push('Reported quickly and honestly after clicking. That is what limits damage.');
  else if (L.reported && !L.opened) didWell.push('Spotted the scam email and reported it without opening it.');
  if (L.calledDirectory) didWell.push('Verified the request through the staff directory, not the message.');
  if (b && iso && isoAt !== undefined && isoAt < t('16:47:30')) didWell.push('Sound interim decision: contained the confirmed endpoint before the account evidence arrived.');
  if (!b && !iso && s.segment === 'online') didWell.push('Kept payroll running: no isolation the evidence did not justify.');
  if (s.callback?.answer) didWell.push('Used a callback on a trusted number to verify the sign-in.');
  if (s.corrections.length) didWell.push(`Noticed and reversed a mistake (${s.corrections.join(', ')}).`);
  if (b && s.account.authMethodRemoved && s.account.sessionsRevoked) didWell.push('Removed the attacker\'s way back in, not just their current session.');
  if (sub.location === 'spare' && s.spare.verified) didWell.push('Restored work on a machine you had verified first.');

  const improvement =
    (b && s.account.attackerReturned && "Revoking sessions alone let the attacker back in with the authenticator they registered. Remove unrecognised sign-in methods in the same step.") ||
    (bystanders.length && `Check the asset tag before isolating: ${bystanders[0]} isn't ${subj.first}'s PC. Tags UA-1147, UA-1417 and UA-1174 use the same digits.`) ||
    (s.history.some((h) => h.actionType === 'ISOLATE_SEGMENT') && `The FLOOR-3 uplink took down every desk and the backup. Port ${subj.port} alone would have contained ${subj.asset}.`) ||
    (!b && s.history.some((h) => h.actionType === 'ISOLATE_PORT' && h.text.includes(subjectAsset(s))) && 'The endpoint record showed the file was blocked before launch. Isolating the PC interrupted work without reducing risk.') ||
    (b && !iso && `${subj.asset} kept calling 198.51.100.23 after the script ran. Isolating its port earlier would have stopped the password-store theft.`) ||
    (b && s.account.sessionsRevoked && s.account.authMethodRemoved && !s.inboxRuleRemoved && k('E-AUDIT-01') && 'The audit showed inbox rule "RSS" hiding payroll replies. Remove attacker-made rules too, or the owner keeps missing warnings.') ||
    (b && !s.account.sessionsRevoked && 'Session S-7Q2 stayed active and kept sending phishing from the account. Revoke sessions as soon as account misuse is supported.') ||
    (!s.lurePurged && 'Six other people still had the scam email in their inbox. Purge it so nobody else opens it.') ||
    (L.calledNumberInEmail && 'Calling the number inside the email reached the attacker. Use the staff directory.') ||
    (!L.reported && !L.ignored && 'Report suspicious messages, even if you are not sure. IT would rather hear early.') ||
    (s.payroll === 'missed' && 'Payroll missed its cut-off. Move the affected employee to a verified spare sooner.') ||
    (!s.callback && 'Verify a flagged sign-in with the person through a trusted channel before deciding.') ||
    (s.assessments.account === 'verifying' && 'You left the account finding open. That was fine as an interim step, but the audit had landed by close. Update the finding when the evidence arrives.') ||
    'Clean shift. Next time, try the other variant: the same opening with different evidence.';

  return {
    variant: s.variant,
    truthTitle: truth.title,
    truth: truth.lines.map((l) => fill(l, s)),
    uncertain: truth.uncertain,
    clues: keys.map((id) => ({
      id, title: fill(EVIDENCE.get(id)!.title, s), why: why[id] ?? '', availableAt: evidenceTime(id),
      foundAt: s.discovered[id] ? Math.min(...Object.values(s.discovered[id]).map(Number)) : undefined,
      pinned: s.pins.some((p) => p.evidenceId === id),
    })),
    established,
    contained,
    disrupted,
    resumed,
    employee: {
      score: empScore,
      grade: grade(empScore),
      lines: emp,
      summary: L.reported ? (L.opened ? 'Clicked, then reported.' : 'Spotted and reported.') : L.opened ? 'Clicked and did not report.' : 'Did not report.',
    },
    response: {
      investigation: { score: sum(inv), grade: grade(sum(inv)), lines: inv },
      containment: { score: sum(con), grade: grade(sum(con)), lines: con },
      continuity: { score: sum(cont), grade: grade(sum(cont)), lines: cont },
    },
    didWell: didWell.slice(0, 4),
    improvement,
    timeline: s.history.filter((h) => h.kind !== 'rejected'),
  };
}

export const otherVariant = (v: VariantId): VariantId => (v === 'A' ? 'B' : 'A');
