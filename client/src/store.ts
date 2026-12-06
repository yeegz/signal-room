import { create } from 'zustand';
import { applyAction, createGame, otherVariant, tick, viewFor } from '@shared/engine';
import type { Action, ActionType, Actor, ClientView, Difficulty, GameState, VariantId } from '@shared/types';
import type { NotebookEntry } from '@shared/scenario/riskWalk';
import { net } from './net';
import { sfx } from './audio';
import { recordRun, markLesson } from './lib/progress';

export type Screen = 'title' | 'lobby' | 'game' | 'lab';
export type PanelId =
  | 'mail' | 'console' | 'endpoint' | 'tag' | 'closet' | 'spare' | 'phone' | 'talk' | 'wall' | 'guide'
  | 'binder' | 'rack' | 'screen' | 'coffee' | 'poster' | 'release' | 'desktop';

export interface Settings {
  reducedMotion: boolean;
  captions: boolean;
  clean: boolean;
  quality: 'high' | 'low';
  sensitivity: number;
  textScale: number;
}

export interface Toast { id: number; text: string; kind: 'info' | 'good' | 'warn' | 'bad' }

export interface Lobby {
  code: string;
  round: number;
  started: boolean;
  finished: boolean;
  soloContinued: boolean;
  paused: boolean;
  pauseReason?: string;
  players: Array<{ name: string; role: 'employee' | 'trainee'; connected: boolean; host: boolean; spectator: boolean }>;
}

export interface PartnerPose { role: string; name: string; p: number[]; r: number; look?: string }

interface Store {
  screen: Screen;
  mode: 'solo' | 'coop' | 'pair';
  view?: ClientView;
  /** Pair mode (one device, two perspectives): which seat is shown. */
  pairSeat: 'employee' | 'trainee';
  pairViews?: { employee: ClientView; trainee: ClientView };
  local?: GameState;
  /** Solo Lesson 2: the game as it stood when each lesson step began, for rewinding after a bad ending. */
  checkpoints: Array<{ step: string; state: GameState }>;
  localVariant?: VariantId;
  lobby?: Lobby;
  me?: { name: string; role: 'employee' | 'trainee'; spectator: boolean };
  partner?: PartnerPose;
  hover?: string;
  focus?: string;
  panel?: PanelId;
  panelArg?: string;
  caseOpen: boolean;
  journalOpen: boolean;
  guideOpen: boolean;
  controlsOpen: boolean;
  settingsOpen: boolean;
  pauseOpen: boolean;
  toasts: Toast[];
  settings: Settings;
  locked: boolean;
  /** Risk Walk (15:55 detective walk before the shift). */
  walk: boolean;
  walkDone: boolean;
  difficulty: Difficulty;
  notebook: NotebookEntry[];
  examined: string[];
  /** Story cards waiting to show (intro / handover). */
  story?: 'intro' | 'handover' | 'walk';
  /** Solo/pair: fast-forward the shared clock while waiting for logs (F). */
  speed: 1 | 4;
  /** Current fixed viewpoint (camera strip). */
  station?: string;
  /** A Risk Lab lesson from the training week: opens straight onto its preset. Undefined = free sandbox. */
  labLesson?: { n: number; preset: string };
  /** The lesson number started from the program (for the HUD ticket). */
  lessonN?: number;
  /** The incident ticket is open (filled in before the case is filed). */
  ticketOpen?: boolean;
  /** Opens the security desk straight on one screen. */
  deskTab?: 'queue' | 'mail' | 'identity' | 'audit' | 'trace' | 'findings';
  set: (p: Partial<Store>) => void;
  setSettings: (p: Partial<Settings>) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  startSolo: (o: { variant: VariantId; guided: boolean; skipStage1?: boolean; difficulty?: Difficulty; quickStart?: boolean; employeeStory?: { opener: 'rin' | 'amina'; typedPassword?: boolean }; hands?: boolean }) => void;
  startPair: (o: { variant: VariantId; guided: boolean; difficulty?: Difficulty }) => void;
  startRiskWalk: (d: Difficulty) => void;
  logNote: (e: NotebookEntry) => void;
  replayOther: () => void;
  /** Go back to the start of a lesson step (from a checkpoint) and play on from there. */
  rewind: (step: string) => boolean;
  dispatch: (type: ActionType, target?: string, value?: string, values?: string[]) => Promise<{ ok: boolean; message?: string }>;
  openPanel: (focus: string, panel: PanelId, arg?: string) => void;
  closePanel: () => void;
  localTick: (dt: number) => void;
}

const SETTINGS_KEY = 'signal-room:settings';
/** A phone or small tablet: touch-first and a small screen. Starts on Low and draws at a lower resolution. */
export const IS_PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const loadSettings = (): Settings => {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base: Settings = { reducedMotion: reduced, captions: true, clean: false, quality: IS_PHONE ? 'low' : 'high', sensitivity: 1, textScale: 1 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return base; }
};

let seq = 0;
let toastSeq = 0;

export const useGame = create<Store>((set, get) => ({
  screen: 'title',
  checkpoints: [],
  mode: 'solo',
  pairSeat: 'employee',
  caseOpen: false,
  journalOpen: false,
  guideOpen: false,
  controlsOpen: false,
  settingsOpen: false,
  pauseOpen: false,
  toasts: [],
  settings: loadSettings(),
  locked: false,
  walk: false,
  walkDone: false,
  difficulty: 1,
  notebook: [],
  examined: [],
  speed: 1,
  set: (p) => set(p),
  setSettings: (p) => {
    const s = { ...get().settings, ...p };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    set({ settings: s });
  },
  toast: (text, kind = 'info') => {
    const id = ++toastSeq;
    set({ toasts: [...get().toasts.slice(-3), { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 5200);
  },
  startSolo: ({ variant, guided, skipStage1, difficulty, quickStart, employeeStory, hands }) => {
    const d = difficulty ?? get().difficulty;
    const local = createGame({ mode: 'solo', variant, guided, skipStage1, difficulty: d, quickStart, employeeStory, hands });
    const v0 = viewFor(local, 'solo');
    const first = v0.tutorial?.active ? v0.tutorial.current?.id : undefined;
    set({ checkpoints: first ? [{ step: first, state: local }] : [], mode: 'solo', local, localVariant: variant, difficulty: d, view: v0, screen: 'game', speed: 1, panel: undefined, focus: undefined, caseOpen: false, walk: false, walkDone: false, notebook: get().walk ? get().notebook : [], examined: get().walk ? get().examined : [], story: employeeStory ? 'intro' : skipStage1 || quickStart ? undefined : 'intro' });
  },
  startPair: ({ variant, guided, difficulty }) => {
    const d = difficulty ?? get().difficulty;
    const local = createGame({ mode: 'coop', variant, guided, difficulty: d });
    set({
      mode: 'pair', local, localVariant: variant, difficulty: d, pairSeat: 'employee', screen: 'game', panel: undefined, focus: undefined, walk: false, walkDone: false, notebook: [], examined: [], story: 'intro',
      view: viewFor(local, 'employee'), pairViews: { employee: viewFor(local, 'employee'), trainee: viewFor(local, 'trainee') },
    });
  },
  startRiskWalk: (d) => {
    // The walk happens in the same office at 15:55, before the shift: a paused stage-1 state gives the room its people.
    const local = createGame({ mode: 'solo', variant: 'A', guided: false, difficulty: d });
    set({ mode: 'solo', local, localVariant: 'A', difficulty: d, view: viewFor(local, 'solo'), screen: 'game', panel: undefined, focus: undefined, caseOpen: false, walk: true, walkDone: false, notebook: [], examined: [], story: 'walk' });
  },
  logNote: (e) => {
    const nb = get().notebook.filter((x) => x.hotspotId !== e.hotspotId);
    set({ notebook: [...nb, e] });
  },
  rewind: (step) => {
    const c = get().checkpoints.find((x) => x.step === step);
    if (!c) return false;
    const keep = get().checkpoints.slice(0, get().checkpoints.indexOf(c) + 1);
    set({ local: c.state, view: viewFor(c.state, 'solo'), checkpoints: keep, screen: 'game', panel: undefined, focus: undefined, panelArg: undefined, caseOpen: false, story: undefined, speed: 1 });
    return true;
  },
  replayOther: () => {
    const { mode, localVariant } = get();
    const v = otherVariant(localVariant ?? 'B');
    if (mode === 'coop') return;
    if (mode === 'pair') get().startPair({ variant: v, guided: false });
    else get().startSolo({ variant: v, guided: false, skipStage1: true, employeeStory: { opener: get().view?.subject === 'amina' ? 'amina' : 'rin', typedPassword: v === 'B' } });
  },
  dispatch: async (type, target, value, values) => {
    const st = get();
    const actionId = `${Date.now().toString(36)}-${++seq}`;
    if (st.mode === 'coop') {
      const res = await net.action({ actionId, actorId: 'me', role: st.me?.role ?? 'employee', type, target, value, values } as Action);
      feedback(res, type);
      return res;
    }
    if (!st.local) return { ok: false };
    const role: Actor = st.mode === 'pair' ? st.pairSeat : 'solo';
    const r = applyAction(st.local, { actionId, actorId: role, role, type, target, value, values });
    commitLocal(r.state);
    feedback(r, type);
    return { ok: r.ok, message: r.message };
  },
  openPanel: (focus, panel, arg) => {
    sfx('ui-open');
    if (document.pointerLockElement) document.exitPointerLock();
    set({ focus, panel, panelArg: arg });
  },
  closePanel: () => {
    if (get().panel) sfx('ui-close');
    set({ focus: undefined, panel: undefined, panelArg: undefined });
  },
  localTick: (dt) => {
    const st = get();
    if (st.mode === 'coop' || !st.local || st.pauseOpen || st.walk || st.story) return;
    const next = tick(st.local, dt * st.speed);
    if (next !== st.local) commitLocal(next);
  },
}));

function commitLocal(s: GameState) {
  const st = useGame.getState();
  const prevStage = st.local?.stage;
  const prevStep = st.view?.tutorial?.active ? st.view.tutorial.current?.id : undefined;
  if (st.mode === 'pair') {
    const pairViews = { employee: viewFor(s, 'employee'), trainee: viewFor(s, 'trainee') };
    useGame.setState({ local: s, pairViews, view: pairViews[st.pairSeat] });
  } else {
    useGame.setState({ local: s, view: viewFor(s, 'solo') });
  }
  if (st.mode === 'solo') {
    const nv = useGame.getState().view;
    const step = nv?.tutorial?.active ? nv.tutorial.current?.id : undefined;
    if (step && step !== prevStep && s.stage !== 'debrief') useGame.setState({ checkpoints: [...useGame.getState().checkpoints.filter((c) => c.step !== step), { step, state: s }] });
  }
  if (prevStage !== 'debrief' && s.stage === 'debrief') {
    const v = useGame.getState().view;
    if (v?.debrief) { recordRun(v.debrief, st.mode); markLesson(useGame.getState().lessonN === 1 ? 1 : 2); }
  }
}

function feedback(r: { ok: boolean; message?: string; duplicate?: boolean }, type: ActionType) {
  const { toast } = useGame.getState();
  if (r.duplicate) return;
  if (!r.ok) {
    sfx('error');
    if (r.message) toast(r.message, 'warn');
    return;
  }
  if (r.message) toast(r.message, 'info');
  const loud: Partial<Record<ActionType, string>> = {
    ISOLATE_PORT: 'switch-2', RECONNECT_PORT: 'switch-1', ISOLATE_SEGMENT: 'alarm-beep', RESTORE_SEGMENT: 'switch-1',
    PIN: 'badge-accept', SUBMIT_REPORT: 'confirm', VERIFY_SPARE: 'confirm-2', MOVE_TO_SPARE: 'confirm', PURGE_LURE: 'confirm-2',
    REVOKE_SESSIONS: 'lock-latch', REMOVE_AUTH_METHOD: 'lock-latch', RESET_PASSWORD: 'keys-jingle', CLOSE_CASE: 'confirm',
    PHONE_PICKUP: 'cabinet-open', PHONE_HANGUP: 'cabinet-close', SEND_CLAIMS: 'notify',
  };
  const k = loud[type];
  if (k) sfx(k);
}

// remote state
net.onView((v) => {
  if (!v) return;
  const prev = useGame.getState().view;
  useGame.setState({ view: v });
  if (prev?.stage !== 'debrief' && v.stage === 'debrief' && v.debrief) { recordRun(v.debrief, 'coop'); markLesson(2); }
});
net.onLobby((l) => {
  const st = useGame.getState();
  const me = st.me ? l.players.find((p) => p.name === st.me!.name) : undefined;
  useGame.setState({ lobby: l, me: me ? { name: me.name, role: me.role, spectator: me.spectator } : st.me });
  if (l.started && st.screen === 'lobby') useGame.setState({ screen: 'game', mode: 'coop' });
});
net.onPose((p) => useGame.setState({ partner: p }));
