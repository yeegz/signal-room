// The training week: one source for the title screen and every end screen.
// Four days, seven lessons, one skill each. Done-marks live in lib/progress (this browser only).
import type { Difficulty } from '@shared/types';
import { useGame } from './store';
import { initAudio } from './audio';
import { lessonsDone, loadRuns } from './lib/progress';

export interface Lesson {
  n: number;
  day: number;
  title: string;
  /** The threat in plain words. */
  threat: string;
  role: string;
  min: number;
  /** Completes "You will practise…". */
  practise: string;
  /** Risk Lab preset for lab lessons. */
  preset?: string;
  /** Lab lessons: the opening line of the brief. */
  scene?: string;
}

export interface Day { n: number; theme: string; blurb: string }

export const DAYS: Day[] = [
  { n: 1, theme: 'Phishing', blurb: 'One scam email. You are the IT trainee who has to work out what happened.' },
  { n: 2, theme: 'Office risks', blurb: 'What an attacker could use without touching a keyboard.' },
  { n: 3, theme: 'Account attacks', blurb: 'Getting into an account without stealing a laptop.' },
  { n: 4, theme: 'Malware and systems', blurb: 'When the way in is software, not a person.' },
];

export const LESSONS: Lesson[] = [
  {
    n: 1, day: 1, title: 'Who opened the scam email?', role: 'IT trainee', min: 8,
    threat: 'An “Updated December payroll schedule” email with a ZIP attached, from merbau-payrol1.example: a digit one, not the real Merbau address. Someone on the Finance floor opened it.',
    practise: 'finding out what the staff did from the report, the PC and three interviews, then saving evidence and cutting off one PC by hand.',
  },
  {
    n: 2, day: 1, title: 'Respond to the incident', role: 'IT trainee', min: 8,
    threat: 'The same payroll email on another Friday. This time, find out for yourself whether it ran, and how far it got.',
    practise: 'matching the response to the evidence, isolating one PC’s port instead of the whole floor, and keeping payroll running.',
  },
  {
    n: 3, day: 2, title: 'Find the risks in the office', role: 'Any member of staff', min: 6,
    threat: 'A password on a sticky note, a USB stick by the entrance, a propped closet door, payslips in the printer, mixed in with details that only look wrong.',
    practise: 'telling real risks from harmless ones, rating them, and picking the right fix and owner.',
  },
  {
    n: 4, day: 3, title: 'Stop an MFA push-bombing attack', role: 'IT on call', min: 5, preset: 'push-bombing-2am',
    threat: 'A stolen password, then sign-in prompt after prompt until a tired person taps Approve.',
    scene: '2 AM. An executive assistant’s phone has been buzzing with sign-in prompts for twenty minutes.',
    practise: 'spotting a run of denied prompts, finding the one approval, and checking for a new phone on the account.',
  },
  {
    n: 5, day: 3, title: 'Catch a helpdesk phone scam', role: 'IT on call', min: 5, preset: 'helpdesk-voice-reset',
    threat: 'A caller posing as a stressed member of staff talks the helpdesk into resetting their MFA.',
    scene: 'A busy afternoon at the helpdesk. A caller says they are locked out and a director is waiting on them.',
    practise: 'seeing why strong sign-in does not help when the reset process is weak, and what to check before any reset.',
  },
  {
    n: 6, day: 4, title: 'Trace a fake software download', role: 'IT on call', min: 5, preset: 'fake-download-dev',
    threat: 'A developer installs a free tool from a look-alike site. It works, and quietly copies saved passwords.',
    scene: 'A deadline week. A developer needed a tool fast and found an installer that seemed to do the job.',
    practise: 'finding an unsigned program started from a user folder, and resetting the sessions it could have copied.',
  },
  {
    n: 7, day: 4, title: 'Respond to an unpatched VPN', role: 'IT on call', min: 6, preset: 'unpatched-vpn',
    threat: 'Nobody clicks anything. An attacker uses a known, already-fixed flaw in the VPN that was never patched.',
    scene: 'Late at night. The VPN log is full of the usual internet scanning, and one request is not like the others.',
    practise: 'picking a real attack out of routine scanning, then patching or isolating the way in.',
  },
];

export const TOTAL_MIN = LESSONS.reduce((a, l) => a + l.min, 0);
export const lessonByN = (n: number) => LESSONS.find((l) => l.n === n);
export const dayOf = (l: Lesson) => DAYS.find((d) => d.n === l.day)!;
export const lessonsOf = (day: number) => LESSONS.filter((l) => l.day === day);
/** "Day 3 · Lesson 4" */
export const kicker = (l: Lesson) => `Day ${l.day} · Lesson ${l.n}`;

/** Where the trainee is in the week, read from the done-marks. */
export function weekState(done: number[] = lessonsDone()) {
  const doneCount = LESSONS.filter((l) => done.includes(l.n)).length;
  const next = LESSONS.find((l) => !done.includes(l.n));
  return { done, doneCount, total: LESSONS.length, next, complete: !next, day: next?.day ?? DAYS.length };
}

/** The lesson that follows `n` in the week; undefined after the last one. */
export function lessonAfter(n: number): Lesson | undefined {
  return lessonByN(n + 1);
}

const difficulty = (): Difficulty => ((Number(localStorage.getItem('signal-room:diff')) as Difficulty) || 2);

/** Start any lesson directly, from the title or from an end screen. */
import { resetVoices } from './voice';

export function startLesson(n: number) {
  const l = lessonByN(n);
  if (!l) return;
  initAudio();
  resetVoices();
  const st = useGame.getState();
  const d = difficulty();
  // Leave whatever was running behind, so a hand-off never inherits the last lesson's state.
  st.set({ view: undefined, local: undefined, walk: false, walkDone: false, panel: undefined, focus: undefined, labLesson: undefined, lessonN: n });
  // You only ever play the IT trainee. What the staff did is already done; you uncover it.
  if (n === 1) st.startSolo({ variant: 'B', guided: true, difficulty: Math.min(d, 2) as Difficulty, skipStage1: true, employeeStory: { opener: 'rin', typedPassword: true }, hands: true });
  else if (n === 2) {
    const runs = loadRuns();
    const variant = d >= 5 ? (Math.random() < 0.5 ? 'A' : 'B') : runs.length % 2 === 0 ? 'A' : 'B';
    // Lesson 2 swaps the outcome and, half the time, who opened it.
    const opener = runs.length % 4 < 2 ? 'amina' : 'rin';
    st.startSolo({ variant, guided: d <= 2, difficulty: d, skipStage1: true, employeeStory: { opener }, hands: true });
  } else if (n === 3) st.startRiskWalk(d);
  else if (l.preset) st.set({ screen: 'lab', labLesson: { n: l.n, preset: l.preset } });
}

/** Back to the program menu from anywhere. */
export function toProgram() {
  useGame.getState().set({ screen: 'title', view: undefined, local: undefined, walk: false, walkDone: false, labLesson: undefined, panel: undefined, focus: undefined });
}
