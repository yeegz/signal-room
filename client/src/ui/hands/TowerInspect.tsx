import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { HandStage, spring, stepSpring, useReducedMotion, type HandSound } from './shared';

export type TowerInspectProps = {
  /** Asset tag printed on the side, e.g. "UA-1417". */
  asset: string;
  /** Hostname printed under the tag, e.g. "FIN-WS-1417". */
  host: string;
  /** Fires once, the first time the asset tag faces you. */
  onRead: () => void;
  onSound?: (s: HandSound) => void;
};

const START_YAW = -0.55;            // front and right side showing; sticker is on the left side
const FACE_YAW = Math.PI / 2;       // yaw where the sticker looks straight at the camera
const FACE_COS = Math.cos((25 * Math.PI) / 180);
const DWELL = 0.22;                 // seconds the sticker must face you before it counts

type Shared = { target: number; dragging: boolean; read: boolean };

export function TowerInspect({ asset, host, onRead, onSound }: TowerInspectProps) {
  const shared = useRef<Shared>({ target: START_YAW, dragging: false, read: false });
  const [read, setRead] = useState(false);
  const [line, setLine] = useState('');
  const [kick, setKick] = useState(0); // bump to wake the canvas from outside

  const found = useCallback(() => {
    if (shared.current.read) return;
    shared.current.read = true;
    setRead(true);
    setLine(`Asset tag ${asset}.`);
    onSound?.('found');
    onRead();
  }, [asset, onRead, onSound]);

  const turnTo = (yaw: number) => { shared.current.target = yaw; setKick((k) => k + 1); onSound?.('turn'); };
  const nudge = (d: number) => turnTo(shared.current.target + d);

  return (
    <div className="hands hs-tower">
      <div tabIndex={0} className="hs-focus" aria-label="PC case. Left and right arrow keys turn it."
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-0.35); }
          if (e.key === 'ArrowRight') { e.preventDefault(); nudge(0.35); }
        }}>
        <HandStage label={`A desktop PC case you can turn. ${read ? `Its asset tag reads ${asset}, ${host}.` : 'Its asset tag is not facing you yet.'}`}
          camera={{ position: [0, 0.36, 1.25], fov: 30 }}>
          <TowerScene asset={asset} host={host} shared={shared} kick={kick} onFound={found} onSound={onSound} />
        </HandStage>
      </div>
      <p className="hs-line" aria-live="polite">{line}</p>
      {!read && (
      <div className="hs-keys">
        <button type="button" className="hs-key" onClick={() => { const t = shared.current.target; let d = (FACE_YAW - t) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; turnTo(t + d); }}>Turn it round</button>
      </div>
      )}
    </div>
  );
}

function TowerScene({ asset, host, shared, kick, onFound, onSound }: {
  asset: string; host: string; shared: React.MutableRefObject<Shared>; kick: number;
  onFound: () => void; onSound?: (s: HandSound) => void;
}) {
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const body = useRef<THREE.Group>(null);
  const stickerMat = useRef<THREE.MeshStandardMaterial>(null);
  const yaw = useRef(spring(reduced ? START_YAW : START_YAW - 0.7));
  const glow = useRef(spring(0));
  const dwell = useRef(0);
  const vel = useRef(0);
  const tex = useMemo(() => makeSticker(asset, host), [asset, host]);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => { document.fonts?.ready.then(() => { drawSticker(tex, asset, host); invalidate(); }); }, [tex, asset, host, invalidate]);
  useEffect(() => { invalidate(); }, [kick, invalidate]);

  // Custom yaw drag on the canvas: inertia on release, then a spring settles it.
  useEffect(() => {
    const el = gl.domElement;
    el.style.cursor = 'grab'; el.style.touchAction = 'none';
    let lastX = 0; let lastT = 0;
    const down = (e: PointerEvent) => {
      shared.current.dragging = true; lastX = e.clientX; lastT = performance.now(); vel.current = 0;
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      el.style.cursor = 'grabbing'; onSound?.('grab');
    };
    const move = (e: PointerEvent) => {
      if (!shared.current.dragging) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const d = dx * 0.011;
      shared.current.target += d;
      vel.current = d / Math.max(1, now - lastT) * 1000; // rad/s
      lastX = e.clientX; lastT = now;
      invalidate();
    };
    const up = (e: PointerEvent) => {
      if (!shared.current.dragging) return;
      shared.current.dragging = false; el.style.cursor = 'grab';
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      // flick: carry some momentum, the spring then brings it to rest
      if (performance.now() - lastT < 80) shared.current.target += Math.max(-1.6, Math.min(1.6, vel.current * 0.16));
      invalidate();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, [gl, invalidate, onSound, shared]);

  useFrame((_, dt) => {
    const s = shared.current;
    let moving = stepSpring(yaw.current, s.target, dt, s.dragging ? 900 : 70, s.dragging ? 60 : 11, reduced);
    const th = yaw.current.x;
    body.current!.rotation.y = th;
    // Sticker normal in world space is (-cos th, 0, sin th); the camera sits on +Z.
    const facing = Math.sin(th) >= FACE_COS;
    if (facing && !s.read) { dwell.current += dt; if (dwell.current >= DWELL || reduced) onFound(); else moving = true; }
    else if (!facing) dwell.current = 0;
    moving = stepSpring(glow.current, facing || s.read ? 1 : 0, dt, 120, 16, reduced) || moving;
    if (stickerMat.current) stickerMat.current.emissiveIntensity = 0.06 + glow.current.x * (facing ? 0.75 : 0.25);
    if (moving || s.dragging) invalidate();
  });

  const W = 0.22, H = 0.46, D = 0.46;
  return (
    <group position={[0, -0.2, 0]}>
      {/* soft floor shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <circleGeometry args={[0.36, 32]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* case */}
        <mesh position={[0, H / 2 + 0.012, 0]}>
          <boxGeometry args={[W, H, D]} />
          <meshStandardMaterial color="#4a545b" metalness={0.15} roughness={0.5} />
        </mesh>
        {/* feet */}
        {[-1, 1].map((sx) => [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 0.025), 0.006, sz * (D / 2 - 0.04)]}>
            <cylinderGeometry args={[0.016, 0.016, 0.012, 10]} /><meshStandardMaterial color="#111416" />
          </mesh>
        )))}
        {/* front bezel */}
        <mesh position={[0, H / 2 + 0.012, D / 2 + 0.006]}>
          <boxGeometry args={[W - 0.006, H - 0.006, 0.012]} />
          <meshStandardMaterial color="#262d32" roughness={0.55} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[0, 0.1 + i * 0.028, D / 2 + 0.0125]}>
            <boxGeometry args={[W - 0.06, 0.008, 0.002]} /><meshStandardMaterial color="#0c0f11" />
          </mesh>
        ))}
        <mesh position={[0, H - 0.05, D / 2 + 0.013]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.004, 20]} /><meshStandardMaterial color="#3a444a" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, H - 0.05, D / 2 + 0.0135]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.019, 0.0025, 6, 24]} /><meshStandardMaterial color="#79cfa6" emissive="#79cfa6" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        <mesh position={[0, H - 0.11, D / 2 + 0.013]}>
          <boxGeometry args={[W - 0.08, 0.02, 0.003]} /><meshStandardMaterial color="#2c3439" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* back panel: IO shield, fan, power socket */}
        <mesh position={[-0.03, H - 0.09, -D / 2 - 0.003]}>
          <boxGeometry args={[0.07, 0.15, 0.006]} /><meshStandardMaterial color="#8d979d" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, H - 0.25, -D / 2 - 0.004]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.006, 24]} /><meshStandardMaterial color="#14181b" />
        </mesh>
        <mesh position={[0, 0.06, -D / 2 - 0.004]}>
          <boxGeometry args={[0.07, 0.04, 0.008]} /><meshStandardMaterial color="#14181b" />
        </mesh>
        {/* right side vent */}
        <mesh position={[W / 2 + 0.002, H / 2 + 0.04, 0.02]}>
          <boxGeometry args={[0.002, 0.16, 0.2]} /><meshStandardMaterial color="#2f373c" roughness={0.8} />
        </mesh>
        {/* the asset tag, left side near the back */}
        <mesh position={[-W / 2 - 0.0015, 0.2, -0.07]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.27, 0.15]} />
          <meshStandardMaterial ref={stickerMat} map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.06} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

function makeSticker(asset: string, host: string) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 284;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  drawSticker(tex, asset, host);
  return tex;
}
function drawSticker(tex: THREE.CanvasTexture, asset: string, host: string) {
  const c = tex.image as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f1f2ee'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 22); g.fill();
  g.fillStyle = '#c9533f'; g.fillRect(0, 0, c.width, 46);
  g.fillStyle = '#fff'; g.font = '700 26px "Atkinson Hyperlegible", system-ui, sans-serif';
  g.textBaseline = 'middle'; g.fillText('Asset tag · Merbau University', 22, 24);
  g.fillStyle = '#141a1e'; g.font = '700 74px "JetBrains Mono", ui-monospace, monospace';
  g.fillText(asset, 22, 112);
  g.fillStyle = '#3a4952'; g.font = '400 30px "JetBrains Mono", ui-monospace, monospace';
  g.fillText(host, 24, 172);
  // barcode from the tag's characters so it is stable per asset
  let x = 24; let seed = 7;
  for (const ch of asset + host) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  g.fillStyle = '#141a1e';
  while (x < c.width - 28) { seed = (seed * 73 + 41) % 9973; const w = 2 + (seed % 4) * 2; g.fillRect(x, 206, w, 56); x += w + 2 + (seed % 3) * 2; }
  tex.needsUpdate = true;
}
