// Voices for interview lines. Each line has a stable id; audio lives in
// /assets/voice/iv/<id>.mp3, listed in /assets/voice/iv/manifest.json. Missing lines stay silent.
import { stop as stopDialogue } from './voice';

let ids: Set<string> | undefined;
let loading: Promise<void> | undefined;
let cur: HTMLAudioElement | undefined;

function load() {
  loading ??= fetch(`${import.meta.env.BASE_URL}assets/voice/iv/manifest.json`)
    .then((r) => (r.ok ? r.json() : []))
    .then((list: Array<{ id: string }>) => { ids = new Set(list.map((l) => l.id)); })
    .catch(() => { ids = new Set(); });
  return loading;
}
void load();

/** Play one interview line by id; stops any line already playing. Resolves when it ends (or at once if silent). */
export async function sayIv(id: string): Promise<void> {
  await load();
  stopIv();
  if (!ids?.has(id)) return;
  stopDialogue();
  const a = new Audio(`${import.meta.env.BASE_URL}assets/voice/iv/${id}.mp3`);
  a.volume = 0.92;
  cur = a;
  // Never leave the interview waiting on audio: resolve when it ends, fails, is stopped, or stalls.
  return new Promise((res) => {
    const t = window.setTimeout(() => res(), 14000);
    const done = () => { window.clearTimeout(t); res(); };
    a.onended = done; a.onerror = done; a.onpause = done;
    a.play().catch(done);
  });
}

export function stopIv() { if (cur) { cur.pause(); cur = undefined; } }
export const hasIv = (id: string) => !!ids?.has(id);
