// Procedural detail for the hardware the camera views frame: monitors, PC towers, the closet rack.
// Light on purpose: shared materials, a few canvas textures for vents and ports, one instanced mesh per
// repeated part. No new assets.
import { useMemo, type ReactNode } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

type V3 = [number, number, number];

// ───────────────────────────── shared materials and textures (made once)
let mats: ReturnType<typeof makeMats> | undefined;
function makeMats() {
  const std = (color: string, roughness = 0.5, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    shell: std('#1b2026', 0.42, 0.25),
    shellLight: std('#2a3138', 0.5, 0.3),
    bezel: std('#0e1114', 0.3, 0.1),
    stand: std('#3a4148', 0.35, 0.65),
    chrome: std('#9aa3ab', 0.25, 0.85),
    cable: std('#15181b', 0.7, 0),
    port: std('#07090b', 0.8, 0),
    rail: std('#2b333b', 0.45, 0.6),
    paper: std('#f4f1ea', 0.95, 0),
    paper2: std('#e9eef2', 0.95, 0),
    ledWhite: new THREE.MeshBasicMaterial({ color: '#e8f1ff', toneMapped: false }),
    ledGreen: new THREE.MeshBasicMaterial({ color: '#5fd39b', toneMapped: false }),
    ledAmber: new THREE.MeshBasicMaterial({ color: '#e0a23a', toneMapped: false }),
    ledBlue: new THREE.MeshBasicMaterial({ color: '#6fb5ff', toneMapped: false }),
    vent: new THREE.MeshStandardMaterial({ map: ventTexture(), roughness: 0.6, metalness: 0.3, transparent: true }),
    rackHoles: new THREE.MeshStandardMaterial({ map: railTexture(), roughness: 0.5, metalness: 0.5 }),
    grille: new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.55, metalness: 0.4 }),
  };
}
export const hw = () => (mats ??= makeMats());

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
/** Hexagonal-ish vent perforation on a dark ground. */
function ventTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#20262c'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#07090b';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc(x * 8 + (y % 2 ? 4 : 0) + 2, y * 8 + 4, 2.3, 0, Math.PI * 2); g.fill(); }
  });
}
/** Rack rail: square cage-nut holes every U. */
function railTexture() {
  return canvasTex(32, 256, (g) => {
    g.fillStyle = '#39424b'; g.fillRect(0, 0, 32, 256);
    g.fillStyle = '#0b0e11';
    for (let i = 0; i < 16; i++) g.fillRect(11, i * 16 + 5, 10, 6);
  }, [1, 6]);
}
/** Server front grille: horizontal slots. */
function grilleTexture() {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = '#2e363e'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#0b0e11';
    for (let y = 8; y < 60; y += 7) for (let x = 10; x < 246; x += 26) g.fillRect(x, y, 20, 3);
  });
}

// ───────────────────────────── monitor
/** A slim desk monitor: rounded shell, thin bezel and chin, a back hump, a tilted neck on a round foot, a cable to the desk.
 *  Children are drawn on the panel face (the screen texture and flash). Local origin = desk surface. */
export function Monitor({ children, power = true }: { children?: ReactNode; power?: boolean }) {
  const m = hw();
  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.2, -0.05), new THREE.Vector3(0, 0.1, -0.1), new THREE.Vector3(0.05, 0.004, -0.16), new THREE.Vector3(0.2, 0.004, -0.2)]);
    return new THREE.TubeGeometry(curve, 16, 0.0045, 6, false);
  }, []);
  return (
    <group>
      {/* foot and neck */}
      <mesh position={[0, 0.006, -0.01]} scale={[1, 1, 0.7]} castShadow receiveShadow material={m.stand}><cylinderGeometry args={[0.11, 0.115, 0.012, 32]} /></mesh>
      <mesh position={[0, 0.15, -0.045]} rotation={[-0.09, 0, 0]} castShadow material={m.stand}><boxGeometry args={[0.05, 0.27, 0.02]} /></mesh>
      <mesh position={[0, 0.2, -0.058]} rotation={[-0.09, 0, 0]} material={m.port}><boxGeometry args={[0.022, 0.03, 0.008]} /></mesh>
      <mesh geometry={cable} material={m.cable} />
      {/* panel: shell, back hump, bezel face, chin */}
      <RoundedBox args={[0.575, 0.355, 0.024]} radius={0.007} smoothness={3} position={[0, 0.3, 0]} castShadow material={m.shell} />
      <RoundedBox args={[0.3, 0.2, 0.03]} radius={0.012} smoothness={3} position={[0, 0.29, -0.022]} material={m.shellLight} />
      <mesh position={[0, 0.3, 0.0122]} material={m.bezel}><planeGeometry args={[0.565, 0.345]} /></mesh>
      <mesh position={[0, 0.137, 0.0124]} material={m.shellLight}><planeGeometry args={[0.565, 0.018]} /></mesh>
      <mesh position={[0.25, 0.137, 0.0128]} material={power ? m.ledWhite : m.port}><circleGeometry args={[0.0025, 10]} /></mesh>
      {children}
    </group>
  );
}

// ───────────────────────────── tower
/** Detail for the PC tower body (0.2 × 0.44 × 0.44, front at +z): rounded case, mesh front, drive bay,
 *  power button with a ring LED, two USB ports, side vent, feet. The asset sticker stays in Office. */
export function TowerDetail({ led }: { led: 'ok' | 'isolated' | 'off' }) {
  const m = hw();
  const ring = led === 'ok' ? m.ledBlue : led === 'isolated' ? m.ledAmber : m.port;
  return (
    <group>
      <RoundedBox args={[0.2, 0.44, 0.44]} radius={0.012} smoothness={3} position={[0, 0.235, 0]} castShadow receiveShadow material={m.shell} />
      {/* front: mesh panel with a solid top strip */}
      <mesh position={[0, 0.2, 0.2205]} material={m.vent}><planeGeometry args={[0.17, 0.3]} /></mesh>
      <mesh position={[0, 0.405, 0.2205]} material={m.shellLight}><planeGeometry args={[0.18, 0.07]} /></mesh>
      <mesh position={[0, 0.425, 0.2215]} material={m.port}><planeGeometry args={[0.13, 0.008]} /></mesh>
      {/* power button + ring light */}
      <mesh position={[0.055, 0.395, 0.2215]} material={ring}><ringGeometry args={[0.009, 0.012, 20]} /></mesh>
      <mesh position={[0.055, 0.395, 0.222]} material={m.shell}><circleGeometry args={[0.009, 20]} /></mesh>
      {/* two USB ports and an audio jack */}
      <mesh position={[-0.05, 0.392, 0.2215]} material={m.port}><planeGeometry args={[0.016, 0.006]} /></mesh>
      <mesh position={[-0.05, 0.382, 0.2215]} material={m.port}><planeGeometry args={[0.016, 0.006]} /></mesh>
      <mesh position={[-0.02, 0.387, 0.2215]} material={m.port}><circleGeometry args={[0.003, 10]} /></mesh>
      {/* side vent (the side away from the sticker) */}
      <mesh position={[-0.1005, 0.3, -0.06]} rotation={[0, -Math.PI / 2, 0]} material={m.vent}><planeGeometry args={[0.2, 0.14]} /></mesh>
      {/* feet */}
      {[[-0.07, -0.18], [0.07, -0.18], [-0.07, 0.18], [0.07, 0.18]].map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, 0.006, z]} material={m.port}><boxGeometry args={[0.03, 0.012, 0.03]} /></mesh>
      ))}
      {/* power cable out of the back */}
      <mesh position={[0, 0.33, -0.235]} rotation={[Math.PI / 2, 0, 0]} material={m.cable}><cylinderGeometry args={[0.006, 0.006, 0.05, 8]} /></mesh>
    </group>
  );
}

// ───────────────────────────── network rack
const PORTS = 24;
/** Front detail for the closet rack (front face at local x = -0.28, facing -x): rails with cage holes,
 *  a 24-port patch panel, patch leads down to the switch, two servers with lit drive bays, a cable bundle up to the tray. */
export function RackDetail({ online }: { online: boolean }) {
  const m = hw();
  const portGeo = useMemo(() => new THREE.BoxGeometry(0.012, 0.016, 0.022), []);
  const ports = useMemo(() => {
    const mesh = new THREE.InstancedMesh(portGeo, m.port, PORTS);
    const o = new THREE.Object3D();
    for (let i = 0; i < PORTS; i++) {
      const row = i < 12 ? 0 : 1, col = i % 12;
      o.position.set(-0.292, 1.112 + (row ? -0.024 : 0.0), -0.34 + col * 0.062);
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }
    mesh.userData.noGlow = true;
    return mesh;
  }, [m, portGeo]);
  const leads = useMemo(() => {
    const cols = ['#2f7fd1', '#2f7fd1', '#e0a23a', '#3fa39a', '#d0584f', '#2f7fd1'];
    return cols.map((c, i) => {
      const z = -0.34 + i * 0.124;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.3, 1.11, z), new THREE.Vector3(-0.345, 1.14, z + 0.01), new THREE.Vector3(-0.35, 1.19, z - 0.01), new THREE.Vector3(-0.305, 1.225, -0.36 + i * 0.13)]);
      return { geo: new THREE.TubeGeometry(curve, 12, 0.004, 6, false), mat: new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }) };
    });
  }, []);
  const bundle = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.2, 2.0, 0.42), new THREE.Vector3(-0.22, 2.25, 0.44), new THREE.Vector3(-0.1, 2.55, 0.45), new THREE.Vector3(0.2, 2.62, 0.45)]);
    return new THREE.TubeGeometry(curve, 16, 0.035, 10, false);
  }, []);
  return (
    <group>
      {/* front rails (with cage-nut holes) */}
      {[-0.47, 0.47].map((z) => (
        <mesh key={z} position={[-0.29, 1.0, z]} material={m.rackHoles}><boxGeometry args={[0.012, 1.96, 0.04]} /></mesh>
      ))}
      {/* top cap with vent and a handle-less front frame */}
      <mesh position={[-0.29, 1.985, 0]} material={m.rail}><boxGeometry args={[0.014, 0.03, 0.98]} /></mesh>
      <mesh position={[-0.29, 0.02, 0]} material={m.rail}><boxGeometry args={[0.014, 0.04, 0.98]} /></mesh>
      {/* patch panel */}
      <mesh position={[-0.288, 1.1, 0]} material={m.shellLight}><boxGeometry args={[0.012, 0.075, 0.9]} /></mesh>
      <primitive object={ports} />
      {leads.map((l, i) => <mesh key={i} geometry={l.geo} material={l.mat} />)}
      {/* two servers below the switch */}
      {[0.96, 0.8].map((y, i) => (
        <group key={y}>
          <mesh position={[-0.29, y, 0]} material={m.grille}><boxGeometry args={[0.014, 0.12, 0.9]} /></mesh>
          {[0, 1, 2, 3].map((d) => <mesh key={d} position={[-0.298, y - 0.035, -0.3 + d * 0.06]} rotation={[0, -Math.PI / 2, 0]} material={online || i ? m.ledGreen : m.ledAmber}><circleGeometry args={[0.004, 8]} /></mesh>)}
          <mesh position={[-0.298, y + 0.035, 0.38]} rotation={[0, -Math.PI / 2, 0]} material={m.ledBlue}><circleGeometry args={[0.005, 10]} /></mesh>
        </group>
      ))}
      {/* blanking panels and a UPS at the bottom */}
      <mesh position={[-0.29, 0.6, 0]} material={m.rail}><boxGeometry args={[0.012, 0.16, 0.9]} /></mesh>
      <mesh position={[-0.29, 1.75, 0]} material={m.grille}><boxGeometry args={[0.014, 0.16, 0.9]} /></mesh>
      <mesh position={[-0.29, 0.22, 0]} material={m.shellLight}><boxGeometry args={[0.016, 0.3, 0.9]} /></mesh>
      <mesh position={[-0.3, 0.3, 0.3]} rotation={[0, -Math.PI / 2, 0]} material={m.ledGreen}><planeGeometry args={[0.05, 0.012]} /></mesh>
      {/* cable bundle up to the ceiling tray */}
      <mesh geometry={bundle} material={m.cable} />
      <mesh position={[0.3, 2.62, 0.45]} material={m.rail}><boxGeometry args={[0.3, 0.04, 0.12]} /></mesh>
    </group>
  );
}

// ───────────────────────────── desk clutter
/** A couple of loose sheets and a pen: makes a desk look worked at. Local origin = desk top. */
export function Papers({ position, rotY = 0, seed = 0 }: { position: V3; rotY?: number; seed?: number }) {
  const m = hw();
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0.12 + seed * 0.2]} receiveShadow material={m.paper}><planeGeometry args={[0.21, 0.297]} /></mesh>
      <mesh position={[0.03, 0.004, 0.02]} rotation={[-Math.PI / 2, 0, -0.08 - seed * 0.15]} receiveShadow material={m.paper2}><planeGeometry args={[0.21, 0.297]} /></mesh>
      <mesh position={[0.12, 0.007, 0.05]} rotation={[Math.PI / 2, 0, 0.9]} material={m.cable}><cylinderGeometry args={[0.0045, 0.0045, 0.14, 8]} /></mesh>
    </group>
  );
}
