// Small things on and under the desks that answer when you touch them: keyboards, mugs, a drawer
// that slides open and settles shut, Daniel's badge. Flavour only: nothing here is scored.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ClientView } from '@shared/types';
import { useGame } from '../store';
import { sfx } from '../audio';
import { DESKS, deskWorld, type V3 } from './layout';
import { bus, reducedMotion } from './press';
import { personSpot, seatOf, type Interactable } from './interactables';

const PEOPLE = ['rin', 'amina', 'daniel'] as const;
type Who = (typeof PEOPLE)[number];
const NAME: Record<Who, string> = { rin: 'Rin', amina: 'Amina', daniel: 'Daniel' };

const PART = {
  keyboard: [0, 0.785, 0.12] as V3,
  pedestal: [0.45, 0, -0.08] as V3,
  drawer: [0.45, 0.47, 0.15] as V3,
  badge: [-0.27, 0.772, 0.22] as V3,
};
const MUG: Record<Who, V3> = { rin: [-0.3, 0.77, -0.24], amina: [-0.3, 0.77, -0.02], daniel: [-0.32, 0.77, -0.08] };

const MUG_TEXT: Record<Who, string> = {
  rin: 'Your mug. Mostly empty.',
  amina: 'Kopi, still warm. The mug says "Payroll Friday survivor".',
  daniel: 'Teh tarik, gone cold. A sticker on the side: "It works on my machine".',
};
const DRAWER_TEXT: Record<Who, string> = {
  rin: 'Notepad, pens, and the staff handbook nobody reads.',
  amina: 'A stapler, a printed payroll checklist, a spare phone charger.',
  daniel: 'Cables, a USB-C hub, half a packet of biscuits.',
};

/** Drawer state lives outside React so the 3D drawer and the interactable agree without re-renders. */
export const drawerOpen: Record<string, boolean> = {};
const closeTimers: Record<string, number> = {};

const desk = (id: Who) => DESKS.find((d) => d.id === id)!;
const at = (id: Who, local: V3): V3 => deskWorld(desk(id), local);
const toast = (t: string) => useGame.getState().toast(t);

function keyboardLine(v: ClientView, id: Who): string {
  const walk = useGame.getState().walk;
  if (id === 'rin' && seatOf(v) === 'employee') return 'Your keyboard. Win+L locks the screen whenever you step away.';
  if (walk && id === 'daniel') return 'Unlocked and unattended. Daniel stepped away without pressing Win+L.';
  const sp = personSpot(v, id);
  const atDesk = Math.hypot(sp.pos[0] - at(id, [0, 0, 0.62])[0], sp.pos[2] - at(id, [0, 0, 0.62])[2]) < 0.3;
  if (atDesk && !(walk && id === 'daniel')) return `${NAME[id]} is typing. Their session is in use.`;
  return 'Locked: Win+L. The screen asks for a password.';
}

export function deskProps(v: ClientView): Interactable[] {
  const list: Interactable[] = [];
  const coop = v.mode === 'coop';
  for (const id of PEOPLE) {
    const mine = id === 'rin' && (seatOf(v) === 'employee' || coop);
    const kb = at(id, PART.keyboard);
    list.push({
      id: `kbd-${id}`, label: mine ? 'Your keyboard' : `${NAME[id]}'s keyboard`, verb: 'Check',
      center: kb, half: [0.21, 0.03, 0.08], enabled: true,
      use: () => toast(keyboardLine(v, id)),
    });
    const m = at(id, MUG[id]);
    list.push({
      id: `mug-${id}`, label: mine ? 'Your mug' : `${NAME[id]}'s mug`, verb: 'Look',
      center: [m[0], 0.825, m[2]], half: [0.06, 0.06, 0.06], enabled: true,
      use: () => toast(MUG_TEXT[id]),
    });
    const open = !!drawerOpen[id];
    const dr = at(id, PART.drawer);
    list.push({
      id: `drawer-${id}`, label: mine ? 'Your desk drawer' : `${NAME[id]}'s desk drawer`, verb: open ? 'Close' : 'Open',
      center: [dr[0], dr[1], dr[2] + (open ? 0.12 : 0)], half: [0.19, 0.08, open ? 0.2 : 0.07], enabled: true,
      use: () => {
        const now = !drawerOpen[id];
        drawerOpen[id] = now;
        sfx('ui-select', { volume: 0.25, pos: dr, rate: now ? 0.8 : 0.65 });
        window.clearTimeout(closeTimers[id]);
        if (now) {
          toast(`Inside: ${DRAWER_TEXT[id].charAt(0).toLowerCase()}${DRAWER_TEXT[id].slice(1)}`);
          closeTimers[id] = window.setTimeout(() => { drawerOpen[id] = false; }, 6000);
        }
      },
    });
  }
  const b = at('daniel', PART.badge);
  list.push({
    id: 'badge-daniel', label: "Daniel's staff badge", verb: 'Look',
    center: [b[0], 0.79, b[2]], half: [0.07, 0.03, 0.07], enabled: true,
    use: () => toast("Daniel's staff badge on its lanyard, left on the desk. It opens the Level 3 doors, so it should go where he goes."),
  });
  return list;
}

// ───────────────────────────── 3D

/** A damped wobble for a prop that was just clicked (0 when settled or under reduced motion). */
function useNudge(id: string, ms = 700) {
  return () => {
    const p = bus.press;
    if (p.id !== id) return 0;
    const age = performance.now() - p.at;
    if (age > ms || reducedMotion(useGame.getState().settings.reducedMotion)) return 0;
    const e = age / ms;
    return Math.sin(e * Math.PI * 5) * (1 - e) * (1 - e);
  };
}

function Mug({ id, position, color }: { id: string; position: V3; color: string }) {
  const g = useRef<THREE.Group>(null);
  const nudge = useNudge(id);
  useFrame(() => { if (g.current) { const k = nudge(); g.current.rotation.z = 0.14 * k; g.current.rotation.x = 0.06 * k; } });
  return (
    <group position={position} ref={g}>
      <mesh position={[0, 0.045, 0]} castShadow><cylinderGeometry args={[0.036, 0.032, 0.09, 20]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
      <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.031, 20]} /><meshStandardMaterial color="#5a3a22" roughness={0.3} /></mesh>
      <mesh position={[0.042, 0.048, 0]}><torusGeometry args={[0.022, 0.006, 8, 16]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
    </group>
  );
}

/** A pedestal with a top drawer that slides out toward the chair and eases shut again. */
function Pedestal({ id }: { id: Who }) {
  const drawer = useRef<THREE.Group>(null);
  const s = useRef({ z: 0 });
  useFrame((_, rawDt) => {
    const g = drawer.current;
    if (!g) return;
    const want = drawerOpen[id] ? 0.24 : 0;
    if (s.current.z === want) return; // settled: no work
    const reduce = useGame.getState().settings.reducedMotion;
    const z = reduce ? want : s.current.z + (want - s.current.z) * Math.min(1, Math.min(rawDt, 0.05) * 9);
    s.current.z = Math.abs(z - want) < 0.001 ? want : z;
    g.position.z = s.current.z;
  });
  const p = at(id, PART.pedestal);
  return (
    <group position={p}>
      <mesh position={[0, 0.29, 0]} castShadow receiveShadow><boxGeometry args={[0.36, 0.56, 0.44]} /><meshStandardMaterial color="#c9ccd0" roughness={0.7} /></mesh>
      {/* lower drawer fronts (fixed) */}
      <mesh position={[0, 0.27, 0.222]}><boxGeometry args={[0.33, 0.15, 0.008]} /><meshStandardMaterial color="#d7dade" roughness={0.6} /></mesh>
      <mesh position={[0, 0.1, 0.222]}><boxGeometry args={[0.33, 0.15, 0.008]} /><meshStandardMaterial color="#d7dade" roughness={0.6} /></mesh>
      <mesh position={[0, 0.27, 0.23]}><boxGeometry args={[0.1, 0.012, 0.012]} /><meshStandardMaterial color="#6d7680" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, 0.1, 0.23]}><boxGeometry args={[0.1, 0.012, 0.012]} /><meshStandardMaterial color="#6d7680" metalness={0.6} roughness={0.35} /></mesh>
      {/* the top drawer: front, tray and what is inside */}
      <group ref={drawer}>
        <mesh position={[0, 0.47, 0.222]}><boxGeometry args={[0.33, 0.12, 0.01]} /><meshStandardMaterial color="#dfe2e5" roughness={0.6} /></mesh>
        <mesh position={[0, 0.47, 0.232]}><boxGeometry args={[0.1, 0.012, 0.012]} /><meshStandardMaterial color="#6d7680" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.425, 0.02]}><boxGeometry args={[0.31, 0.008, 0.4]} /><meshStandardMaterial color="#a9aeb3" roughness={0.8} /></mesh>
        <mesh position={[-0.155, 0.46, 0.02]}><boxGeometry args={[0.008, 0.07, 0.4]} /><meshStandardMaterial color="#b9bec3" /></mesh>
        <mesh position={[0.155, 0.46, 0.02]}><boxGeometry args={[0.008, 0.07, 0.4]} /><meshStandardMaterial color="#b9bec3" /></mesh>
        <mesh position={[-0.06, 0.435, 0.1]} rotation={[0, 0.15, 0]}><boxGeometry args={[0.12, 0.012, 0.16]} /><meshStandardMaterial color={id === 'amina' ? '#f3f1ea' : '#e8d9a8'} roughness={0.9} /></mesh>
        <mesh position={[0.07, 0.437, 0.12]} rotation={[Math.PI / 2, 0, 0.5]}><cylinderGeometry args={[0.005, 0.005, 0.13, 8]} /><meshStandardMaterial color="#2a5a9a" /></mesh>
        {id === 'amina' && <mesh position={[0.06, 0.445, -0.06]}><boxGeometry args={[0.05, 0.03, 0.12]} /><meshStandardMaterial color="#3a3f45" metalness={0.4} roughness={0.4} /></mesh>}
        {id === 'daniel' && <mesh position={[0.05, 0.44, -0.06]}><boxGeometry args={[0.07, 0.02, 0.05]} /><meshStandardMaterial color="#555b62" /></mesh>}
      </group>
    </group>
  );
}

function Badge({ position }: { position: V3 }) {
  const g = useRef<THREE.Group>(null);
  const nudge = useNudge('badge-daniel', 600);
  useFrame(() => { if (g.current) { const k = nudge(); g.current.position.y = position[1] + 0.012 * Math.abs(k); g.current.rotation.y = 0.35 + 0.12 * k; } });
  return (
    <group position={position} rotation={[0, 0.35, 0]} ref={g}>
      <mesh position={[0, 0.003, 0]}><boxGeometry args={[0.054, 0.004, 0.086]} /><meshStandardMaterial color="#f4f6f7" roughness={0.5} /></mesh>
      <mesh position={[0, 0.0055, -0.012]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.046, 0.03]} /><meshStandardMaterial color="#3fa39a" roughness={0.6} /></mesh>
      <mesh position={[0, 0.003, 0.08]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.06, 0.004, 6, 24, Math.PI * 1.3]} /><meshStandardMaterial color="#1f3a5a" roughness={0.8} /></mesh>
    </group>
  );
}

export function DeskProps() {
  return (
    <group>
      <Mug id="mug-rin" position={at('rin', MUG.rin)} color="#e9ecef" />
      <Mug id="mug-amina" position={at('amina', MUG.amina)} color="#3fa39a" />
      <Mug id="mug-daniel" position={at('daniel', MUG.daniel)} color="#d0584f" />
      {PEOPLE.map((id) => <Pedestal key={id} id={id} />)}
      <Badge position={at('daniel', PART.badge)} />
    </group>
  );
}
