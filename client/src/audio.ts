// Small audio layer: one-shot UI/world sounds, positional loops, and a synthesized room tone.
// Everything starts after the first user gesture (browser autoplay rules).
const NAMES = [
  'alarm-beep', 'badge-accept', 'cabinet-close', 'cabinet-open', 'confirm-2', 'confirm', 'door-close', 'door-open', 'error-2', 'error',
  'keypress-001', 'keypress-005', 'keypress-010', 'keys-jingle', 'lock-latch', 'notify', 'phone-ring', 'switch-1', 'switch-2', 'tick',
  'toggle', 'typing-burst', 'typing-loop', 'ui-click', 'ui-close', 'ui-open', 'ui-select',
] as const;
export type SfxName = (typeof NAMES)[number] | string;

let ctx: AudioContext | undefined;
let master: GainNode | undefined;
const buffers = new Map<string, AudioBuffer>();
const loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; panner?: PannerNode }>();
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  for (const n of NAMES) {
    fetch(`${import.meta.env.BASE_URL}assets/audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then((buf) => buffers.set(n, buf)).catch(() => {});
  }
  roomTone();
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}

function panner(pos: [number, number, number]) {
  const p = ctx!.createPanner();
  p.panningModel = 'HRTF';
  p.distanceModel = 'inverse';
  p.refDistance = 1.2;
  p.rolloffFactor = 1.1;
  p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2];
  return p;
}

export function sfx(name: SfxName, o: { volume?: number; pos?: [number, number, number]; rate?: number } = {}) {
  if (!ctx || !master) return;
  const buf = buffers.get(name);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = o.rate ?? 1;
  const g = ctx.createGain();
  g.gain.value = o.volume ?? 0.55;
  src.connect(g);
  if (o.pos) { const p = panner(o.pos); g.connect(p); p.connect(master); } else g.connect(master);
  src.start();
}

export function loop(id: string, name: SfxName, on: boolean, o: { volume?: number; pos?: [number, number, number] } = {}) {
  if (!ctx || !master) return;
  const cur = loops.get(id);
  if (!on) {
    if (cur) { cur.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); const s = cur.src; setTimeout(() => s.stop(), 400); loops.delete(id); }
    return;
  }
  if (cur) return;
  const buf = buffers.get(name);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = o.volume ?? 0.5;
  src.connect(gain);
  let p: PannerNode | undefined;
  if (o.pos) { p = panner(o.pos); gain.connect(p); p.connect(master); } else gain.connect(master);
  src.start();
  loops.set(id, { src, gain, panner: p });
}

/** Keep the listener on the camera so phones ring from where they are. */
export function setListener(x: number, y: number, z: number, fx: number, fz: number) {
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) {
    l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
    l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
    l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  }
}

/** Office room tone: filtered noise (air handling) plus a faint mains hum. Settles, never pulses. */
function roomTone() {
  if (!ctx || !master) return;
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.0; g.gain.setTargetAtTime(0.09, ctx.currentTime, 1.5);
  src.connect(lp); lp.connect(g); g.connect(master);
  src.start();
  const hum = ctx.createOscillator(); hum.frequency.value = 50; hum.type = 'sine';
  const hg = ctx.createGain(); hg.gain.value = 0.004;
  hum.connect(hg); hg.connect(master); hum.start();
}

/** "You learned something": a soft two-note rising chime, synthesised so it needs no file. */
export function chime(volume = 0.32) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + 0.01;
  [[659.25, 0], [987.77, 0.09], [1318.5, 0.18]].forEach(([f, d], i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain();
    o.type = i === 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    const a = t0 + d;
    g.gain.setValueAtTime(0, a);
    g.gain.linearRampToValueAtTime(volume * (i === 2 ? 0.5 : 1), a + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, a + (i === 2 ? 0.9 : 0.55));
    o.connect(g); g.connect(master!);
    o.start(a); o.stop(a + 1);
  });
}
