// Signal Room — shared models. The 3D client renders these; it never decides case truth.

/** Employee: reports and verifies. Trainee: authorised IT security trainee. */
export type Role = 'employee' | 'trainee';
export type Actor = Role | 'solo';
export type Mode = 'solo' | 'coop';
export type VariantId = 'A' | 'B';
/** lobby → stage1 (employee first day) → stage2 (response) → debrief */
export type Stage = 'stage1' | 'stage2' | 'debrief';

/** Seconds since midnight, fictional local time. */
export type GameTime = number;

export type EvidenceKind = 'delivery' | 'download' | 'execution' | 'identity' | 'mailbox' | 'outbound' | 'device' | 'testimony' | 'service' | 'context';

export type SourceId =
  | 'sec.queue'
  | 'sec.mail'
  | 'sec.identity'
  | 'sec.audit'
  | 'sec.trace'
  | 'sec.phone'
  | 'subject.pc'
  | 'subject.tag'
  | 'subject.talk'
  | 'subject.sent'
  | 'self.memory'
  | 'daniel.pc'
  | 'daniel.talk'
  | 'spare.pc'
  | 'closet.panel'
  | 'wall.alerts';

export interface EvidenceBody {
  lines: string[];
  establishes: string[];
  doesNotEstablish: string[];
  pinSummary: string;
  /** Plain-language explanation for non-specialists. */
  plain?: string;
}

export interface Evidence {
  id: string;
  title: string;
  kind: EvidenceKind;
  source: SourceId;
  roles: Role[];
  availableAt?: GameTime;
  variants?: VariantId[];
  requiresCorrelation?: boolean;
  /** Body built from game state (reports, testimony). */
  dynamic?: 'employeeReport' | 'openers' | 'subjectTestimony' | 'callback';
  body: Partial<Record<VariantId, EvidenceBody>> & { common?: EvidenceBody };
}

export interface Employee {
  id: string;
  name: string;
  job: string;
  goal: string;
  deskId: string;
  assetId: string;
}

export interface Asset {
  id: string;
  label: string;
  hostname: string;
  owner?: string;
  port: string;
  room: string;
}

export interface Room {
  id: string;
  name: string;
}

export type EventType = 'scheduled' | 'report' | 'consequence';
export type EventVisibility = 'public' | Role;

export interface EventTrigger {
  id: string;
  type: EventType;
  source: string;
  at: GameTime;
  variants?: VariantId[];
  condition?: string;
  affects: string[];
  visibility: EventVisibility;
  evidenceRefs: string[];
  title: string;
  detail: string;
  why: string;
  request?: boolean;
  resolvedWhen?: string;
  waitsForTutorial?: boolean;
  phone?: boolean;
  /** Live events that only appear at this difficulty or above. */
  minDifficulty?: number;
}

export interface GameEvent {
  id: string;
  triggerId: string;
  at: GameTime;
  type: EventType;
  source: string;
  title: string;
  detail: string;
  why: string;
  visibility: EventVisibility;
  affects: string[];
  evidenceRefs: string[];
  request: boolean;
  phone: boolean;
  status: 'open' | 'answered' | 'acknowledged' | 'deferred' | 'delegated' | 'resolved';
}

export interface TutorialStep {
  id: string;
  role: Role | 'both';
  title: string;
  task: string;
  hints: [string, string, string];
  doneWhen: string;
  freezesClock: boolean;
}

export type ActionType =
  // stage 1 (employee)
  | 'TALK'
  | 'PHONE_PICKUP'
  | 'PHONE_HANGUP'
  | 'OPEN_MAIL'
  | 'VIEW_SENDER'
  | 'CALL_DIRECTORY'
  | 'CALL_NUMBER_IN_EMAIL'
  | 'REPLY_TO_SENDER'
  | 'OPEN_ATTACHMENT'
  | 'REVERIFY_SUBMIT'
  | 'REVERIFY_CLOSE'
  | 'UNPLUG_SELF'
  | 'SEND_CLAIMS'
  | 'SUBMIT_REPORT'
  | 'BEGIN_STAGE2'
  // stage 1 (co-op trainee: "Two Desks")
  | 'READ_HANDOVER'
  | 'WELCOME_CALL'
  | 'ACK_PRACTICE'
  // shared
  | 'INSPECT'
  | 'PIN'
  | 'UNPIN'
  | 'HINT'
  | 'TUTORIAL_SKIP'
  | 'RESPOND_REQUEST'
  // employee verification in stage 2
  | 'ANSWER_CALLBACK'
  | 'CHECK_SENT'
  | 'CONFIRM_ACCESS'
  // trainee
  | 'CORRELATE_DEVICE'
  | 'CALLBACK'
  | 'ISOLATE_PORT'
  | 'RECONNECT_PORT'
  | 'ISOLATE_SEGMENT'
  | 'RESTORE_SEGMENT'
  | 'VERIFY_SPARE'
  | 'MOVE_TO_SPARE'
  | 'PURGE_LURE'
  | 'REVOKE_SESSIONS'
  | 'REMOVE_AUTH_METHOD'
  | 'RESET_PASSWORD'
  | 'DISABLE_ACCOUNT'
  | 'ENABLE_ACCOUNT'
  | 'ASSESS'
  | 'PRESERVE_EVIDENCE'
  | 'REMOVE_INBOX_RULE'
  | 'IDENTIFY'
  | 'ANSWER'
  | 'CLOSE_CASE';

export interface Action {
  actionId: string;
  actorId: string;
  role: Actor;
  type: ActionType;
  target?: string;
  value?: string;
  values?: string[];
}

export interface Pin {
  id: string;
  evidenceId: string;
  title: string;
  summary: string;
  by: Actor;
  at: GameTime;
}

export interface HistoryEntry {
  seq: number;
  at: GameTime;
  kind: 'action' | 'event' | 'system' | 'rejected';
  actor?: string;
  role?: Actor;
  actionType?: ActionType;
  text: string;
  disruption?: boolean;
  /** Decision stamp shown permanently on the case timeline. */
  stamp?: string;
}

export type NetState = 'online' | 'isolated';
export type Assessment = 'unknown' | 'blocked' | 'executed' | 'legitimate' | 'compromised' | 'verifying' | 'attacker';

export interface EmployeeState {
  location: 'approach' | 'desk' | 'spare' | 'secdesk';
  activity: string;
  canWork: boolean;
  progress: number;
  workBlockedSeconds: number;
}

/** Everything the employee did in Stage 1. Drives the reporting score and their testimony. */
export interface Stage1Log {
  welcomed: boolean;
  welcomeCall: boolean;
  practiceReported: boolean;
  claimsSent: boolean;
  lureSeenAt?: GameTime;
  viewedSender: boolean;
  calledDirectory: boolean;
  calledNumberInEmail: boolean;
  repliedToSender: boolean;
  opened: boolean;
  openedAt?: GameTime;
  reverifyShown: boolean;
  typedPassword: boolean;
  /** The employee pulled their own network cable after the file ran (Lesson 1, save yourself). */
  unplugged?: boolean;
  /** Trainee-only lessons: the staff part was played out by the story, not by the player. */
  simulated?: boolean;
  reported: boolean;
  reportedAt?: GameTime;
  reportFacts: string[];
  reportNote?: string;
  /** Number of other actions taken between opening and reporting. */
  actionsBeforeReport: number;
  ignored: boolean;
  /** Co-op only: the IT trainee's side of the first day. */
  handoverRead: boolean;
  welcomeCalled: boolean;
  practiceAcked: boolean;
}

/** 1 Guided · 2 Standard · 3 Busy Friday · 4 Under pressure · 5 Unguided. */
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface GameState {
  scenarioId: string;
  difficulty: Difficulty;
  evidencePreservedAt?: GameTime;
  inboxRuleRemoved: boolean;
  /** Who the trainee named as the source, once correct. */
  identified?: { who: string; source: string; at: number };
  identifyMisses: number;
  /** People the trainee has interviewed in Stage 2. */
  interviewed: string[];
  /** Coach questions answered: first try right or not. Shows the learner's reasoning in the debrief. */
  answers: Array<{ id: string; ok: boolean; at: GameTime; solved?: boolean }>;
  variant: VariantId;
  mode: Mode;
  stage: Stage;
  /** Who opened the lure and is the affected employee in Stage 2. */
  subject: 'rin' | 'amina';
  clock: GameTime;
  revision: number;
  guided: boolean;
  /** Hands-on lesson path: every step is something you do in the office, no question cards. */
  hands?: boolean;
  tutorial: { active: boolean; step: number; hintLevel: number; skipped: boolean; steps: 'stage1' | 'coopStage1' | 'solo' | 'coop' | 'hands' | 'none' };
  paused: boolean;
  pauseReason?: string;
  phone: { ringing: 'none' | 'welcome' | 'helpdesk' | 'callback'; offHook: boolean; transcript?: string[] };
  stage1: Stage1Log;
  discovered: Record<string, Partial<Record<Actor, GameTime>>>;
  inspected: Partial<Record<SourceId, Actor[]>>;
  correlation?: { device: string; at: GameTime; by: Actor };
  correlationTries: string[];
  callback?: { requestedAt: GameTime; answer?: 'me' | 'not-me' | 'unsure'; answeredAt?: GameTime };
  sentChecked?: GameTime;
  accessConfirmed?: GameTime;
  pins: Pin[];
  ports: Record<string, NetState>;
  segment: NetState;
  backup: { status: 'scheduled' | 'running' | 'paused' | 'complete'; progress: number };
  account: {
    sessionsRevoked: boolean;
    revokedAt?: GameTime;
    authMethodRemoved: boolean;
    passwordReset: boolean;
    disabled: boolean;
    attackerActive: boolean;
    attackerReturned: boolean;
  };
  lurePurged: boolean;
  purgedAt?: GameTime;
  spare: { verified: boolean; occupiedBy?: string };
  employees: Record<string, EmployeeState>;
  assessments: { endpoint: Assessment; account: Assessment; outbound: Assessment };
  assessedAt?: GameTime;
  events: GameEvent[];
  fired: string[];
  history: HistoryEntry[];
  processed: string[];
  hintsUsed: number;
  unsupported: string[];
  corrections: string[];
  closedAt?: GameTime;
  payroll: 'pending' | 'submitted' | 'missed';
  release: 'waiting' | 'acknowledged' | 'deferred' | 'delegated';
}

export interface ViewEvidence {
  id: string;
  title: string;
  kind: EvidenceKind;
  source: SourceId;
  at: GameTime;
  body: EvidenceBody;
}

export interface ChainLink {
  id: string;
  label: string;
  state: 'unknown' | 'established' | 'ruled-out';
  by?: string;
}

export interface ClientView {
  role: Actor;
  difficulty: Difficulty;
  evidencePreservedAt?: GameTime;
  identified?: { who: string; source: string; at: number };
  identifyMisses: number;
  interviewed: string[];
  answers: Array<{ id: string; ok: boolean; at: GameTime; solved?: boolean }>;
  inboxRuleRemoved: boolean;
  inboxRuleVisible: boolean;
  mode: Mode;
  stage: Stage;
  subject: 'rin' | 'amina';
  subjectInfo: Record<string, string>;
  clock: GameTime;
  running: boolean;
  revision: number;
  guided: boolean;
  tutorial: GameState['tutorial'] & { current?: TutorialStep; hint?: string; total: number };
  phone: GameState['phone'];
  stage1: Stage1Log;
  evidence: ViewEvidence[];
  pending: Array<{ id: string; title: string; source: SourceId; availableAt: GameTime }>;
  correlation?: GameState['correlation'];
  callback?: GameState['callback'];
  sentChecked?: GameTime;
  accessConfirmed?: GameTime;
  chain: ChainLink[];
  pins: Pin[];
  ports: Record<string, NetState>;
  segment: NetState;
  backup: GameState['backup'];
  account: Omit<GameState['account'], 'attackerActive' | 'attackerReturned'> & { unknownMethodVisible: boolean };
  lurePurged: boolean;
  spare: GameState['spare'];
  employees: Record<string, EmployeeState>;
  assessments: GameState['assessments'];
  events: GameEvent[];
  history: HistoryEntry[];
  payroll: GameState['payroll'];
  release: GameState['release'];
  debrief?: Debrief;
  variant?: VariantId;
}

export interface ScoreLine {
  label: string;
  points: number;
  max: number;
  note?: string;
}

export interface Debrief {
  variant: VariantId;
  truthTitle: string;
  truth: string[];
  uncertain: string[];
  clues: Array<{ id: string; title: string; why: string; availableAt: GameTime; foundAt?: GameTime; pinned: boolean }>;
  established: Array<{ claim: string; status: 'supported' | 'unsupported' | 'open'; basis: string }>;
  contained: string[];
  disrupted: string[];
  resumed: string;
  employee: { score: number; grade: string; lines: ScoreLine[]; summary: string };
  response: {
    investigation: { score: number; grade: string; lines: ScoreLine[] };
    containment: { score: number; grade: string; lines: ScoreLine[] };
    continuity: { score: number; grade: string; lines: ScoreLine[] };
  };
  didWell: string[];
  improvement: string;
  timeline: HistoryEntry[];
}
