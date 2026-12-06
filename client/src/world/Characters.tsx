import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useGame } from '../store';
import { personSpot, seatOf } from './interactables';
import { ev, liveOf } from './live';
import type { V3 } from './layout';
import { interactRef } from './Player';

const C = (n: string) => `${import.meta.env.BASE_URL}assets/characters/${n}.glb`;
const CLIP = (n: string) => `CharacterArmature|${n}`;

/** Muted, office-appropriate recolours so the stylised figures read as colleagues, not mascots. */
export const OUTFITS: Record<string, Record<string, string>> = {
  amina: { Suit: '#2f3b4a', Shirt: '#e9ecef', Tie: '#3fa39a', Hair: '#1d1714', Skin: '#b98a6a', Shoes: '#1a1a1a', Pants: '#2f3b4a' },
  daniel: { Shirt: '#5b7a99', Pants: '#3a4450', Hair: '#121212', Skin: '#d9b08f', Shoes: '#2a2a2a' },
  rin: { Shirt: '#c9a978', Pants: '#3d4a5a', Hair: '#2a1d18', Skin: '#c79b7a', Shoes: '#222' },
  arif: { Suit: '#3a4652', Shirt: '#dfe8ef', Tie: '#6f8fb0', Hair: '#141414', Skin: '#a8795b', Shoes: '#1a1a1a', Pants: '#3a4652' },
};

type Cue = { key: string; kind: 'gesture' | 'lean' };
/** Shortest-way angle step from a toward b. */
const angTo = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const HOVER_TINT = new THREE.Color('#3fa39a');
const bone = (g: THREE.Object3D, n: string) => g.getObjectByName(n) ?? g.getObjectByName(n.replace('.', ''));

function Person({ file, who, target, seated, name, talking, cues = [] }: { file: string; who: string; target: { pos: V3; rotY: number }; seated: boolean; name: string; talking: boolean; cues?: Cue[] }) {
  const { scene, animations } = useGLTF(C(file));
  const tintMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const model = useMemo(() => {
    const m = skeletonClone(scene) as THREE.Object3D;
    tintMats.current = [];
    m.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((mat) => {
        const c = (mat as THREE.MeshStandardMaterial).clone();
        const key = Object.keys(OUTFITS[who] ?? {}).find((k) => c.name.toLowerCase().includes(k.toLowerCase()));
        if (key) c.color.set(OUTFITS[who][key]);
        c.roughness = 0.75;
        if (c.emissive) { c.emissive.copy(HOVER_TINT); c.emissiveIntensity = 0; tintMats.current.push(c); }
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    });
    return m;
  }, [scene, who]);
  const group = useRef<THREE.Group>(null);
  const { actions, mixer } = useAnimations(animations, group);
  const state = useRef<{ clip: string; pos: THREE.Vector3; init: boolean }>({ clip: '', pos: new THREE.Vector3(...target.pos), init: false });
  // hover tint, press dip, and the turn toward you while you talk (all ease to rest)
  const fx = useRef({ glow: 0, face: 0 });
  const play = (clip: string, once = false) => {
    if (state.current.clip === clip) return;
    const next = actions[CLIP(clip)];
    if (!next) return;
    const prev = state.current.clip ? actions[CLIP(state.current.clip)] : undefined;
    next.reset();
    if (once) { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
    next.fadeIn(0.25).play();
    prev?.fadeOut(0.25);
    state.current.clip = clip;
  };
  useEffect(() => () => { mixer.stopAllAction(); }, [mixer]);
  // One-shot reactions: each cue key plays once when it first changes, never on mount and never in a loop.
  const seen = useRef<Record<string, string>>(Object.fromEntries(cues.map((c) => [c.kind, c.key])));
  const beat = useRef<{ kind: Cue['kind']; start: number } | null>(null);
  const cueSig = cues.map((c) => `${c.kind}:${c.key}`).join('|');
  useEffect(() => {
    for (const c of cues) {
      if (seen.current[c.kind] === c.key) continue;
      seen.current[c.kind] = c.key;
      if (c.key && !useGame.getState().settings.reducedMotion) beat.current = { kind: c.kind, start: performance.now() };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueSig]);
  useFrame(({ camera }, rawDt) => {
    const g = group.current;
    if (!g) return;
    // the office pauses under pop-ups; a long first frame afterwards must not whip people round
    const dt = Math.min(rawDt, 1 / 30);
    // a camera station can sit right behind a seated colleague; never fill the view with their back
    g.visible = Math.hypot(camera.position.x - state.current.pos.x, camera.position.z - state.current.pos.z) > 0.8;
    const st = state.current;
    const tgt = new THREE.Vector3(...target.pos);
    if (!st.init) { st.pos.copy(tgt); st.init = true; }
    const d = tgt.clone().sub(st.pos); d.y = 0;
    const dist = d.length();
    if (dist > 0.05) {
      const step = Math.min(dist, 1.1 * dt);
      st.pos.add(d.normalize().multiplyScalar(step));
      const yaw = Math.atan2(d.x, d.z);
      g.rotation.y += angTo(g.rotation.y, yaw) * Math.min(1, dt * 8);
      play('Walk');
    } else {
      // standing people turn their whole body to face you while you talk; seated people turn head and torso
      const facing = talking && !seated ? Math.atan2(camera.position.x - st.pos.x, camera.position.z - st.pos.z) : target.rotY;
      g.rotation.y += angTo(g.rotation.y, facing) * Math.min(1, dt * (talking ? 4 : 5));
      play(seated ? 'SitDown' : 'Idle', seated);
    }
    g.position.copy(st.pos);
    const f = fx.current;
    const reduce = useGame.getState().settings.reducedMotion;
    // hover: the person themselves lights up a little (no box), then settles
    const hovered = useGame.getState().hover === `npc-${who}` && !useGame.getState().panel;
    const gTarget = hovered ? 1 : 0;
    if (f.glow !== gTarget) {
      f.glow += (gTarget - f.glow) * Math.min(1, dt * 14);
      if (Math.abs(f.glow - gTarget) < 0.01) f.glow = gTarget;
      for (const m of tintMats.current) m.emissiveIntensity = f.glow * 0.6;
    }
    // press: a 120 ms dip 0.97 → 1
    const pr = interactRef.press;
    const age = pr && pr.id === `npc-${who}` ? performance.now() - pr.at : Infinity;
    const k = age < 120 && !reduce ? 0.97 + 0.03 * (1 - (1 - age / 120) ** 2) : 1;
    if (g.scale.x !== k) g.scale.setScalar(k);
    // seated: head and torso swing toward the camera while talking (clamped, eased, settles to 0)
    const want = talking && seated ? THREE.MathUtils.clamp(angTo(g.rotation.y, Math.atan2(camera.position.x - st.pos.x, camera.position.z - st.pos.z)), -1.1, 1.1) : 0;
    f.face = reduce ? want : f.face + (want - f.face) * Math.min(1, dt * 4);
    if (Math.abs(f.face) > 0.002) {
      const torso = bone(g, 'Torso'), headB = bone(g, 'Head');
      if (torso) torso.rotation.y += f.face * 0.45;
      if (headB) headB.rotation.y += f.face * 0.4;
    }
    // gentle talk nod: settles when the conversation closes
    const head = g.getObjectByName('Head');
    if (head) head.rotation.x = talking ? Math.sin(performance.now() / 260) * 0.06 : THREE.MathUtils.lerp(head.rotation.x, 0, 0.1);
    // reaction beat, layered on top of the mixer's pose (the mixer has already run this frame)
    const b = beat.current;
    if (b) {
      const dur = b.kind === 'gesture' ? 1.8 : 2.4;
      const e = (performance.now() - b.start) / 1000 / dur;
      if (e >= 1) { beat.current = null; return; }
      const env = Math.sin(Math.PI * Math.min(1, e * 1.15)); // up, hold briefly, back down
      const torso = bone(g, 'Torso');
      if (b.kind === 'gesture') {
        if (torso) torso.rotation.y += 0.45 * env;
        const arm = bone(g, 'UpperArm.R'), fore = bone(g, 'LowerArm.R');
        if (arm) { arm.rotation.z += 0.9 * env; arm.rotation.x -= 0.5 * env; }
        if (fore) fore.rotation.z += 0.4 * env;
      } else {
        if (torso) torso.rotation.x -= 0.28 * env;
        const ab = bone(g, 'Abdomen');
        if (ab) ab.rotation.x -= 0.12 * env;
      }
    }
  });
  return (
    <group ref={group}>
      <primitive object={model} />
      <Billboard position={[0, seated ? 1.35 : 1.92, 0]}>
        <Text fontSize={0.075} color="#e9ecef" outlineWidth={0.006} outlineColor="#1c2a38" anchorY="bottom">{name}</Text>
      </Billboard>
    </group>
  );
}

export function Characters() {
  const view = useGame((s) => s.view)!;
  const panelArg = useGame((s) => (s.panel === 'talk' ? s.panelArg : undefined));
  const partner = useGame((s) => s.partner);
  const mode = useGame((s) => s.mode);
  const walk = useGame((s) => s.walk);
  const seat = seatOf(view);
  const coopLike = view.mode === 'coop';
  const live = liveOf(view);
  const cuesFor = (id: string): Cue[] => {
    const offline = id === live.subjectDesk ? (!live.subjectOnline ? 'off' : '') : '';
    const own = id === 'daniel' ? ev(view, 'EV-DANIEL-OFFLINE') : id === 'amina' ? ev(view, 'EV-AMINA-OFFLINE') : undefined;
    const cues: Cue[] = [{ kind: 'gesture', key: offline || (own ? own.id : '') }];
    if (id === 'amina') cues.push({ kind: 'lean', key: view.payroll === 'submitted' ? 'done' : '' });
    return cues;
  };
  const people: Array<{ id: string; file: string; name: string }> = [
    { id: 'amina', file: 'suit-female', name: 'Amina' },
    { id: 'daniel', file: 'casual-male', name: 'Daniel' },
  ].filter((p) => !(walk && p.id === 'daniel')); // 15:55: Daniel stepped away and left his screen unlocked
  // Rin is an NPC only once the solo player has moved to the IT seat
  if (!coopLike && seat === 'trainee') people.push({ id: 'rin', file: 'casual2-female', name: 'Rin' });
  return (
    <group>
      {people.map((p) => {
        const sp = personSpot(view, p.id);
        return <Person key={p.id} file={p.file} who={p.id} target={sp} seated={sp.seated} name={p.name} talking={panelArg === p.id} cues={cuesFor(p.id)} />;
      })}
      {coopLike && mode === 'coop' && partner && (
        <Person
          file={partner.role === 'employee' ? 'casual2-female' : 'suit-male'}
          who={partner.role === 'employee' ? 'rin' : 'arif'}
          target={{ pos: [partner.p[0], 0, partner.p[2]], rotY: partner.r + Math.PI }}
          seated={false}
          name={`${partner.name} · ${partner.role === 'employee' ? 'Employee' : 'IT trainee'}`}
          talking={false}
        />
      )}
    </group>
  );
}

for (const f of ['suit-female', 'casual-male', 'casual2-female', 'suit-male']) useGLTF.preload(C(f));
