// Hover affordance for everything you can use in the room.
// Research-backed pattern (outline on hover, a prompt near the object, a press response) kept quiet:
// corner brackets around the hovered thing, one small label beside it, a 120 ms press dip on click.
// Nothing loops: the hover frame eases in and holds; the one next-step object pulses three times and then holds.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store';
import { buildInteractables, type Interactable } from './interactables';
import { interactRef, stationFor } from './Player';
import { STATIONS } from './layout';
import { bus } from './press';
import './world.css';

const TEAL = '#59c0b5';
const MUTED = '#8796a4';
const LAMP = '#e8a86a';

/** Short corner brackets on a unit box (each leg is 24% of its edge). */
function bracketSegments(): THREE.Vector3[] {
  const L = 0.24, pts: THREE.Vector3[] = [];
  for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) {
    const c = new THREE.Vector3(sx, sy, sz);
    pts.push(c.clone(), new THREE.Vector3(sx - Math.sign(sx) * L, sy, sz));
    pts.push(c.clone(), new THREE.Vector3(sx, sy - Math.sign(sy) * L, sz));
    pts.push(c.clone(), new THREE.Vector3(sx, sy, sz - Math.sign(sz) * L));
  }
  return pts;
}

const reducedNow = () => useGame.getState().settings.reducedMotion || document.documentElement.classList.contains('reduced');
const findById = (id: string | undefined): Interactable | undefined => {
  if (!id) return undefined;
  const l = interactRef.list;
  for (let i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return undefined;
};
const POOL = 32;
const REVEAL_POOL = 160;
/** Small props answer a click but are not the point of a view: they join the reveal pulse, not the steady glow. */
const isProp = (id: string) => /^(kbd|mug|drawer|badge)-/.test(id) || id === 'coffee';
const _box = new THREE.Box3();
const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _c = new THREE.Vector3();
const _sz = new THREE.Vector3();
/** Meshes of the real model that belong to an interactable: centred inside its box and not much bigger than it. */
function meshesFor(scene: THREE.Object3D, it: Interactable, out: THREE.Mesh[], keep = false, cap = POOL) {
  if (!keep) out.length = 0;
  const start = out.length;
  const [cx, cy, cz] = it.center, [hx, hy, hz] = it.half;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.userData.noGlow || !m.visible || out.length >= cap || out.length - start >= POOL) return;
    const g = m.geometry;
    if (!g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    _box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);
    _box.getCenter(_c); _box.getSize(_sz);
    if (Math.abs(_c.x - cx) > hx * 1.1 || Math.abs(_c.y - cy) > hy * 1.1 || Math.abs(_c.z - cz) > hz * 1.1) return;
    if (_sz.x > hx * 3.2 + 0.1 || _sz.y > hy * 3.2 + 0.1 || _sz.z > hz * 3.2 + 0.1) return;
    out.push(m);
  });
}

type Pool = { mat: THREE.MeshBasicMaterial; pool: THREE.Mesh[]; src: THREE.Mesh[]; id: string };
function makePool(color: string, size = POOL): Pool {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false });
  const pool = Array.from({ length: size }, () => { const m = new THREE.Mesh(undefined, mat); m.matrixAutoUpdate = false; m.visible = false; m.userData.noGlow = true; m.renderOrder = 8; m.frustumCulled = false; return m; });
  return { mat, pool, src: [], id: '' };
}
/** Show the pool over `n` source meshes (copies their world matrix; no allocation).
 *  `k` scales each copy about its own centre (the press "pop"). */
function placePool(p: Pool, n: number, k = 1) {
  for (let i = 0; i < p.pool.length; i++) {
    const gm = p.pool[i];
    if (i < n) {
      const src = p.src[i]; gm.geometry = src.geometry;
      if (k !== 1) {
        if (!src.geometry.boundingBox) src.geometry.computeBoundingBox();
        src.geometry.boundingBox!.getCenter(_c).applyMatrix4(src.matrixWorld);
        _m.makeTranslation(-_c.x, -_c.y, -_c.z).premultiply(_t.makeScale(k, k, k)).premultiply(_t.makeTranslation(_c.x, _c.y, _c.z));
        gm.matrix.multiplyMatrices(_m, src.matrixWorld);
      } else gm.matrix.copy(src.matrixWorld);
      gm.matrixWorldNeedsUpdate = true; gm.visible = true;
    } else gm.visible = false;
  }
}

/** Risk Walk find-help: `ask` is set by H (or anything else that wants to point the way). */
export const findHelp = { ask: 0 };
const HELP_AFTER = 25, NUDGE_AFTER = 50; // seconds without a new examine

type LineRef = { material: THREE.Material & { opacity: number; color: THREE.Color } } | null;

export function Affordance() {
  const hover = useGame((s) => s.hover);
  const view = useGame((s) => s.view);
  const walk = useGame((s) => s.walk);
  const locked = useGame((s) => s.locked);
  const modal = useGame((s) => !!(s.focus || s.panel || s.caseOpen || s.controlsOpen || s.pauseOpen || s.story));
  const segs = useMemo(bracketSegments, []);
  const { scene, camera } = useThree();
  // Per-mesh glow: a pooled additive copy of each matched mesh, drawn over the real model.
  // Two pools: teal for hover, warm for the one next-step / find-help object.
  const glow = useMemo(() => makePool(TEAL), []);
  const aglow = useMemo(() => makePool(LAMP), []);
  // the "here is what you can use" reveal when a view settles: main objects keep a faint steady glow, props only pulse
  const rmain = useMemo(() => makePool(TEAL, REVEAL_POOL), []);
  const rprop = useMemo(() => makePool(TEAL, REVEAL_POOL), []);
  useEffect(() => {
    const root = new THREE.Group(); root.userData.noGlow = true;
    root.add(...glow.pool, ...aglow.pool, ...rmain.pool, ...rprop.pool);
    scene.add(root);
    return () => { scene.remove(root); };
  }, [scene, glow, aglow, rmain, rprop]);
  const reveal = useRef({ at: -1, start: 0, ids: '' });
  const tagEl = useRef<HTMLDivElement>(null);
  const { size } = useThree();
  // Risk Walk find-help: H asks for it straight away
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyH' || e.repeat || (e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      if (useGame.getState().walk) findHelp.ask = performance.now();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const glint = useRef<THREE.PointLight>(null);
  // verbs can change while hovered (Open → Close on a drawer); re-render the label only when they do
  const [, setVerb] = useState('');
  const lastVerb = useRef('');

  const frame = useRef<THREE.Group>(null);
  const frameLine = useRef<LineRef>(null);
  const fill = useRef<THREE.Mesh>(null);
  const fillMat = useRef<THREE.MeshBasicMaterial>(null);
  const att = useRef<THREE.Group>(null);
  const attLine = useRef<LineRef>(null);
  const tag = useRef<THREE.Group>(null);
  const s = useRef({ shownId: '' as string, o: 0, attId: '' as string, attStart: 0, helpCount: -1, idle: 0, nudged: false, ask: 0 });

  // Attention: the first enabled thing that wants it gets the frame; any others keep a still chevron.
  const attention = view && !walk ? buildInteractables(view).filter((x) => x.attention && x.enabled) : [];
  const primary = attention[0];

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useGame.getState();
    const now = performance.now();
    const reduce = reducedNow();
    const blocked = !!(st.focus || st.panel || st.caseOpen || st.controlsOpen || st.pauseOpen || st.story);
    const press = interactRef.press;
    const pressAge = press ? now - press.at : Infinity;
    const pressing = pressAge < 160;
    const popping = pressAge < 420;

    // ── reveal: once per settled view, a soft teal breath over everything usable in the picture
    const rv = reveal.current;
    if (rv.at !== bus.settledAt) {
      rv.at = bus.settledAt; rv.start = now;
      rmain.src.length = 0; rprop.src.length = 0;
      const l = interactRef.list;
      for (let i = 0; i < l.length; i++) {
        const x = l[i];
        if (!x.enabled || x.id.startsWith('npc-') || x.id.startsWith('hs:')) continue;
        _c.set(x.center[0], x.center[1], x.center[2]);
        if (_c.distanceTo(camera.position) > 7.5) continue;
        _c.project(camera);
        if (_c.z > 1 || Math.abs(_c.x) > 1.05 || Math.abs(_c.y) > 1.05) continue;
        meshesFor(scene, x, isProp(x.id) ? rprop.src : rmain.src, true, REVEAL_POOL);
      }
    }
    {
      const t = (now - rv.start) / 1200;
      const pulse = t < 1 ? (reduce ? 0.7 : Math.sin(Math.PI * Math.min(1, t * 1.15))) : 0;
      const showR = !blocked && rv.at > 0;
      placePool(rmain, showR ? rmain.src.length : 0);
      placePool(rprop, showR && t < 1 ? rprop.src.length : 0);
      rmain.mat.opacity = 0.035 + 0.17 * Math.max(0, pulse);
      rprop.mat.opacity = 0.15 * Math.max(0, pulse);
    }

    // ── hover frame
    const it = findById(st.hover) ?? (popping ? findById(press!.id) : undefined);
    const f = frame.current;
    if (f) {
      const want = it && (!blocked || popping) ? 1 : 0;
      if (it && it.id !== s.current.shownId) { s.current.shownId = it.id; s.current.o = reduce ? 1 : 0.15; }
      const o = s.current.o;
      const next = reduce ? want : o + (want - o) * Math.min(1, dt * (want ? 16 : 22));
      s.current.o = Math.abs(next - want) < 0.01 ? want : next;
      f.visible = s.current.o > 0.001 && !!findById(s.current.shownId);
      const shown = findById(s.current.shownId);
      // match the real meshes once per hovered object, not every frame
      if (shown && glow.id !== shown.id) {
        glow.id = shown.id;
        if (shown.id.startsWith('npc-')) glow.src.length = 0; else meshesFor(scene, shown, glow.src);
      }
      const nGlow = shown && shown.enabled ? glow.src.length : 0;
      // press pop: the glow shell swells 6% and settles back over 420 ms (none under reduced motion)
      let pop = 1;
      if (press && shown && press.id === shown.id && popping && !reduce) { const e = pressAge / 420; pop = 1 + 0.06 * Math.sin(Math.PI * e) * (1 - e); }
      placePool(glow, f.visible ? nGlow : 0, pop);
      if (nGlow) {
        // used: a brighter flash that settles back (the thing "wakes"); hovered: a soft steady tint
        const flash = press && shown && press.id === shown.id && pressAge < 380 && !reduce ? 1 - pressAge / 380 : 0;
        glow.mat.opacity = s.current.o * (0.16 + 0.42 * flash);
      }
      // the box frame is only a fallback: people glow themselves, matched models glow per mesh
      f.visible = f.visible && !!shown && !shown.id.startsWith('npc-') && !nGlow;
      if (f.visible && shown) {
        // press dip: 0.97 → 1 over 120 ms, eased out
        let k = 1;
        if (press && press.id === shown.id && pressAge < 120 && !reduce) { const e = pressAge / 120; k = 0.97 + 0.03 * (1 - (1 - e) * (1 - e)); }
        f.position.set(shown.center[0], shown.center[1], shown.center[2]);
        f.scale.set((shown.half[0] * 2 + 0.05) * k, (shown.half[1] * 2 + 0.05) * k, (shown.half[2] * 2 + 0.05) * k);
        const ln = frameLine.current;
        if (ln) {
          ln.material.color.set(shown.enabled ? TEAL : MUTED);
          ln.material.opacity = s.current.o * (shown.enabled ? (pressing ? 1 : 0.92) : 0.55);
        }
        if (fillMat.current && fill.current) {
          fill.current.visible = shown.enabled;
          fillMat.current.opacity = s.current.o * (pressing ? 0.1 : 0.045);
        }
      }
    }

    // ── Risk Walk find-help: after 25 s without a new examine (or on H) the next unexamined thing lights up
    let p: Interactable | undefined;
    if (st.walk) {
      const hs = s.current;
      if (hs.helpCount !== st.examined.length) { hs.helpCount = st.examined.length; hs.idle = 0; hs.nudged = false; }
      if (!blocked) hs.idle += dt;
      if (findHelp.ask !== hs.ask) { hs.ask = findHelp.ask; hs.idle = Math.max(hs.idle, HELP_AFTER); }
      if (hs.idle >= HELP_AFTER) {
        const l = interactRef.list;
        for (let i = 0; i < l.length && !p; i++) {
          const x = l[i];
          if (x.id.startsWith('hs:') && !st.examined.includes(x.id.slice(3)) && !st.notebook.some((e) => e.hotspotId === x.id.slice(3))) p = x;
        }
        if (p && hs.idle >= NUDGE_AFTER && !hs.nudged && !blocked) {
          hs.nudged = true;
          const camId = stationFor(p.center, 'trainee', undefined, true);
          const idx = STATIONS.findIndex((x) => x.id === camId);
          if (idx >= 0) st.toast(`Stuck? Try Cam ${idx + 1} · ${STATIONS[idx].label}. Look for the warm glow.`);
        }
      }
    } else if (primary) p = findById(primary.id) ?? primary;

    // ── attention: the warm glow on the exact mesh, three gentle breaths, then steady
    const a = att.current;
    if (p && (p.id !== s.current.attId || s.current.attStart < bus.settledAt)) { s.current.attId = p.id; s.current.attStart = now; }
    const showAtt = !!p && !blocked && st.hover !== p.id;
    let breath = 0;
    if (showAtt && p) {
      const t = (now - s.current.attStart) / 900; // one breath = 0.9 s
      breath = !reduce && t < 3 ? Math.sin(Math.PI * (t % 1)) : 0;
      if (aglow.id !== p.id) { aglow.id = p.id; if (p.id.startsWith('npc-')) aglow.src.length = 0; else meshesFor(scene, p, aglow.src); }
    }
    const nA = showAtt ? aglow.src.length : 0;
    placePool(aglow, nA);
    aglow.mat.opacity = 0.24 + 0.24 * breath; // next objective: a steady warm glow, stronger than the teal reveal
    if (a) {
      a.visible = showAtt && (!nA || st.walk); // brackets when no meshes matched, and always for small Risk Walk details
      if (a.visible && p) {
        const k = 1 + 0.06 * breath;
        a.position.set(p.center[0], p.center[1], p.center[2]);
        a.scale.set((p.half[0] * 2 + 0.08) * k, (p.half[1] * 2 + 0.08) * k, (p.half[2] * 2 + 0.08) * k);
        if (attLine.current) attLine.current.material.opacity = 0.5 + 0.4 * breath;
      }
    }
    // a small warm light glint over find-help targets in the walk (always mounted, so no shader rebuilds)
    const gl = glint.current;
    if (gl) {
      const on = showAtt && st.walk && p;
      gl.intensity = on ? (reduce ? 2.4 : 2.4 + 3 * breath) : 0;
      if (on && p) gl.position.set(p.center[0], p.center[1] + p.half[1] + 0.18, p.center[2]);
    }

    // ── label: a small paper card by the cursor (flips left / up near the edges)
    const te = tagEl.current;
    if (te) {
      te.classList.toggle('flip-x', bus.cursor.x > size.width - 300);
      te.classList.toggle('flip-y', bus.cursor.y > size.height - 120);
    }
    const g = tag.current;
    const h = findById(st.hover);
    if (h && h.verb !== lastVerb.current) { lastVerb.current = h.verb; setVerb(h.verb); }
    if (g && h) {
      // above the object when that is on screen and clear of the top panels; otherwise on the object itself
      const top = h.center[1] + h.half[1] + (h.id.startsWith('npc-') ? -0.1 : 0.03); // people: just over the head
      _c.set(h.center[0], top, h.center[2]).project(camera);
      if (_c.y > 0.5 || _c.z > 1 || Math.abs(_c.x) > 0.85) g.position.set(h.center[0], h.center[1] + h.half[1] * 0.35, h.center[2]);
      else g.position.set(h.center[0], top, h.center[2]);
    }
  });

  const it = hover ? interactRef.list.find((x) => x.id === hover) : undefined;
  const showTag = !!it && !modal && !locked;

  return (
    <group>
      <group ref={frame} visible={false}>
        <Line ref={frameLine as never} userData={{ noGlow: true }} points={segs} segments color={TEAL} lineWidth={2.4} transparent opacity={0} depthTest={false} renderOrder={10} />
        <mesh ref={fill} renderOrder={9} userData={{ noGlow: true }}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial ref={fillMat} color={TEAL} transparent opacity={0} depthWrite={false} depthTest={false} toneMapped={false} />
        </mesh>
      </group>
      <pointLight ref={glint} color={LAMP} intensity={0} distance={1.4} decay={2} />
      <group ref={att} visible={false}>
        <Line ref={attLine as never} userData={{ noGlow: true }} points={segs} segments color={LAMP} lineWidth={2} transparent opacity={0.5} depthTest={false} renderOrder={10} />
      </group>
      {attention.slice(1).map((x) => (
        <mesh key={x.id} userData={{ noGlow: true }} position={[x.center[0], x.center[1] + x.half[1] + 0.2, x.center[2]]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.045, 0.09, 4]} />
          <meshBasicMaterial color={TEAL} toneMapped={false} />
        </mesh>
      ))}
      <group ref={tag}>
        {showTag && it && (
          <Html pointerEvents="none" zIndexRange={[16, 0]} style={{ pointerEvents: 'none' }} calculatePosition={() => [bus.cursor.x, bus.cursor.y]}>
            <div key={it.id} ref={tagEl} className={`w-tag${it.enabled ? '' : ' off'}${it.attention ? ' next' : ''}`} role="status">
              <span className="w-verb">{it.hold && it.enabled ? `Hold · ${it.verb}` : it.verb}</span>
              <span className="w-sep" aria-hidden> · </span>
              <span className="w-label">{it.label}</span>
              {!it.enabled && it.reason && <span className="w-why">{it.reason}</span>}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
