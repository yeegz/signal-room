// Local completion record. Stays in this browser; nothing is sent anywhere.
import type { Debrief } from '@shared/types';

export interface RunRecord {
  at: string;
  mode: string;
  variant: string;
  employee: number;
  investigation: number;
  containment: number;
  continuity: number;
  summary: string;
}

const KEY = 'signal-room:runs';

export function recordRun(d: Debrief, mode: string) {
  const runs = loadRuns();
  runs.unshift({
    at: new Date().toISOString(), mode, variant: d.variant, employee: d.employee.score,
    investigation: d.response.investigation.score, containment: d.response.containment.score, continuity: d.response.continuity.score,
    summary: d.employee.summary,
  });
  localStorage.setItem(KEY, JSON.stringify(runs.slice(0, 30)));
}

export function loadRuns(): RunRecord[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

/** Five progression levels, earned by completing exercises (not by claims of real-world skill). */
export const LEVELS = [
  { n: 1, title: 'First report', need: 'Finish First Day once' },
  { n: 2, title: 'Both outcomes', need: 'Finish both variants (blocked and compromised)' },
  { n: 3, title: 'Clean response', need: 'Score Sound or better on all three response areas' },
  { n: 4, title: 'Two desks', need: 'Finish a co-op round' },
  { n: 5, title: 'Unguided', need: 'Finish without hints and with no unsupported actions' },
];

export function levelFor(runs: RunRecord[]): number {
  let lvl = 0;
  if (runs.length) lvl = 1;
  if (lvl === 1 && new Set(runs.map((r) => r.variant)).size >= 2) lvl = 2;
  if (lvl === 2 && runs.some((r) => r.investigation >= 65 && r.containment >= 65 && r.continuity >= 65)) lvl = 3;
  if (lvl === 3 && runs.some((r) => r.mode !== 'solo')) lvl = 4;
  return lvl;
}

/** The training week: seven lessons over four days (see lessons.ts). Done-marks stay in this browser.
 *  The older four-lesson record used 4 for the free Risk Lab, which is now an extra, so only 1–3 carry over. */
const LKEY = 'signal-room:week';
const OLD_LKEY = 'signal-room:lessons';
const read = (k: string): number[] => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []; } catch { return []; } };
export function lessonsDone(): number[] {
  if (localStorage.getItem(LKEY) === null && localStorage.getItem(OLD_LKEY) !== null) {
    localStorage.setItem(LKEY, JSON.stringify(read(OLD_LKEY).filter((n) => n <= 3)));
  }
  return read(LKEY);
}
export function markLesson(n: number) {
  const d = new Set(lessonsDone()); d.add(n);
  localStorage.setItem(LKEY, JSON.stringify([...d].sort((a, b) => a - b)));
}
/** Start the week again from Day 1 (keeps the run history). */
export function resetLessons() { localStorage.setItem(LKEY, '[]'); }
