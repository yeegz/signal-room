import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Clone, Environment, useEnvironment, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { ClientView } from '@shared/types';
import { CLOSET, DESKS, DESK_PARTS, ROOM, SECDESK, SWITCH_POS, deskWorld, type V3 } from './layout';
import { useGame } from '../store';
import { fmt } from '@shared/time';
import { ev, liveOf, subjectSig, type Live } from './live';
import { DeskProps } from './DeskProps';
import { Monitor, Papers, RackDetail, TowerDetail } from './Hardware';

const M = (n: string) => `${import.meta.env.BASE_URL}assets/models/${n}.glb`;
const PAL = { shadow: '#1c2a38', slate: '#4a5a6a', blue: '#6f8fb0', off: '#e9ecef', teal: '#3fa39a', lamp: '#e8a86a', red: '#d0584f', amber: '#e0a23a' };

function Model({ name, position, rotation = 0, scale = 1 }: { name: string; position: V3; rotation?: number; scale?: number }) {
  const { scene } = useGLTF(M(name));
  useMemo(() => scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }), [scene]);
  return <Clone object={scene} position={position} rotation={[0, rotation, 0]} scale={scale} />;
}

// ───────────────────────────── canvas screens
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
function useScreen(draw: Draw, deps: unknown[], w = 512, h = 320) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [w, h]);
  useEffect(() => {
    const c = tex.image as HTMLCanvasElement;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    draw(g, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return tex;
}
const FONT = '"Atkinson Hyperlegible", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';
function header(g: CanvasRenderingContext2D, w: number, title: string, right = '') {
  g.fillStyle = '#16222d'; g.fillRect(0, 0, w, 40);
  g.fillStyle = '#e9ecef'; g.font = `600 20px ${FONT}`; g.fillText(title, 16, 27);
  g.fillStyle = '#8fa4b8'; g.font = `16px ${FONT}`; g.textAlign = 'right'; g.fillText(right, w - 16, 27); g.textAlign = 'left';
}

function Screen({ tex, position, rotY = 0, size = [0.5, 0.31] }: { tex: THREE.Texture; position: V3; rotY?: number; size?: [number, number] }) {
  return (
    <mesh position={position} rotation={[0, rotY, 0]}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

// One-shot highlight: a bright frame around a screen whenever its content key changes.
// It fades over ~1.2 s and then hides; nothing redraws the canvas, only the frame's opacity moves.
let borderTex: THREE.CanvasTexture | undefined;
function border() {
  if (borderTex) return borderTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 150);
  borderTex = new THREE.CanvasTexture(c);
  return borderTex;
}
function Flash({ k, position, size, color = '#ffd27a' }: { k: string; position: V3; size: [number, number]; color?: string }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const st = useRef({ k, start: -1 });
  useEffect(() => {
    if (st.current.k === k) return;
    st.current.k = k;
    st.current.start = performance.now();
    if (mesh.current) mesh.current.visible = true;
  }, [k]);
  useFrame(() => {
    const s = st.current.start;
    if (s < 0 || !mat.current || !mesh.current) return;
    const e = (performance.now() - s) / 1000;
    const reduced = useGame.getState().settings.reducedMotion;
    if (e > (reduced ? 1.6 : 1.2)) { st.current.start = -1; mesh.current.visible = false; return; }
    mat.current.opacity = reduced ? 0.85 : Math.pow(1 - e / 1.2, 1.6);
  });
  return (
    <mesh ref={mesh} position={position} visible={false} renderOrder={2}>
      <planeGeometry args={[size[0] * 1.04, size[1] * 1.06]} />
      <meshBasicMaterial ref={mat} map={border()} color={color} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// ───────────────────────────── room shell
function Shell() {
  const floor = useTexture({ map: `${import.meta.env.BASE_URL}assets/textures/laminate_floor_02_diff_1k.jpg`, normalMap: `${import.meta.env.BASE_URL}assets/textures/laminate_floor_02_nor_gl_1k.jpg`, roughnessMap: `${import.meta.env.BASE_URL}assets/textures/laminate_floor_02_rough_1k.jpg` });
  const wall = useTexture({ map: `${import.meta.env.BASE_URL}assets/textures/plastered_wall_04_diff_1k.jpg`, normalMap: `${import.meta.env.BASE_URL}assets/textures/plastered_wall_04_nor_gl_1k.jpg`, roughnessMap: `${import.meta.env.BASE_URL}assets/textures/plastered_wall_04_rough_1k.jpg` });
  const ceil = useTexture({ map: `${import.meta.env.BASE_URL}assets/textures/ceiling_interior_diff_1k.jpg`, normalMap: `${import.meta.env.BASE_URL}assets/textures/ceiling_interior_nor_gl_1k.jpg` });
  useMemo(() => {
    for (const [set, rx, ry] of [[floor, 5, 3.5], [wall, 4, 1], [ceil, 4, 3]] as const) {
      for (const t of Object.values(set)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
      set.map.colorSpace = THREE.SRGBColorSpace;
    }
  }, [floor, wall, ceil]);
  const W = ROOM.maxX - ROOM.minX, Dp = ROOM.maxZ - ROOM.minZ;
  const wallMat = <meshStandardMaterial {...wall} color="#dfe3e6" roughness={0.92} />;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, Dp]} />
        <meshStandardMaterial {...floor} color="#c9c2b8" roughness={0.7} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ROOM.h, 0]}>
        <planeGeometry args={[W, Dp]} />
        <meshStandardMaterial {...ceil} color="#eef0f1" />
      </mesh>
      {/* north wall */}
      <mesh position={[0, ROOM.h / 2, ROOM.minZ]} receiveShadow><planeGeometry args={[W, ROOM.h]} />{wallMat}</mesh>
      {/* south wall with entry gap at x -3.4..-2.4 */}
      <mesh position={[(-7 + -3.4) / 2, ROOM.h / 2, ROOM.maxZ]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3.6, ROOM.h]} />{wallMat}</mesh>
      <mesh position={[(-2.4 + 7) / 2, ROOM.h / 2, ROOM.maxZ]} rotation={[0, Math.PI, 0]}><planeGeometry args={[9.4, ROOM.h]} />{wallMat}</mesh>
      <mesh position={[-2.9, 2.45, ROOM.maxZ]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1, 0.7]} />{wallMat}</mesh>
      {/* corridor glimpse through the entry */}
      <mesh position={[-2.9, 1.05, ROOM.maxZ + 0.9]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.4, 2.1]} /><meshStandardMaterial color="#9aa7b2" roughness={1} /></mesh>
      {/* east wall */}
      <mesh position={[ROOM.maxX, ROOM.h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[Dp, ROOM.h]} />{wallMat}</mesh>
      {/* west wall: windows */}
      <Windows />
      {/* skirting */}
      {[[0, ROOM.minZ + 0.01, 0, W], [ROOM.maxX - 0.01, 0, -Math.PI / 2, Dp]].map(([x, z, r, len], i) => (
        <mesh key={i} position={[i === 0 ? 0 : (x as number), 0.05, i === 0 ? (z as number) : 0]} rotation={[0, r as number, 0]}><planeGeometry args={[len as number, 0.1]} /><meshStandardMaterial color="#3a4652" /></mesh>
      ))}
      <CeilingLights />
    </group>
  );
}

function Windows() {
  // late-afternoon Kuala Lumpur sky outside the west windows; warm, low sun
  const sky = useScreen((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9fb7cc'); gr.addColorStop(0.55, '#d9c9ae'); gr.addColorStop(1, '#e8b88a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // distant towers
    g.fillStyle = 'rgba(70,84,100,0.55)';
    const rnd = (i: number) => (Math.sin(i * 91.7) * 43758.5) % 1;
    for (let i = 0; i < 26; i++) { const bw = 20 + Math.abs(rnd(i)) * 46; const bh = 60 + Math.abs(rnd(i + 7)) * 150; g.fillRect(i * 22 - 10, h - bh, bw, bh); }
    g.fillStyle = 'rgba(45,58,70,0.75)';
    for (let i = 0; i < 12; i++) { const bw = 40 + Math.abs(rnd(i + 3)) * 60; const bh = 30 + Math.abs(rnd(i + 11)) * 90; g.fillRect(i * 48 - 20, h - bh, bw, bh); }
  }, [], 1024, 320);
  const zs = [-3.6, -1.2, 1.2, 3.6];
  return (
    <group>
      <mesh position={[ROOM.minX - 0.6, 1.5, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[12, 3.4]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
      {/* wall pieces around the glazing */}
      <mesh position={[ROOM.minX, 0.45, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[10, 0.9]} /><meshStandardMaterial color="#d6dadd" roughness={0.95} /></mesh>
      <mesh position={[ROOM.minX, 2.62, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[10, 0.36]} /><meshStandardMaterial color="#d6dadd" roughness={0.95} /></mesh>
      {/* mullions */}
      {[-5, -2.4, 0, 2.4, 5].map((z) => (
        <mesh key={z} position={[ROOM.minX + 0.03, 1.6, z]}><boxGeometry args={[0.06, 1.4, 0.08]} /><meshStandardMaterial color="#2b3640" metalness={0.4} roughness={0.5} /></mesh>
      ))}
      <mesh position={[ROOM.minX + 0.05, 0.92, 0]}><boxGeometry args={[0.18, 0.04, 10]} /><meshStandardMaterial color="#cfd4d8" /></mesh>
      {/* glass */}
      <mesh position={[ROOM.minX + 0.01, 1.6, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[10, 1.4]} />
        <meshPhysicalMaterial transparent opacity={0.12} roughness={0.05} metalness={0} color="#cfe3f0" />
      </mesh>
      {/* blinds, half-lowered on the sunniest panes */}
      {zs.map((z, i) => (
        <mesh key={z} position={[ROOM.minX + 0.08, 2.3 - (i % 2) * 0.12, z]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[2.2, 0.5 + (i % 2) * 0.24]} />
          <meshStandardMaterial color="#e6e1d8" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function CeilingLights() {
  const spots: Array<[number, number]> = [[-4, -2.5], [0, -2.5], [4, -2.5], [-4, 2], [0, 2], [3.2, 2]];
  return (
    <group>
      {spots.map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, ROOM.h - 0.01, z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.2, 0.6]} />
          <meshStandardMaterial color="#ffffff" emissive="#fff6e8" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// ───────────────────────────── desks and their machines
function Tower({ position, asset, rotY, led }: { position: V3; asset: string; rotY: number; led: 'ok' | 'isolated' | 'off' }) {
  const tag = useScreen((g, w, h) => {
    g.fillStyle = '#f5f5f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c2a38'; g.font = `600 22px ${FONT}`; g.fillText('MERBAU IT ASSET', 10, 30);
    g.font = `700 54px ${MONO}`; g.fillText(asset, 10, 92);
    g.fillStyle = '#1c2a38';
    for (let i = 0; i < 46; i++) if ((i * 7) % 3) g.fillRect(12 + i * 5.4, 104, (i % 4) + 1.5, 16);
  }, [asset], 256, 128);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <TowerDetail led={led} />
      {/* asset tag sticker on the side facing the aisle */}
      <mesh position={[0.101, 0.3, 0.06]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.16, 0.08]} /><meshBasicMaterial map={tag} /></mesh>
      <mesh position={[0, 0.27, 0.2225]}><planeGeometry args={[0.12, 0.06]} /><meshBasicMaterial map={tag} /></mesh>
    </group>
  );
}

function Phone({ position, rotY, ringing, line }: { position: V3; rotY: number; ringing: boolean; line: 'rin' | 'sec' }) {
  const led = useRef<THREE.MeshBasicMaterial>(null);
  const receiver = useRef<THREE.Group>(null);
  const lift = useRef(0);
  useFrame(({ clock }, rawDt) => {
    if (!led.current) return;
    const on = ringing ? Math.sin(clock.elapsedTime * 9) > 0 : false;
    led.current.color.set(on ? '#ff5a4e' : '#3a2a2a');
    // the receiver lifts off its cradle while this line's call panel is open, then settles back
    const st = useGame.getState();
    const want = st.panel === 'phone' && st.panelArg === line ? 1 : 0;
    const r = receiver.current;
    if (!r || lift.current === want) return;
    const k = st.settings.reducedMotion ? want : lift.current + (want - lift.current) * Math.min(1, Math.min(rawDt, 0.05) * 10);
    lift.current = Math.abs(k - want) < 0.002 ? want : k;
    r.position.y = 0.065 + 0.09 * lift.current;
    r.rotation.z = 0.5 * lift.current;
  });
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.025, 0]} castShadow><boxGeometry args={[0.2, 0.05, 0.18]} /><meshStandardMaterial color="#20262c" roughness={0.5} /></mesh>
      <group ref={receiver} position={[-0.06, 0.065, 0]}>
        <mesh castShadow><boxGeometry args={[0.05, 0.035, 0.19]} /><meshStandardMaterial color="#171c21" roughness={0.45} /></mesh>
      </group>
      <mesh position={[0.05, 0.051, 0.03]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.07, 0.07]} /><meshStandardMaterial color="#39434d" /></mesh>
      <mesh position={[0.07, 0.052, -0.06]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.009, 12]} /><meshBasicMaterial ref={led} color="#3a2a2a" toneMapped={false} /></mesh>
    </group>
  );
}

function Desk({ id, view, live }: { id: string; view: ClientView; live: Live }) {
  const d = DESKS.find((x) => x.id === id)!;
  const port = view.ports[d.asset] ?? 'online';
  const online = port === 'online' && view.segment === 'online';
  // What makes this screen change. The flash fires on the same key, so every visible change gets one highlight.
  const liveKey = id === live.subjectDesk ? subjectSig(live.subject) : id === 'daniel' ? `${live.danielLure}:${live.danielOffline}` : '';
  const screen = useScreen((g, w, h) => drawDeskScreen(g, w, h, id, view, online, live), [id, view.stage, view.stage1.claimsSent, view.stage1.reported, view.stage1.opened, online, Math.floor((view.employees[id]?.progress ?? 0) / 5), view.employees[id]?.location, liveKey, view.payroll]);
  const flashKey = `${online}|${liveKey}`;
  const wp = (l: V3) => deskWorld(d, l);
  const ringing = id === 'rin' && ['welcome', 'callback'].includes(view.phone.ringing) && !view.phone.offHook;
  return (
    <group>
      <Model name="desk" position={[d.pos[0], 0, d.pos[1]]} rotation={d.rotY} />
      <Model name="chair-desk" position={wp(DESK_PARTS.chair)} rotation={d.rotY + Math.PI} scale={0.85} />
      <Model name="computer-keyboard" position={wp([0, 0.77, 0.12])} rotation={d.rotY} scale={0.8} />
      <Model name="computer-mouse" position={wp([0.34, 0.77, 0.14])} rotation={d.rotY} scale={0.9} />
      {/* monitor: slim modern panel */}
      <group position={wp(DESK_PARTS.monitor)} rotation={[0, d.rotY, 0]}>
        <Monitor power={online || id === 'spare'}>
          <Screen tex={screen} position={[0, 0.305, 0.0135]} size={[0.545, 0.315]} />
          <Flash k={flashKey} position={[0, 0.305, 0.015]} size={[0.545, 0.315]} />
        </Monitor>
      </group>
      {id !== 'spare' && <Papers position={wp([0.3, 0.771, -0.2])} rotY={d.rotY + 0.2} seed={id.length % 3} />}
      {id !== 'spare' && <Phone position={wp(DESK_PARTS.phone)} rotY={d.rotY} ringing={ringing} line="rin" />}
      <Tower position={wp(DESK_PARTS.tower)} asset={d.asset} rotY={d.rotY} led={id === 'spare' && !view.spare.verified ? 'off' : port === 'isolated' ? 'isolated' : 'ok'} />
      {id === 'amina' && <Model name="books" position={wp([-0.55, 0.77, -0.2])} rotation={d.rotY + 0.3} />}
      {id === 'amina' && <Model name="lamp-square-table" position={wp([0.6, 0.77, -0.25])} rotation={d.rotY} scale={0.8} />}
      {id === 'rin' && <WelcomeCard position={wp([-0.42, 0.771, 0.05])} />}
      {id === 'daniel' && <Model name="laptop" position={wp([0.5, 0.77, -0.05])} rotation={d.rotY - 0.4} scale={0.9} />}
      {id === 'spare' && <SpareLabel position={wp([0, 0.775, 0.25])} rotY={d.rotY} verified={view.spare.verified} />}
    </group>
  );
}

function WelcomeCard({ position }: { position: V3 }) {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#fbf7ef'; g.fillRect(0, 0, w, h);
    g.fillStyle = PAL.teal; g.fillRect(0, 0, w, 14);
    g.fillStyle = '#1c2a38'; g.font = `700 36px ${FONT}`; g.fillText('Welcome, Rin!', 20, 66);
    g.font = `22px ${FONT}`; g.fillText('Payroll team · Level 3', 20, 102);
    g.fillText('Report anything odd: ext. 4400', 20, 140);
  }, [], 320, 170);
  return <mesh position={position} rotation={[-Math.PI / 2, 0, 0.2]}><planeGeometry args={[0.2, 0.106]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>;
}

function SpareLabel({ position, rotY, verified }: { position: V3; rotY: number; verified: boolean }) {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = verified ? '#e7f4ef' : '#fbf3e4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c2a38'; g.font = `700 30px ${FONT}`; g.fillText('SPARE · UA-1190', 16, 46);
    g.font = `22px ${FONT}`; g.fillText(verified ? 'Health check passed' : 'Check before use', 16, 84);
  }, [verified], 320, 110);
  return <mesh position={position} rotation={[-Math.PI / 2, 0, rotY]}><planeGeometry args={[0.22, 0.075]} /><meshStandardMaterial map={tex} /></mesh>;
}

function toast(g: CanvasRenderingContext2D, w: number, h: number, i: number, title: string, sub: string, tone: 'warn' | 'calm' = 'warn') {
  const bw = 340, bh = 52, x = 12, y = h - 12 - (i + 1) * (bh + 8) + 8;
  g.fillStyle = '#1c2a38'; g.fillRect(x, y, bw, bh);
  g.fillStyle = tone === 'warn' ? PAL.amber : PAL.teal; g.fillRect(x, y, 5, bh);
  g.fillStyle = '#f1f4f6'; g.font = `600 15px ${FONT}`; g.fillText(title, x + 16, y + 21);
  g.fillStyle = '#b9c7d3'; g.font = `12px ${MONO}`; g.fillText(sub, x + 16, y + 40);
}

function drawSubjectMisuse(g: CanvasRenderingContext2D, w: number, h: number, v: ClientView, s: Extract<Live['subject'], { kind: 'misuse' }>) {
  const u = v.subjectInfo.user;
  g.fillStyle = '#eef2f5'; g.fillRect(0, 0, w, h);
  header(g, w, `Mail · ${u}`, fmt(v.clock, false));
  const sending = s.wave === 'sending' ? 'wave' : s.sent === 'sending' ? 'first' : undefined;
  if (sending) {
    // a compose window the user did not open, sending on its own
    g.fillStyle = '#ffffff'; g.fillRect(14, 52, w - 28, 170);
    g.fillStyle = '#d0584f'; g.fillRect(14, 52, w - 28, 30);
    g.fillStyle = '#ffffff'; g.font = `600 16px ${FONT}`; g.fillText('Sending…', 26, 73);
    g.fillStyle = '#4a5a6a'; g.font = `14px ${FONT}`; g.fillText('To', 26, 106); g.fillText('Subject', 26, 132);
    g.fillStyle = '#1c2a38'; g.font = `13px ${MONO}`;
    g.fillText(sending === 'wave' ? 'daniel.wong@merbau.example' : 'tan.huimin@merbau.example + 11', 100, 106);
    g.font = `600 15px ${FONT}`; g.fillText('Please review updated payroll form', 100, 132);
    g.fillStyle = '#4a5a6a'; g.font = `14px ${FONT}`; g.fillText('Hi, please check the updated form before 17:00:', 26, 162);
    g.fillStyle = '#2f6fa8'; g.font = `13px ${MONO}`; g.fillText('merbau-sso.payrol1.example/form', 26, 184);
    g.fillStyle = '#8a97a3'; g.font = `12px ${MONO}`; g.fillText('session S-7Q2 · 203.0.113.77', 26, 210);
  } else {
    g.fillStyle = '#4a5a6a'; g.font = `600 14px ${FONT}`; g.fillText('Sent', 18, 62);
    const rows: Array<[string, string, string, boolean]> = [];
    if (s.wave === 'sent') rows.push(['16:50', 'daniel.wong', 'Please review updated payroll form', true]);
    if (s.sent === 'sent') rows.push(['16:45', 'tan.huimin + 11', 'Please review updated payroll form', true]);
    rows.push(['16:29', 'tan.huimin', 'December claims form', false]);
    rows.forEach(([tm, to, sub, bad], i) => {
      const y = 70 + i * 43;
      g.fillStyle = bad ? '#fbeee0' : '#ffffff'; g.fillRect(10, y, w - 20, 40);
      g.fillStyle = '#1c2a38'; g.font = `600 14px ${FONT}`; g.fillText(sub, 20, y + 17);
      g.fillStyle = '#4a5a6a'; g.font = `12px ${MONO}`; g.fillText(`${tm}  to ${to}`, 20, y + 34);
    });
  }
  // newest notification sits lowest; while a compose window is open only one fits
  const notes: Array<[string, string]> = [];
  if (s.returned) notes.push(['New sign-in from another device', '203.0.113.77 · SM-A155F']);
  if (s.rule) notes.push(['Inbox rule "RSS" created', 'hides mail with "payroll", "form"']);
  if (s.method) notes.push(['New sign-in method added', 'authenticator SM-A155F · 16:44']);
  notes.slice(0, sending ? 1 : 2).forEach(([a, b], i) => toast(g, w, h, i, a, b));
}

function drawDeskScreen(g: CanvasRenderingContext2D, w: number, h: number, id: string, v: ClientView, online: boolean, live: Live) {
  g.fillStyle = '#eef2f5'; g.fillRect(0, 0, w, h);
  if (!online) {
    g.fillStyle = '#1b232b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0a23a'; g.font = `600 26px ${FONT}`; g.fillText('No network connection', 30, 130);
    g.fillStyle = '#b9c3cc'; g.font = `18px ${FONT}`;
    g.fillText(id === 'daniel' && live.danielOffline ? 'Build interrupted. Waiting for the network.' : 'This PC is cut off from the office network.', 30, 166);
    g.fillText('It is still powered on.', 30, 192);
    return;
  }
  const isSubject = id === live.subjectDesk && v.stage === 'stage2';
  if (isSubject && live.subject.kind === 'misuse') return drawSubjectMisuse(g, w, h, v, live.subject);
  if (isSubject && live.subject.kind === 'signedout') {
    g.fillStyle = '#1b2530'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9ecef'; g.font = `600 26px ${FONT}`; g.fillText('Signed out: session ended', 30, 120);
    g.fillStyle = '#9fb0bf'; g.font = `18px ${FONT}`; g.fillText('IT ended every session for this account.', 30, 156);
    g.fillText('Sign in again to keep working.', 30, 182);
    if (live.subject.methodRemoved) { g.font = `14px ${MONO}`; g.fillStyle = '#8fd0b0'; g.fillText('sign-in method SM-A155F removed', 30, 222); }
    return;
  }
  if (id === 'rin') {
    header(g, w, 'Mail · rin.hassan', v.stage === 'stage1' ? 'Friday' : fmt(v.clock, false));
    const rows = [
      ['Amina Rahman', 'Welcome to Payroll!'],
      ['IT Helpdesk', 'Practice: report this test message'],
      ['Tan Hui Min (HR)', 'Claims form for December?'],
    ];
    if (v.stage1.claimsSent || v.stage !== 'stage1') rows.unshift(['Payroll Office', 'Updated December payroll schedule: act…']);
    rows.forEach(([f, sub], i) => {
      const y = 62 + i * 54;
      g.fillStyle = i === 0 && rows.length === 4 && !v.stage1.reported ? '#dfe9f2' : '#ffffff'; g.fillRect(10, y - 10, w - 20, 46);
      g.fillStyle = '#1c2a38'; g.font = `600 17px ${FONT}`; g.fillText(f, 22, y + 8);
      g.fillStyle = '#4a5a6a'; g.font = `16px ${FONT}`; g.fillText(sub, 22, y + 29);
    });
  } else if (id === 'amina') {
    header(g, w, 'Payroll run · December', '17:00 cut-off');
    const p = v.employees.amina?.progress ?? 0;
    g.fillStyle = '#c9d3dc'; g.fillRect(30, 120, w - 60, 26);
    g.fillStyle = PAL.teal; g.fillRect(30, 120, (w - 60) * p / 100, 26);
    g.fillStyle = '#1c2a38'; g.font = `600 22px ${FONT}`; g.fillText(`${Math.round(p)}% of 1,284 staff entered`, 30, 100);
    g.font = `17px ${FONT}`; g.fillStyle = '#4a5a6a'; g.fillText(v.payroll === 'submitted' ? 'Submitted to bank.' : 'Approver: A. Rahman', 30, 180);
  } else if (id === 'daniel') {
    g.fillStyle = '#18202a'; g.fillRect(0, 0, w, h);
    let y0 = 34;
    if (live.danielLure) {
      // the forwarded lure lands on top of his build log
      g.fillStyle = '#eef2f5'; g.fillRect(0, 0, w, 132);
      header(g, w, 'Mail · daniel.wong', fmt(v.clock, false));
      g.fillStyle = '#fbe3bf'; g.fillRect(10, 48, w - 20, 74);
      g.fillStyle = PAL.amber; g.fillRect(10, 48, 6, 74);
      g.fillStyle = '#1c2a38'; g.font = `600 17px ${FONT}`; g.fillText(v.subjectInfo.name, 26, 70);
      g.font = `16px ${FONT}`; g.fillText('Please review updated payroll form', 26, 93);
      g.fillStyle = '#6a4a12'; g.font = `12px ${MONO}`; g.fillText(`16:50  from ${v.subjectInfo.user}@merbau.example`, 26, 113);
      y0 = 158;
    }
    g.font = `15px ${MONO}`;
    const lines = ['$ npm run build:staff-search', '  ✓ compiled 412 modules', '  ✓ tests 128 passed', '  … bundling (release r-2026.12.06)', '$ git status', '  on branch release/staff-search'];
    lines.forEach((l, i) => { const y = y0 + i * 26; if (y < h - 6) { g.fillStyle = i % 2 ? '#8fd0b0' : '#c9d6e2'; g.fillText(l, 18, y); } });
    return;
  } else {
    // spare
    g.fillStyle = '#1b2530'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9ecef'; g.font = `600 24px ${FONT}`; g.fillText('Merbau University', 30, 130);
    g.fillStyle = '#9fb0bf'; g.font = `18px ${FONT}`; g.fillText(v.spare.occupiedBy ? `Signed in: ${v.spare.occupiedBy}` : 'Press Ctrl+Alt+Del to sign in', 30, 165);
    return;
  }
  if (isSubject && live.subject.kind === 'blocked') toast(g, w, h, 0, 'Blocked by endpoint protection', 'Dec_Payroll_Update.js quarantined', 'calm');
}

// ───────────────────────────── security desk
function SecurityDesk({ view }: { view: ClientView }) {
  const [x, z] = SECDESK.pos;
  const queueCount = view.events.filter((e) => e.status === 'open').length + (view.stage === 'stage1' && view.stage1.practiceReported && !view.stage1.practiceAcked ? 1 : 0) + (view.stage === 'stage1' && view.stage1.reported ? 1 : 0);
  const left = useScreen((g, w, h) => {
    header(g, w, 'Queue', `${queueCount} open`);
    g.fillStyle = '#f3f6f8'; g.fillRect(0, 40, w, h - 40);
    const items = view.stage === 'stage1'
      ? [view.stage1.practiceReported && ['Practice report · rin.hassan', view.stage1.practiceAcked ? 'closed' : 'new'], view.stage1.reported && ['Phishing report · rin.hassan', 'new']].filter(Boolean) as string[][]
      : view.events.slice(-5).reverse().map((e) => [e.title, e.status]);
    if (!items.length) { g.fillStyle = '#6a7a8a'; g.font = `18px ${FONT}`; g.fillText('No reports. Quiet Friday so far.', 20, 90); }
    items.forEach(([t, st], i) => {
      g.fillStyle = '#1c2a38'; g.font = `17px ${FONT}`; g.fillText(t.slice(0, 40), 18, 76 + i * 44);
      g.fillStyle = st === 'open' || st === 'new' ? PAL.amber : '#6a7a8a'; g.font = `600 14px ${FONT}`; g.fillText(st, 18, 96 + i * 44);
    });
  }, [queueCount, view.events.length, view.stage, view.stage1.practiceAcked, view.stage1.reported]);
  // log rows that appear as events land; the newest is tinted
  const u = view.subjectInfo.user;
  const signRows: Array<[string, boolean]> = [['16:02 amina.rahman  FIN-WS-1417  ok', false], ['16:05 daniel.wong   DEV-WS-1174  ok', false], ['16:18 rin.hassan    FIN-WS-1147  ok (new)', false]];
  if (ev(view, 'EV-SIGNIN-ALERT')) signRows.push([`16:41 ${u.padEnd(13)}unfamiliar   flagged`, true]);
  if (ev(view, 'EV-NEW-LAPTOP')) signRows.push(['16:49 daniel.wong   DEV-LT-2207  new device', true]);
  if (view.account.sessionsRevoked && view.account.revokedAt !== undefined) signRows.push([`${fmt(view.account.revokedAt, false)} ${u.padEnd(13)}all sessions revoked`, false]);
  const back = ev(view, 'EV-ATTACKER-RETURNS');
  if (back) signRows.push([`${fmt(back.at, false)} ${u.padEnd(13)}203.0.113.77 SM-A155F`, true]);
  const signKey = signRows.map((r) => r[0]).join('|');
  const mid = useScreen((g, w, h) => {
    header(g, w, 'Sign-ins · Finance', view.stage === 'stage1' ? '' : fmt(view.clock, false));
    g.fillStyle = '#101820'; g.fillRect(0, 40, w, h - 40);
    g.font = `14px ${MONO}`;
    const rows = signRows.slice(-9);
    rows.forEach(([r, flag], i) => {
      const y = 70 + i * 26;
      if (i === rows.length - 1 && rows.length > 3) { g.fillStyle = flag ? 'rgba(224,162,58,0.22)' : 'rgba(63,163,154,0.22)'; g.fillRect(8, y - 18, w - 16, 25); }
      g.fillStyle = flag ? '#e0a23a' : '#b8c7d4'; g.fillText(r, 16, y);
    });
  }, [view.stage, view.subject, Math.floor(view.clock / 30), signKey]);
  const netRows: Array<[string, boolean]> = [];
  if (ev(view, 'EV-BACKUP')) netRows.push(['16:44 FIN-FS-01 → VAULT-2 4.1 GB/min', false]);
  const beacon = ev(view, 'EV-BEACON');
  if (beacon) netRows.push([`${fmt(beacon.at, false)} ${view.subjectInfo.asset} → 198.51.100.23:443`, true]);
  const paused = ev(view, 'EV-BACKUP-PAUSED');
  if (paused) netRows.push([`${fmt(paused.at, false)} BKP-FRI-1644 paused`, true]);
  const netKey = netRows.map((r) => r[0]).join('|');
  const right = useScreen((g, w, h) => {
    header(g, w, 'Network · FLOOR-3', view.segment === 'online' ? 'uplink up' : 'uplink down');
    g.fillStyle = '#f3f6f8'; g.fillRect(0, 40, w, h - 40);
    Object.entries(view.ports).forEach(([a, st], i) => {
      const y = 60 + i * 24;
      g.fillStyle = st === 'online' ? PAL.teal : PAL.amber; g.fillRect(16, y, 5, 16);
      g.fillStyle = '#1c2a38'; g.font = `14px ${MONO}`; g.fillText(a, 30, y + 13);
      g.font = `15px ${FONT}`; g.fillText(st === 'online' ? 'connected' : 'isolated', 120, y + 13);
    });
    const top = 60 + Object.keys(view.ports).length * 24 + 8;
    g.fillStyle = '#101820'; g.fillRect(0, top, w, h - top);
    g.font = `14px ${MONO}`;
    if (!netRows.length) { g.fillStyle = '#6f8396'; g.fillText('no unusual flows', 16, top + 26); }
    const rows = netRows.slice(-4);
    rows.forEach(([r, bad], i) => {
      const y = top + 26 + i * 25;
      if (i === rows.length - 1) { g.fillStyle = bad ? 'rgba(208,88,79,0.28)' : 'rgba(63,163,154,0.22)'; g.fillRect(8, y - 18, w - 16, 24); }
      g.fillStyle = bad ? '#f0a49c' : '#b8c7d4'; g.fillText(r, 16, y);
    });
  }, [JSON.stringify(view.ports), view.segment, netKey]);
  const mon = (dx: number, rot: number, tex: THREE.Texture, key: string) => (
    <group position={[x + dx, 0.77, z - 0.3]} rotation={[0, rot, 0]}>
      <Monitor>
        <Screen tex={tex} position={[0, 0.305, 0.0135]} size={[0.545, 0.315]} />
        <Flash k={key} position={[0, 0.305, 0.015]} size={[0.545, 0.315]} />
      </Monitor>
    </group>
  );
  const ringing = view.phone.ringing === 'helpdesk' && !view.phone.offHook;
  return (
    <group>
      <Model name="desk" position={[x - 0.73, 0, z]} />
      <Model name="desk" position={[x + 0.73, 0, z]} />
      <Model name="chair-desk" position={[x, 0, z + 0.75]} rotation={Math.PI} scale={0.85} />
      {mon(-0.6, 0.28, left, `${view.events.length}:${queueCount}`)}
      {mon(0, 0, mid, signKey)}
      {mon(0.6, -0.28, right, `${netKey}|${JSON.stringify(view.ports)}|${view.segment}`)}
      <Model name="computer-keyboard" position={[x, 0.77, z + 0.05]} scale={0.8} />
      <Phone position={[x + 0.85, 0.77, z + 0.05]} rotY={-0.3} ringing={ringing} line="sec" />
      <HandoverNote position={[x - 0.75, 0.772, z + 0.12]} />
      <Model name="lamp-round-table" position={[x - 1.2, 0.77, z - 0.25]} scale={0.8} />
    </group>
  );
}

function HandoverNote({ position }: { position: V3 }) {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#fff8d8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2b2b'; g.font = `700 30px ${FONT}`; g.fillText('Handover · Fri', 18, 44);
    g.font = `22px ${FONT}`;
    ['Welcome call: Rin x4431', 'Payroll closes 17:00', "Don't pull the uplink", 'Read tags before ports'].forEach((l, i) => g.fillText('· ' + l, 18, 90 + i * 36));
  }, [], 320, 240);
  return <mesh position={position} rotation={[-Math.PI / 2, 0, 0.15]}><planeGeometry args={[0.21, 0.16]} /><meshStandardMaterial map={tex} roughness={0.95} /></mesh>;
}

// ───────────────────────────── wall display (north wall)
function OpsDisplay({ view }: { view: ClientView }) {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#0f1820'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9ecef'; g.font = `600 30px ${FONT}`; g.fillText('Level 3 operations', 28, 48);
    g.fillStyle = '#8fa4b8'; g.font = `24px ${FONT}`; g.textAlign = 'right'; g.fillText(view.stage === 'stage1' ? 'Friday' : fmt(view.clock, false), w - 28, 48); g.textAlign = 'left';
    // payroll
    const p = view.employees.amina?.progress ?? 0;
    g.fillStyle = '#b9c7d3'; g.font = `22px ${FONT}`; g.fillText('December payroll', 28, 100);
    g.fillStyle = '#26333f'; g.fillRect(28, 112, 440, 18); g.fillStyle = view.payroll === 'missed' ? PAL.red : PAL.teal; g.fillRect(28, 112, 440 * p / 100, 18);
    g.fillStyle = '#e9ecef'; g.fillText(view.payroll === 'submitted' ? 'Submitted' : view.payroll === 'missed' ? 'Missed cut-off' : `${Math.round(p)}%`, 484, 128);
    // backup
    g.fillStyle = '#b9c7d3'; g.fillText('Backup BKP-FRI-1644', 28, 172);
    g.fillStyle = '#26333f'; g.fillRect(28, 184, 440, 18); g.fillStyle = view.backup.status === 'paused' ? PAL.amber : PAL.blue; g.fillRect(28, 184, 440 * view.backup.progress / 100, 18);
    g.fillStyle = '#e9ecef'; g.fillText(view.backup.status, 484, 200);
    // events
    g.fillStyle = '#b9c7d3'; g.fillText('Recent', 28, 250);
    const evs = view.events.slice(-4).reverse();
    if (!evs.length) { g.fillStyle = '#6f8396'; g.fillText('Nothing unusual reported.', 28, 284); }
    evs.forEach((e, i) => {
      if (i === 0) { g.fillStyle = e.type === 'consequence' ? 'rgba(224,162,58,0.2)' : 'rgba(111,143,176,0.22)'; g.fillRect(20, 262 + i * 32, w - 40, 30); }
      g.fillStyle = e.type === 'consequence' ? '#e0a23a' : '#dfe6ec'; g.font = `20px ${FONT}`;
      g.fillText(`${fmt(e.at, false)}  ${e.title}`.slice(0, 54), 28, 284 + i * 32);
    });
  }, [view.events.length, Math.floor(view.clock / 20), view.payroll, view.backup.status, Math.floor(view.backup.progress)], 1024, 420);
  return (
    <group position={[2.2, 1.75, ROOM.minZ + 0.04]}>
      <mesh><boxGeometry args={[1.96, 0.84, 0.05]} /><meshStandardMaterial color="#111518" roughness={0.4} /></mesh>
      <Screen tex={tex} position={[0, 0, 0.027]} size={[1.9, 0.78]} />
      <Flash k={String(view.events.length)} position={[0, 0, 0.029]} size={[1.9, 0.78]} />
    </group>
  );
}

function Poster() {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = PAL.teal; g.fillRect(0, 0, w, 18);
    g.fillStyle = '#1c2a38'; g.font = `700 40px ${FONT}`; g.fillText('Not sure?', 30, 86); g.fillText('Report it.', 30, 134);
    g.font = `24px ${FONT}`;
    ['Press Report in Mail', 'or call IT on ext. 4400.', '', 'Clicked something?', 'Report it straight away.', 'Nobody gets in trouble', 'for reporting.', '', 'Check requests using the', 'staff directory, never a', 'number in the message.'].forEach((l, i) => g.fillText(l, 30, 192 + i * 32));
  }, [], 420, 560);
  return (
    <group position={[-1.3, 1.6, ROOM.minZ + 0.02]}>
      <mesh position={[0, 0, -0.005]}><planeGeometry args={[0.66, 0.86]} /><meshStandardMaterial color="#2a3640" /></mesh>
      <mesh><planeGeometry args={[0.62, 0.82]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
    </group>
  );
}

function FieldGuideBoard() {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#f2f4f5'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c2a38'; g.font = `700 38px ${FONT}`; g.fillText('Threat field guide', 30, 60);
    g.font = `22px ${FONT}`; g.fillStyle = '#4a5a6a'; g.fillText('What we see, how it starts, what to do', 30, 96);
    const cards = ['Payroll phishing', 'Session theft (AiTM)', 'MFA fatigue', 'Voice phishing', 'QR phishing', 'Fake downloads', 'Ransomware', 'Data exposure'];
    cards.forEach((c, i) => {
      const cx = 30 + (i % 2) * 330, cy = 130 + Math.floor(i / 2) * 92;
      g.fillStyle = '#ffffff'; g.fillRect(cx, cy, 310, 76);
      g.fillStyle = i < 5 ? PAL.teal : '#9aa7b2'; g.fillRect(cx, cy, 8, 76);
      g.fillStyle = '#1c2a38'; g.font = `600 22px ${FONT}`; g.fillText(c, cx + 22, cy + 46);
    });
  }, [], 700, 520);
  return (
    <group position={[ROOM.maxX - 0.03, 1.55, -1.6]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.01]}><planeGeometry args={[1.86, 1.16]} /><meshStandardMaterial color="#9aa3aa" metalness={0.5} roughness={0.4} /></mesh>
      <mesh><planeGeometry args={[1.8, 1.1]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>
    </group>
  );
}

// ───────────────────────────── network closet
function Closet({ view }: { view: ClientView }) {
  const ports = ['UA-1147', 'UA-1417', 'UA-1174', 'UA-1190'];
  const portLabel = useScreen((g, w, h) => {
    g.fillStyle = '#e9ecef'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c2a38'; g.font = `700 26px ${MONO}`;
    ['P1 SEC-0001', 'P2 UA-1147', 'P3 UA-1417', 'P4 UA-1174', 'P5 UA-1190', 'UPLINK FLOOR-3'].forEach((t, i) => g.fillText(t, 12, 34 + i * 38));
  }, [], 300, 240);
  const leds = ['SEC-0001', ...ports];
  return (
    <group>
      {/* closet walls */}
      <mesh position={[CLOSET.minX, ROOM.h / 2, (CLOSET.minZ + CLOSET.doorZ[0]) / 2]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[CLOSET.doorZ[0] - CLOSET.minZ, ROOM.h]} /><meshStandardMaterial color="#cfd5da" side={THREE.DoubleSide} /></mesh>
      <mesh position={[CLOSET.minX, ROOM.h / 2, (CLOSET.doorZ[1] + CLOSET.maxZ) / 2]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[CLOSET.maxZ - CLOSET.doorZ[1], ROOM.h]} /><meshStandardMaterial color="#cfd5da" side={THREE.DoubleSide} /></mesh>
      <mesh position={[CLOSET.minX, 2.4, (CLOSET.doorZ[0] + CLOSET.doorZ[1]) / 2]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[1, 0.8]} /><meshStandardMaterial color="#cfd5da" side={THREE.DoubleSide} /></mesh>
      <mesh position={[(CLOSET.minX + CLOSET.maxX) / 2, ROOM.h / 2, CLOSET.minZ]}><planeGeometry args={[CLOSET.maxX - CLOSET.minX, ROOM.h]} /><meshStandardMaterial color="#cfd5da" side={THREE.DoubleSide} /></mesh>
      {/* door frame */}
      <mesh position={[CLOSET.minX, 1.02, CLOSET.doorZ[0]]}><boxGeometry args={[0.12, 2.04, 0.06]} /><meshStandardMaterial color="#3a4652" /></mesh>
      <mesh position={[CLOSET.minX, 1.02, CLOSET.doorZ[1]]}><boxGeometry args={[0.12, 2.04, 0.06]} /><meshStandardMaterial color="#3a4652" /></mesh>
      <ClosetSign />
      {/* rack */}
      <group position={[6.72, 0, 3.3]}>
        <mesh position={[0, 1.0, 0]} castShadow><boxGeometry args={[0.56, 2.0, 1.0]} /><meshStandardMaterial color="#1e252c" roughness={0.6} metalness={0.3} /></mesh>
        <RackDetail online={view.segment === 'online'} />
        {/* switch face */}
        <mesh position={[-0.286, 1.25, 0]}><boxGeometry args={[0.02, 0.16, 0.92]} /><meshStandardMaterial color="#39434d" metalness={0.4} roughness={0.4} /></mesh>
        {leds.map((a, i) => {
          const st = a === 'SEC-0001' ? 'online' : view.ports[a];
          const on = view.segment === 'online' && st === 'online';
          return (
            <group key={a} position={[-0.298, 1.25, -0.36 + i * 0.13]}>
              <mesh rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.06, 0.05]} /><meshStandardMaterial color="#0d1114" /></mesh>
              <mesh position={[-0.001, 0.045, 0]} rotation={[0, -Math.PI / 2, 0]}><circleGeometry args={[0.009, 12]} /><meshBasicMaterial color={on ? '#5fd39b' : st === 'isolated' ? '#e0a23a' : '#d0584f'} toneMapped={false} /></mesh>
            </group>
          );
        })}
        <group position={[-0.298, 1.25, 0.43]}>
          <mesh rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.07, 0.05]} /><meshStandardMaterial color="#0d1114" /></mesh>
          <mesh position={[-0.001, 0.045, 0]} rotation={[0, -Math.PI / 2, 0]}><circleGeometry args={[0.01, 12]} /><meshBasicMaterial color={view.segment === 'online' ? '#5fd39b' : '#d0584f'} toneMapped={false} /></mesh>
        </group>
        <mesh position={[-0.297, 1.47, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.6, 0.26]} /><meshBasicMaterial map={portLabel} /></mesh>
      </group>
      <pointLight position={[5.9, 2.4, 3.4]} intensity={2.4} distance={4} color="#dfe8ff" />
    </group>
  );
}

function ClosetSign() {
  const tex = useScreen((g, w, h) => {
    g.fillStyle = '#1c2a38'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9ecef'; g.font = `700 34px ${FONT}`; g.fillText('Network closet', 18, 48);
    g.font = `22px ${FONT}`; g.fillStyle = '#a9b8c6'; g.fillText('Authorised IT staff', 18, 84);
  }, [], 300, 110);
  return <mesh position={[CLOSET.minX - 0.01, 2.2, 2.9]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.5, 0.18]} /><meshBasicMaterial map={tex} /></mesh>;
}

// ───────────────────────────── dressing
function Dressing() {
  return (
    <group>
      {/* filing cabinets, north-west */}
      <Model name="bookcase-closed-doors" position={[-6.75, 0, -4.2]} rotation={Math.PI / 2} />
      <Model name="bookcase-closed-doors" position={[-6.75, 0, -3.4]} rotation={Math.PI / 2} />
      {/* plants by the windows and the spare */}
      <Model name="potted-plant" position={[-6.4, 0, 2.0]} scale={0.75} />
      <Model name="plant-small2" position={[-6.5, 0.92, -1.2]} />
      <Model name="potted-plant" position={[-5.9, 0, 4.4]} scale={0.6} />
      {/* coffee corner, south wall */}
      <Model name="kitchen-cabinet" position={[-0.45, 0, 4.7]} rotation={Math.PI} />
      <Model name="kitchen-cabinet" position={[0.45, 0, 4.7]} rotation={Math.PI} />
      <Model name="kitchen-coffee-machine" position={[0.1, 0.86, 4.68]} rotation={Math.PI} />
      <Model name="kitchen-fridge-small" position={[1.0, 0, 4.7]} rotation={Math.PI} />
      <Model name="trashcan" position={[1.6, 0, 4.7]} scale={0.6} />
      {/* bookcase and coat rack near the entry */}
      <Model name="coat-rack-standing" position={[6.6, 0, 0.7]} />
      <Model name="bookcase-open-low" position={[2.8, 0, -4.7]} />
      <Model name="books" position={[2.8, 0.8, -4.7]} />
      <Model name="cardboard-box-closed" position={[6.2, 0, 4.4]} scale={0.8} />
      <Model name="rug-rectangle" position={[-2.4, 0.005, 0.9]} scale={1.2} />
      <Model name="trashcan" position={[-0.4, 0, 0.0]} scale={0.5} />
    </group>
  );
}

export function Office() {
  const view = useGame((s) => s.view)!;
  const live = useMemo(() => liveOf(view), [view]);
  return (
    <group>
      <Environment files={HDRI} environmentIntensity={0.35} />
      <hemisphereLight args={['#dfe8f2', '#3a3128', 0.55]} />
      <ambientLight intensity={0.12} />
      {/* low west sun through the windows */}
      <directionalLight
        position={[-12, 5, 1.5]} intensity={2.2} color="#ffd9ad" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={1} shadow-camera-far={30}
      />
      {/* ceiling panels */}
      {[[-4, -2.5], [0, -2.5], [4, -2.5], [-4, 2], [0, 2], [3.2, 2]].map(([x, z]) => (
        <pointLight key={`${x},${z}`} position={[x, 2.6, z]} intensity={3.2} distance={6.5} decay={1.6} color="#fff3e2" />
      ))}
      <Shell />
      {DESKS.map((d) => <Desk key={d.id} id={d.id} view={view} live={live} />)}
      <DeskProps />
      <SecurityDesk view={view} />
      <OpsDisplay view={view} />
      <Poster />
      <FieldGuideBoard />
      <Closet view={view} />
      <Dressing />
    </group>
  );
}

for (const n of ['desk', 'chair-desk', 'computer-keyboard', 'computer-mouse', 'books', 'lamp-square-table', 'lamp-round-table', 'laptop', 'bookcase-closed-doors', 'potted-plant', 'plant-small2', 'kitchen-cabinet', 'kitchen-coffee-machine', 'kitchen-fridge-small', 'trashcan', 'coat-rack-standing', 'bookcase-open-low', 'cardboard-box-closed', 'rug-rectangle']) useGLTF.preload(M(n));
export { SWITCH_POS };

// Start the room's textures and light map downloading as soon as the app loads, so the office is
// usually ready by the time the player has read the title screen.
const T = (n: string) => `${import.meta.env.BASE_URL}assets/textures/${n}.jpg`;
const HDRI = `${import.meta.env.BASE_URL}assets/hdri/office_small_empty_room_3_1k.hdr`;
useTexture.preload(['laminate_floor_02_diff_1k', 'laminate_floor_02_nor_gl_1k', 'laminate_floor_02_rough_1k', 'plastered_wall_04_diff_1k', 'plastered_wall_04_nor_gl_1k', 'plastered_wall_04_rough_1k', 'ceiling_interior_diff_1k', 'ceiling_interior_nor_gl_1k'].map(T));
useEnvironment.preload({ files: HDRI });
