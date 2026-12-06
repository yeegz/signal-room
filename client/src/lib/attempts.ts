// Score history per lesson, so a learner can see whether they are improving.
// Stays in this browser (localStorage); nothing is sent anywhere.

export interface Attempt {
  /** Stable id of this run, so a re-render never records it twice. */
  id: string;
  at: string;
  overall: number;
  parts: Record<string, number>;
}

const KEY = 'signal-room:attempts';
type Store = Record<string, Attempt[]>;

function load(): Store {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}

/** Every attempt at a lesson, oldest first. */
export function attemptsFor(lesson: number): Attempt[] {
  return load()[String(lesson)] ?? [];
}

/** Record a finished attempt once (same id = same run). Returns the full history including it. */
export function recordAttempt(lesson: number, a: Omit<Attempt, 'at'>): Attempt[] {
  const store = load();
  const list = store[String(lesson)] ?? [];
  if (!list.some((x) => x.id === a.id)) {
    list.push({ ...a, at: new Date().toISOString() });
    store[String(lesson)] = list.slice(-20);
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or blocked: history is optional */ }
  }
  return store[String(lesson)] ?? list;
}

export function bestFor(lesson: number): number | undefined {
  const l = attemptsFor(lesson);
  return l.length ? Math.max(...l.map((x) => x.overall)) : undefined;
}

export function clearAttempts() { localStorage.removeItem(KEY); }

/** Cheap stable hash for building run ids from what happened. */
export function hashOf(parts: unknown[]): string {
  const src = JSON.stringify(parts);
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
