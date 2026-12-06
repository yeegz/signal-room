import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store';
import { CLOSET, COLLIDERS, DESKS, EYE, ROOM, STATIONS, type Station, type V3 } from './layout';
import { buildInteractables, rayBox, seatOf, type Interactable } from './interactables';
import { hotspotInteractables } from './RiskProps';
import { Affordance } from './Affordance';
import type { ClientView } from '@shared/types';

/** Everything usable right now. The 15:55 walk only has the walk's details plus the coffee machine. */
export function allInteractables(v: ClientView): Interactable[] {
  const st = useGame.getState();
  if (st.walk) return [...hotspotInteractables(true, st.difficulty), ...buildInteractables(v).filter((x) => x.id === 'coffee' || /^(kbd|mug|drawer|badge)-/.test(x.id))].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
  return [...buildInteractables(v), ...hotspotInteractables(false, st.difficulty)];
}
import { setListener, sfx } from '../audio';
import { net } from '../net';
import { bus, pressRing, reducedMotion } from './press';

const keys = new Set<string>();
/** Jump to a fixed viewpoint (camera strip, number keys, "Take me there"). */
function resolveStation(st: Station, subjectDesk?: string): Station {
  // the reporter's view is authored for Amina's desk; other desks get the same framing shifted along the row
  if (st.id === 'subject' && subjectDesk && subjectDesk !== 'amina') {
    const d = DESKS.find((x) => x.id === subjectDesk), a = DESKS.find((x) => x.id === 'amina');
    if (d && a) return { ...st, pos: [st.pos[0] + d.pos[0] - a.pos[0], st.pos[1], st.pos[2] + d.pos[1] - a.pos[1]] };
  }
  return st;
}
/** The view that best frames a thing: close, and the thing near the middle of the picture. */
export function stationFor(center: readonly number[], seat: 'employee' | 'trainee', subjectDesk?: string, walk = false): string | undefined {
  let best: { id: string; score: number } | undefined;
  for (const raw of STATIONS) {
    if (raw.id === 'office' || (!walk && !raw.for.includes(seat))) continue;
    const s = resolveStation(raw, subjectDesk);
    const dx = center[0] - s.pos[0], dz = center[2] - s.pos[2];
    const dist = Math.hypot(dx, dz);
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const cos = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
    if (cos < 0.55 || dist > 4.5) continue; // off-screen or too far to click comfortably
    const score = dist + (1 - cos) * 4;
    if (!best || score < best.score) best = { id: s.id, score };
  }
  return best?.id;
}
export function gotoStation(id: string, subjectDesk?: string) {
  const st = STATIONS.find((x) => x.id === id);
  if (!st) return;
  const s = resolveStation(st, subjectDesk);
  bus.req = s;
  useGame.getState().set({ station: id });
}

/** Wider screens keep the authored pose. Narrow (portrait) screens widen the lens and step back
 *  along the view line, staying inside the room, so the thing the view is for still fits. */
const BASE_HFOV = 88; // degrees of horizontal view we aim for
export function lensFor(aspect: number) {
  const v = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_HFOV / 2)) / aspect);
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(v), 58, 84);
}
function framed(st: Station, aspect: number): { pos: THREE.Vector3; yaw: number; pitch: number } {
  const pos = new THREE.Vector3(...st.pos);
  const fov = lensFor(aspect);
  const hNow = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
  const hWant = THREE.MathUtils.degToRad(BASE_HFOV);
  const max = st.back ?? 0;
  if (hNow < hWant - 0.01 && max > 0) {
    const d = st.dist ?? 1.5;
    const extra = Math.min(max, d * (Math.tan(hWant / 2) / Math.tan(hNow / 2) - 1));
    const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);
    pos.x = THREE.MathUtils.clamp(pos.x - fx * extra, ROOM.minX + 0.3, ROOM.maxX - 0.3);
    pos.z = THREE.MathUtils.clamp(pos.z - fz * extra, ROOM.minZ + 0.3, ROOM.maxZ - 0.3);
    pos.y = Math.min(2.45, pos.y + extra * (st.lift ?? 0.12));
  }
  return { pos, yaw: st.yaw, pitch: st.pitch };
}
/** Drag-to-look stays within a modest arc of each view so nobody gets lost. */
const ARC_YAW = 0.5, ARC_UP = 0.28, ARC_DOWN = 0.32;
const inCloset = (v: THREE.Vector3) => v.x > CLOSET.minX && v.z > CLOSET.minZ;
export const interactRef: { list: Interactable[]; hovered?: Interactable; holdStart?: number; holdProgress: number; press?: { id: string; at: number } } = { list: [], holdProgress: 0 };

/** Use whatever the player is looking at (also called from the Tab list). */
export function useInteractable(it: Interactable, at?: { x: number; y: number }) {
  const now = performance.now();
  interactRef.press = { id: it.id, at: now }; // drives the press dip / flash in Affordance
  bus.press = { id: it.id, at: now };
  // every click registers: a ring where you clicked and a small positional press sound
  if (at && !reducedMotion(useGame.getState().settings.reducedMotion)) pressRing(at.x, at.y, it.enabled);
  sfx(it.enabled ? 'ui-select' : 'error-2', { volume: it.enabled ? 0.22 : 0.18, pos: [it.center[0], it.center[1], it.center[2]], rate: it.enabled ? 1.15 : 1 });
  if (!it.enabled) { useGame.getState().toast(it.reason ?? 'Not available right now.', 'warn'); return; }
  it.use();
}

export function Player() {
  const { camera, gl } = useThree();
  const view = useGame((s) => s.view)!;
  const focus = useGame((s) => s.focus);
  const settings = useGame((s) => s.settings);
  const seat = seatOf(view);
  const pose = useRef({ yaw: 0, pitch: -0.29, pos: new THREE.Vector3(...STATIONS[0].pos) });
  const saved = useRef<{ pos: THREE.Vector3; yaw: number; pitch: number } | null>(null);
  const tween = useRef<{ t: number; from: THREE.Vector3; to: THREE.Vector3; qFrom: THREE.Quaternion; qTo: THREE.Quaternion; back: boolean; dur: number; io?: boolean; ctrl?: THREE.Vector3; station?: string } | null>(null);
  /** The pose a station view is anchored to (drag-to-look stays near it). */
  const anchor = useRef<{ yaw: number; pitch: number } | null>(null);
  const lastAspect = useRef(0);
  const lastSeat = useRef<string>('');
  const lastPose = useRef(0);
  const mouse = useRef({ x: 0, y: 0, inside: false });
  /** Keep the look within a modest arc of the current view. */
  const clampLook = () => {
    const a = anchor.current;
    if (!a) return;
    const p = pose.current;
    let d = p.yaw - a.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.yaw = a.yaw + THREE.MathUtils.clamp(d, -ARC_YAW, ARC_YAW);
    p.pitch = THREE.MathUtils.clamp(p.pitch, a.pitch - ARC_DOWN, a.pitch + ARC_UP);
  };

  // place the player for their seat and stage
  useEffect(() => {
    const key = `${seat}:${view.stage === 'debrief' ? 'stage2' : view.stage}`;
    if (lastSeat.current === key) return;
    const first = lastSeat.current === '';
    lastSeat.current = key;
    if (view.stage === 'debrief') return;
    if (!first && seat === 'employee') return;
    const start = STATIONS.find((x) => x.id === (seat === 'trainee' ? 'secdesk' : 'desk'))!;
    pose.current.pos.set(...start.pos);
    pose.current.yaw = start.yaw;
    pose.current.pitch = start.pitch;
    anchor.current = { yaw: start.yaw, pitch: start.pitch };
    bus.req = start; // frame it for this screen shape
    useGame.getState().set({ station: start.id });
    // a seat change wins over "return to where you were" after closing a panel
    saved.current = null;
    tween.current = null;
  }, [seat, view.stage]);

  // Controls built for people who never play games: drag to look, click anything you can see to use it,
  // W A S D or arrow keys to move (left/right arrows turn). Pointer lock is optional (press L).
  useEffect(() => {
    const el = gl.domElement;
    let drag: { x: number; y: number; moved: boolean } | null = null;
    const blockedNow = () => { const st = useGame.getState(); return !!(st.focus || st.panel || st.caseOpen || st.controlsOpen || st.pauseOpen || st.story); };
    const look = (dx: number, dy: number, k: number) => {
      pose.current.yaw -= dx * k;
      pose.current.pitch = THREE.MathUtils.clamp(pose.current.pitch - dy * k, -1.25, 1.2);
      clampLook();
    };
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement === el) { if (!useGame.getState().focus) look(e.movementX, e.movementY, 0.0022 * useGame.getState().settings.sensitivity); return; }
      const r = el.getBoundingClientRect();
      mouse.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, inside: e.target === el };
      bus.cursor = { x: e.clientX - r.left, y: e.clientY - r.top };
      document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
      document.documentElement.style.setProperty('--my', `${e.clientY}px`);
      if (drag && !blockedNow()) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) { drag.moved = true; interactRef.holdStart = undefined; }
        if (drag.moved) { look(dx, dy, 0.0042 * useGame.getState().settings.sensitivity); el.style.cursor = 'grabbing'; }
        drag.x = e.clientX; drag.y = e.clientY;
      }
    };
    const onLock = () => useGame.getState().set({ locked: document.pointerLockElement === el });
    /** What is under the pointer right now (does not wait for the next frame). */
    const pick = (cx: number, cy: number): Interactable | undefined => {
      if (document.pointerLockElement === el) return interactRef.hovered;
      const r = el.getBoundingClientRect();
      const v = new THREE.Vector3(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
      const o: V3 = [camera.position.x, camera.position.y, camera.position.z];
      let best: Interactable | undefined; let bestT = 7.5;
      for (const it of interactRef.list) { const t = rayBox(o, [v.x, v.y, v.z], it.center, it.half); if (t >= 0 && t < bestT) { bestT = t; best = it; } }
      return best;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || blockedNow()) return;
      drag = { x: e.clientX, y: e.clientY, moved: false };
      const r = el.getBoundingClientRect();
      mouse.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, inside: true };
      const h = pick(e.clientX, e.clientY);
      interactRef.hovered = h;
      if (h?.hold && h.enabled) interactRef.holdStart = performance.now();
    };
    const onUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const wasDrag = drag?.moved;
      drag = null;
      el.style.cursor = '';
      const holding = interactRef.holdStart;
      interactRef.holdStart = undefined; interactRef.holdProgress = 0;
      if (wasDrag || blockedNow() || e.target !== el) return;
      const h = pick(e.clientX, e.clientY);
      if (h && (!h.hold || !h.enabled)) useInteractable(h, { x: e.clientX, y: e.clientY });
      else if (h?.hold && holding) useGame.getState().toast(`Keep holding to ${h.verb.toLowerCase()}. It is a consequential action.`, 'info');
    };
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      keys.add(e.code);
      if (e.code === 'KeyL' && !e.repeat && !blockedNow()) { if (document.pointerLockElement === el) document.exitPointerLock(); else el.requestPointerLock?.(); }
      if (e.code === 'KeyE' && !e.repeat) {
        const h = interactRef.hovered;
        const st = useGame.getState();
        if (!h || st.focus || st.panel) return;
        if (h.hold && h.enabled) interactRef.holdStart = performance.now();
        else useInteractable(h);
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code === 'KeyE') { interactRef.holdStart = undefined; interactRef.holdProgress = 0; }
    };
    const blur = () => { keys.clear(); drag = null; };
    const leave = () => { mouse.current.inside = false; };
    // laptop trackpads: two-finger swipe looks around (no click-drag needed)
    const wheel = (e: WheelEvent) => {
      if (blockedNow() || e.ctrlKey) return;
      e.preventDefault();
      const k = 0.0032 * useGame.getState().settings.sensitivity;
      look(e.deltaX, e.deltaY * 0.6, k);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('mousemove', onMove);
    document.addEventListener('pointerlockchange', onLock);
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('mouseleave', leave);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerlockchange', onLock);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('mouseleave', leave);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [gl, camera]);

  // focus: ease the camera toward the object, then restore the exact pose
  useEffect(() => {
    const it = focus ? interactRef.list.find((x) => x.id === focus) : undefined;
    const reduce = useGame.getState().settings.reducedMotion;
    if (it) {
      saved.current = { pos: pose.current.pos.clone(), yaw: pose.current.yaw, pitch: pose.current.pitch };
      const c = new THREE.Vector3(...it.center);
      const fromCam = camera.position.clone();
      if (it.id.startsWith('npc-')) {
        // people: turn to face them where you stand, never fly into their face
        const head = c.clone(); head.y += it.half[1] * 0.55;
        const m = new THREE.Matrix4().lookAt(fromCam, head, new THREE.Vector3(0, 1, 0));
        tween.current = { t: reduce ? 1 : 0, from: fromCam, to: fromCam.clone(), qFrom: camera.quaternion.clone(), qTo: new THREE.Quaternion().setFromRotationMatrix(m), back: false, dur: 0.35 };
        return;
      }
      const dir = fromCam.clone().sub(c); dir.y = 0; dir.normalize();
      const dist = Math.max(0.75, Math.min(1.3, Math.max(...it.half) * 2.6));
      const to = c.clone().add(dir.multiplyScalar(dist)); to.y = Math.max(1.0, Math.min(1.7, c.y + 0.25));
      const m = new THREE.Matrix4().lookAt(to, c, new THREE.Vector3(0, 1, 0));
      const qTo = new THREE.Quaternion().setFromRotationMatrix(m);
      tween.current = { t: reduce ? 1 : 0, from: fromCam, to, qFrom: camera.quaternion.clone(), qTo, back: false, dur: 0.35 };
    } else if (!saved.current) {
      tween.current = null;
    } else if (saved.current && tween.current && !tween.current.back) {
      const back = saved.current;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(back.pitch, back.yaw, 0, 'YXZ'));
      tween.current = { t: reduce ? 1 : 0, from: camera.position.clone(), to: back.pos.clone(), qFrom: camera.quaternion.clone(), qTo: q, back: true, dur: 0.25 };
      pose.current.pos.copy(back.pos); pose.current.yaw = back.yaw; pose.current.pitch = back.pitch;
      saved.current = null;
    }
  }, [focus, camera]);

  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const tmpRay = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useGame.getState();
    const v = st.view;
    if (!v) return;
    // interactables
    interactRef.list = allInteractables(v);

    // lens: widen on narrow (portrait) screens; re-frame the current view when the shape changes
    const pc = camera as THREE.PerspectiveCamera;
    const aspect = pc.aspect || 1.6;
    const fov = lensFor(aspect);
    if (Math.abs(pc.fov - fov) > 0.05) { pc.fov = fov; pc.updateProjectionMatrix(); }
    if (lastAspect.current && Math.abs(aspect - lastAspect.current) > 0.05 && !st.focus && !bus.req && anchor.current) {
      const cur = STATIONS.find((x) => x.id === st.station);
      if (cur) { bus.req = resolveStation(cur, v.subject); bus.req = { ...bus.req, id: '__reframe' + bus.req.id }; }
    }
    lastAspect.current = aspect;

    // a focus tween that lost its focus (hot reload, a panel closed mid-glide) must never pin the camera
    if (tween.current && !tween.current.back && !st.focus) tween.current = null;

    // station jump: a short eased glide (an arc over the desks, through the closet door), then you are there
    if (bus.req && !st.focus) {
      const raw = bus.req; bus.req = null;
      const reframe = raw.id.startsWith('__reframe');
      const r = reframe ? { ...raw, id: raw.id.slice(9) } : raw;
      saved.current = null;
      const f = framed(r, aspect);
      const to = f.pos;
      const qTo = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ'));
      const instant = reframe || reducedMotion(st.settings.reducedMotion);
      const from = camera.position.clone();
      const dist = from.distanceTo(to);
      let ctrl: THREE.Vector3 | undefined;
      if (inCloset(from) !== inCloset(to)) {
        // through the doorway, not the wall: the curve's midpoint lands in the door gap
        const door = new THREE.Vector3(CLOSET.minX - 0.05, 1.5, (CLOSET.doorZ[0] + CLOSET.doorZ[1]) / 2);
        ctrl = door.multiplyScalar(2).sub(from.clone().add(to).multiplyScalar(0.5));
      } else if (dist > 2) {
        ctrl = from.clone().add(to).multiplyScalar(0.5);
        ctrl.y = Math.min(2.5, Math.max(from.y, to.y) + 0.12 * dist);
      }
      const dur = THREE.MathUtils.clamp(0.55 + dist * 0.035, 0.6, 0.9);
      tween.current = { t: instant ? 1 : 0, from, to, qFrom: camera.quaternion.clone(), qTo, back: true, dur, io: true, ctrl, station: r.id };
      pose.current.pos.copy(to); pose.current.yaw = f.yaw; pose.current.pitch = f.pitch;
      anchor.current = { yaw: f.yaw, pitch: f.pitch };
    }
    // focus / station tween
    const tw = tween.current;
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      // ease in-out (quint-ish) for station cuts; ease-out for focus moves. Both land exactly and stop.
      const e = tw.io ? (tw.t < 0.5 ? 8 * tw.t ** 4 : 1 - (-2 * tw.t + 2) ** 4 / 2) : 1 - Math.pow(1 - tw.t, 3);
      if (tw.ctrl) {
        const u = 1 - e;
        camera.position.set(
          u * u * tw.from.x + 2 * u * e * tw.ctrl.x + e * e * tw.to.x,
          u * u * tw.from.y + 2 * u * e * tw.ctrl.y + e * e * tw.to.y,
          u * u * tw.from.z + 2 * u * e * tw.ctrl.z + e * e * tw.to.z,
        );
      } else camera.position.lerpVectors(tw.from, tw.to, e);
      camera.quaternion.slerpQuaternions(tw.qFrom, tw.qTo, e);
      if (tw.t >= 1 && tw.back) {
        if (tw.station) { bus.settledAt = performance.now(); bus.settledId = tw.station; }
        tween.current = null;
      }
      if (st.focus || tween.current) return;
    }

    // movement (disabled while a panel is open)
    const blocked = !!(st.panel || st.caseOpen || st.guideOpen || st.controlsOpen || st.pauseOpen || st.story);
    if (!blocked) {
      const p = pose.current;
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if (keys.has('KeyQ') || keys.has('ArrowLeft')) p.yaw += dt * 1.9;
      if (keys.has('ArrowRight')) p.yaw -= dt * 1.9;
      if (keys.has('KeyR') && !keys.has('ShiftLeft')) p.yaw -= dt * 1.8;
      if (f || r) {
        const speed = (keys.has('ShiftLeft') ? 3.2 : 2.0) * dt;
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        const dx = (-sin * f + cos * r) * speed;
        const dz = (-cos * f - sin * r) * speed;
        const rad = 0.28;
        const tryMove = (nx: number, nz: number) => {
          if (nx < ROOM.minX + rad || nx > ROOM.maxX - rad || nz < ROOM.minZ + rad || nz > ROOM.maxZ - rad) return false;
          for (const [x0, z0, x1, z1] of COLLIDERS) if (nx > x0 - rad && nx < x1 + rad && nz > z0 - rad && nz < z1 + rad) return false;
          return true;
        };
        if (tryMove(p.pos.x + dx, p.pos.z)) p.pos.x += dx;
        if (tryMove(p.pos.x, p.pos.z + dz)) p.pos.z += dz;
        anchor.current = null; // walking frees the view
      }
      clampLook();
      // subtle head bob that stops when you stop
      const moving = f !== 0 || r !== 0;
      const bob = moving && !st.settings.reducedMotion ? Math.sin(performance.now() / 160) * 0.018 : 0;
      if (f || r) p.pos.y = THREE.MathUtils.lerp(p.pos.y, EYE, Math.min(1, dt * 6));
      camera.position.set(p.pos.x, p.pos.y + bob, p.pos.z);
      camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
    }

    // what are we looking at?
    camera.getWorldDirection(tmpDir);
    const o: V3 = [camera.position.x, camera.position.y, camera.position.z];
    const locked = document.pointerLockElement === gl.domElement;
    let d: V3 = [tmpDir.x, tmpDir.y, tmpDir.z];
    if (!locked) {
      if (!mouse.current.inside) d = [0, 0, 0];
      else { tmpRay.set(mouse.current.x, mouse.current.y, 0.5).unproject(camera).sub(camera.position).normalize(); d = [tmpRay.x, tmpRay.y, tmpRay.z]; }
    }
    // the cursor can reach anything in the room you can see; the camera flies over and back
    let best: Interactable | undefined; let bestT = locked ? 2.4 : 7.5;
    if (!blocked && (d[0] || d[1] || d[2])) for (const it of interactRef.list) { const t = rayBox(o, d, it.center, it.half); if (t >= 0 && t < bestT) { bestT = t; best = it; } }
    if (best?.id !== interactRef.hovered?.id) { interactRef.hovered = best; interactRef.holdStart = undefined; st.set({ hover: best?.id }); if (!locked) gl.domElement.style.cursor = best ? (best.enabled ? 'pointer' : 'not-allowed') : ''; }
    else interactRef.hovered = best;
    // hold-to-use
    if (interactRef.holdStart && best?.hold) {
      const prog = (performance.now() - interactRef.holdStart) / (best.hold * 1000);
      interactRef.holdProgress = prog;
      if (prog >= 1) { interactRef.holdStart = undefined; interactRef.holdProgress = 0; useInteractable(best); }
    }

    setListener(camera.position.x, camera.position.y, camera.position.z, tmpDir.x, tmpDir.z);
    if (st.mode === 'coop' && performance.now() - lastPose.current > 120) {
      lastPose.current = performance.now();
      net.pose({ p: [camera.position.x, camera.position.y, camera.position.z], r: pose.current.yaw, look: best?.id });
    }
  });

  return <Affordance />;
}

if (import.meta.env.DEV) (window as unknown as { __sr: unknown }).__sr = { interactRef, useGame, bus, gotoStation };
