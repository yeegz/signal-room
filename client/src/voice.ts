// Voiced lines and the dialogue box queue. Audio files come from assets/voice/manifest.json;
// any line without audio still plays as a timed, typed caption, so nothing depends on audio loading.
import { useGame } from './store';

export interface Line { id: string; speaker: string; text: string; duration: number; file?: string }
interface Playing extends Line { startedAt: number; audio?: HTMLAudioElement; key: number }

const manifest = new Map<string, Line>();
let loaded = false;
const queue: Line[] = [];
let current: Playing | undefined;
let keySeq = 0;
const played = new Set<string>();

export const SPEAKERS: Record<string, { name: string; role: string; color: string; initials: string }> = {
  narrator: { name: 'Narrator', role: '', color: '#6f8fb0', initials: '✦' },
  marcus: { name: 'Marcus', role: 'IT security lead · voicemail', color: '#3fa39a', initials: 'MK' },
  amina: { name: 'Amina Rahman', role: 'Payroll lead', color: '#c9a978', initials: 'AR' },
  priya: { name: 'Priya', role: 'IT Helpdesk', color: '#59c0b5', initials: 'PS' },
  huimin: { name: 'Tan Hui Min', role: 'HR', color: '#b58fc9', initials: 'HM' },
  daniel: { name: 'Daniel Wong', role: 'Web developer', color: '#5b7a99', initials: 'DW' },
  lim: { name: 'Mr Lim', role: 'Finance Director', color: '#d0584f', initials: 'L' },
  payroll_office: { name: 'Payroll Office', role: 'ext. 4410', color: '#9aa7b2', initials: 'PO' },
  scammer: { name: '"Payroll hotline"', role: '+60 3-0000 0000', color: '#e0a23a', initials: '?' },
  arif: { name: 'Arif Hakim', role: 'IT on call', color: '#3fa39a', initials: 'AH' },
};

export async function loadVoices() {
  if (loaded) return;
  loaded = true;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}assets/voice/manifest.json`);
    if (!r.ok) return;
    const list = (await r.json()) as Array<{ id: string; speaker: string; text: string; file: string; duration: number }>;
    for (const l of list) manifest.set(l.id, { id: l.id, speaker: l.speaker.toLowerCase(), text: l.text, duration: l.duration, file: l.file.startsWith('/') ? import.meta.env.BASE_URL + l.file.slice(1) : `${import.meta.env.BASE_URL}assets/voice/${l.file.replace(/^.*\//, '')}` });
  } catch { /* captions-only */ }
}

/** Queue a line by id. `fallback` is used when no recording exists. `once` skips lines already heard. */
export function say(id: string, fallback?: { speaker: string; text: string }, opts: { once?: boolean; interrupt?: boolean } = {}) {
  if (opts.once !== false && played.has(id)) return;
  played.add(id);
  const rec = manifest.get(id);
  const line: Line | undefined = rec ?? (fallback ? { id, speaker: fallback.speaker, text: fallback.text, duration: Math.max(2.5, fallback.text.length / 15) } : undefined);
  if (!line) return;
  if (opts.interrupt) { queue.length = 0; stop(); }
  queue.push(line);
  if (!current) next();
}

export function hasVoice(id: string) { return manifest.has(id); }

function next() {
  const l = queue.shift();
  if (!l) { current = undefined; return; }
  const p: Playing = { ...l, startedAt: performance.now(), key: ++keySeq };
  if (l.file) {
    const a = new Audio(l.file);
    a.volume = l.speaker === 'narrator' ? 0.95 : 0.9;
    a.play().catch(() => {});
    a.onended = () => { if (current?.key === p.key) hold(p); };
    p.audio = a;
  } else {
    setTimeout(() => { if (current?.key === p.key) hold(p); }, l.duration * 1000);
  }
  current = p;
}

/** Leave the finished line up briefly so it can be read, then move on. */
function hold(p: Playing) {
  setTimeout(() => { if (current?.key === p.key) next(); }, 900 + Math.min(2000, p.text.length * 12));
}

export function stop() {
  if (current?.audio) { current.audio.pause(); }
  current = undefined;
}

/** Skip the rest of the current line (Space / click on the box). */
export function advance() {
  if (!current) return;
  const typed = typedFraction();
  if (typed < 1) { current.startedAt = -1e9; return; } // first press completes the text
  if (current.audio) current.audio.pause();
  next();
}

export function typedFraction(): number {
  if (!current) return 1;
  if (useGame.getState().settings.reducedMotion) return 1;
  const dur = current.audio && isFinite(current.audio.duration) ? current.audio.duration : current.duration;
  return Math.min(1, (performance.now() - current.startedAt) / 1000 / Math.max(0.8, dur * 0.92));
}

export function currentCaption() {
  if (!current) return undefined;
  const sp = SPEAKERS[current.speaker] ?? { name: current.speaker, role: '', color: '#6f8fb0', initials: current.speaker[0]?.toUpperCase() ?? '?' };
  return { key: current.key, speaker: sp.name, role: sp.role, color: sp.color, initials: sp.initials, id: current.speaker, text: current.text, typed: typedFraction(), queued: queue.length };
}

export function resetVoices() { played.clear(); queue.length = 0; stop(); }
