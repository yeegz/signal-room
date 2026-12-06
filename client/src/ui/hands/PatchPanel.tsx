import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { HandStage, spring, stepSpring, useReducedMotion, type HandSound } from './shared';

export type PatchPort = { id: string; label: string; tag: string };
export type PatchPanelProps = {
  ports: PatchPort[];
  /** Leave a port's `label` empty to show only its port and asset tag (the player has to match the tag).
   *  Adds the thick floor uplink cable. `true` uses the default Floor 3 uplink. */
  uplink?: boolean | PatchPort;
  onUnplug: (portId: string) => void;
  /** When set, plugs refuse to come out and this line explains why. */
  disabledReason?: string;
  /** Ports already out when the panel mounts. */
  defaultUnplugged?: string[];
  onSound?: (s: HandSound) => void;
};

const PITCH = 0.2;
const POP_PX = 90;        // pull distance (px) where a plug lets go
const HOLD_MS = 1100;     // the uplink needs this long held at full pull
const CABLE_COLORS = ['#3d7fb8', '#3fa39a', '#7d8a94', '#4f6db0', '#5aa06a', '#8a6db0', '#3d7fb8', '#3fa39a'];
const DEFAULT_UPLINK: PatchPort = { id: 'UPLINK', label: 'All of floor 3', tag: 'FLOOR-3' };

type Drag = { id: string | null; px: number; startY: number; uplinkHold: number | null };

/** How far the plug travels (m) for a pull fraction t: quick at first, then it resists. */
const travel = (t: number) => 0.075 * (1 - Math.exp(-2.4 * t)) / (1 - Math.exp(-2.4));

export function PatchPanel({ ports, uplink, onUnplug, disabledReason, defaultUnplugged = [], onSound }: PatchPanelProps) {
  const up = uplink === true ? DEFAULT_UPLINK : uplink || null;
  const all = useMemo(() => (up ? [...ports, up] : ports), [ports, up]);
  const [out, setOut] = useState<Set<string>>(() => new Set(defaultUnplugged));
  const [hover, setHover] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [line, setLine] = useState('');
  const outRef = useRef(out); outRef.current = out;
  // follow the game when it plugs a cable back in or pulls one elsewhere, without rebuilding the 3D view
  const outKey = [...defaultUnplugged].sort().join(',');
  useEffect(() => { setOut(new Set(outKey ? outKey.split(',') : [])); setHover(null); }, [outKey]);

  const unplug = useCallback((id: string) => {
    if (outRef.current.has(id) || disabledReason) return;
    const p = all.find((x) => x.id === id);
    if (!p) return;
    setOut((s) => new Set(s).add(id));
    onSound?.('unplug');
    setLine(up && id === up.id
      ? `The uplink is out. ${p.label} just went offline, not only one machine.`
      : `${p.id} is out. ${p.label || p.tag} is cut off; everything else stays online.`);
    onUnplug(id);
  }, [all, up, disabledReason, onSound, onUnplug]);

  const refuse = useCallback(() => { if (disabledReason) { setLine(disabledReason); onSound?.('snap'); } }, [disabledReason, onSound]);
  const uplinkLetGo = useCallback(() => {
    setLine('The uplink stays in. Pull and keep holding only if the whole floor must go dark.');
    onSound?.('snap');
  }, [onSound]);

  const hovered = all.find((p) => p.id === hover);
  return (
    <div className="hands hs-patch">
      <HandStage label={`Network patch panel with ${all.length} cables. Use the buttons below as an alternative to dragging.`} camera={{ position: [0, 0.5, 1.2 + all.length * 0.05], fov: 32 }}>
        <PatchScene ports={ports} up={up} out={out} hover={hover} setHover={setHover} unplug={unplug}
          refuse={refuse} disabled={!!disabledReason} setHolding={setHolding} uplinkLetGo={uplinkLetGo} onSound={onSound} />
      </HandStage>
      <p className="hs-line" aria-live="polite">{line}</p>
      {hovered && <p className="hs-sr" aria-live="off">{[hovered.id, hovered.tag, hovered.label].filter(Boolean).join(' · ')}</p>}
      <div className="hs-keys" role="group" aria-label="Unplug a port without dragging">
        {all.map((p) => {
          const isUp = !!up && p.id === up.id;
          const isOut = out.has(p.id);
          const common = {
            onFocus: () => setHover(p.id), onBlur: () => setHover((h) => (h === p.id ? null : h)),
            onMouseEnter: () => setHover(p.id), onMouseLeave: () => setHover((h) => (h === p.id ? null : h)),
          };
          if (isUp) return (
            <HoldButton key={p.id} disabled={isOut || !!disabledReason} holding={holding} setHolding={setHolding}
              onDone={() => unplug(p.id)} onCancel={uplinkLetGo} {...common}>
              {isOut ? 'Uplink out' : <>Hold to pull the uplink <span className="hs-tag">{p.tag}</span></>}
            </HoldButton>
          );
          return (
            <button key={p.id} type="button" className={`hs-key${isOut ? ' is-out' : ''}`} disabled={isOut || !!disabledReason}
              onClick={() => unplug(p.id)} {...common}>
              <b>{p.id}</b> {isOut ? 'out' : p.label} <span className="hs-tag">{p.tag}</span>
            </button>
          );
        })}
      </div>
      {disabledReason && <p className="hs-why">{disabledReason}</p>}
    </div>
  );
}

/** Press-and-hold button (pointer or Enter/Space). Fires once the hold completes. */
function HoldButton({ children, disabled, onDone, onCancel, holding, setHolding, ...rest }: {
  children: React.ReactNode; disabled: boolean; onDone: () => void; onCancel: () => void;
  holding: boolean; setHolding: (b: boolean) => void;
} & React.HTMLAttributes<HTMLButtonElement>) {
  const timer = useRef<number | null>(null);
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = window.setTimeout(() => { timer.current = null; setHolding(false); onDone(); }, HOLD_MS);
  };
  const stop = () => {
    if (!timer.current) return;
    clearTimeout(timer.current); timer.current = null; setHolding(false); onCancel();
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <button type="button" className={`hs-key hs-hold${holding ? ' is-holding' : ''}`} disabled={disabled}
      style={{ ['--hold' as string]: `${HOLD_MS}ms` }}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop(); }}
      {...rest}>
      <span className="hs-hold-fill" aria-hidden />
      <span className="hs-hold-text">{children}</span>
    </button>
  );
}

function PatchScene({ ports, up, out, hover, setHover, unplug, refuse, disabled, setHolding, uplinkLetGo, onSound }: {
  ports: PatchPort[]; up: PatchPort | null; out: Set<string>; hover: string | null; setHover: (id: string | null) => void;
  unplug: (id: string) => void; refuse: () => void; disabled: boolean; setHolding: (b: boolean) => void;
  uplinkLetGo: () => void; onSound?: (s: HandSound) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const drag = useRef<Drag>({ id: null, px: 0, startY: 0, uplinkHold: null });
  const n = ports.length + (up ? 1 : 0);
  const width = n * PITCH + 0.34;
  const x0 = -((n - 1) * PITCH) / 2;
  const holdTimer = useRef<number | null>(null);
  const strained = useRef(false);

  // Shared cable geometries: one normal, one thick for the uplink. Built once.
  const geo = useMemo(() => {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.11), new THREE.Vector3(0, -0.01, 0.2),
      new THREE.Vector3(0, -0.12, 0.3), new THREE.Vector3(0, -0.45, 0.36),
    ]);
    return { thin: new THREE.TubeGeometry(path, 24, 0.014, 8), thick: new THREE.TubeGeometry(path, 24, 0.026, 10) };
  }, []);
  useEffect(() => () => { geo.thin.dispose(); geo.thick.dispose(); }, [geo]);

  const strip = useMemo(() => makeStrip(ports, up), [ports, up]);
  useEffect(() => () => strip.dispose(), [strip]);
  useEffect(() => { document.fonts?.ready.then(() => { drawStrip(strip, ports, up); invalidate(); }); }, [strip, ports, up, invalidate]);

  const clearHold = () => { if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; } setHolding(false); };

  const grab = useCallback((id: string, ev: PointerEvent) => {
    if (out.has(id)) return;
    if (disabled) { refuse(); return; }
    drag.current.id = id; drag.current.px = 0; drag.current.startY = ev.clientY;
    strained.current = false;
    onSound?.('grab');
    document.body.style.cursor = 'grabbing';
    const isUp = !!up && id === up.id;
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d.id) return;
      d.px = Math.max(0, e.clientY - d.startY);
      const t = d.px / POP_PX;
      if (t > 0.6 && !strained.current) { strained.current = true; onSound?.('strain'); }
      if (t >= 1) {
        if (!isUp) { end(true); setHover(null); unplug(id); return; }
        if (!holdTimer.current) {
          setHolding(true);
          holdTimer.current = window.setTimeout(() => { holdTimer.current = null; setHolding(false); end(true); setHover(null); unplug(id); }, HOLD_MS);
        }
      } else if (isUp && holdTimer.current) clearHold();
      invalidate();
    };
    const end = (popped = false) => {
      const was = drag.current.id;
      drag.current.id = null; drag.current.px = 0;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up_);
      window.removeEventListener('pointercancel', up_);
      document.body.style.cursor = '';
      if (!popped && was) {
        if (isUp) { clearHold(); if (strained.current) uplinkLetGo(); }
        else if (strained.current) onSound?.('snap');
      }
      invalidate();
    };
    const up_ = () => end(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up_);
    window.addEventListener('pointercancel', up_);
  }, [out, disabled, refuse, onSound, up, unplug, invalidate, setHolding, uplinkLetGo, setHover]);

  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);
  useEffect(() => { invalidate(); }, [hover, out, invalidate]);

  const all = up ? [...ports, up] : ports;
  return (
    <group position={[0, 0.05, 0]}>
      {/* chassis */}
      <mesh position={[0, 0, -0.17]}>
        <boxGeometry args={[width, 0.3, 0.34]} />
        <meshStandardMaterial color="#353e44" metalness={0.2} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0.002]}>
        <boxGeometry args={[width - 0.04, 0.26, 0.006]} />
        <meshStandardMaterial color="#3c464c" metalness={0.15} roughness={0.55} />
      </mesh>
      {/* rack ears with screws */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (width / 2 + 0.035), 0, 0.0]}>
          <mesh><boxGeometry args={[0.07, 0.3, 0.012]} /><meshStandardMaterial color="#3a454c" metalness={0.7} roughness={0.35} /></mesh>
          {[0.1, -0.1].map((y) => (
            <mesh key={y} position={[0, y, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.011, 0.011, 0.006, 12]} /><meshStandardMaterial color="#8d979d" metalness={0.9} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}
      {/* label strip above the ports */}
      <mesh position={[0, 0.108, 0.007]}>
        <planeGeometry args={[n * PITCH, 0.036]} />
        <meshBasicMaterial map={strip} toneMapped={false} />
      </mesh>
      {all.map((p, i) => {
        const isUp = !!up && p.id === up.id;
        return (
          <Port key={p.id} id={p.id} x={x0 + i * PITCH} thick={isUp} color={isUp ? '#e6a947' : CABLE_COLORS[i % CABLE_COLORS.length]}
            out={out.has(p.id)} hovered={hover === p.id} drag={drag} geo={isUp ? geo.thick : geo.thin}
            tip={[isUp ? 'Uplink' : p.id, p.tag, p.label].filter(Boolean).join(' · ')}
            onOver={() => { setHover(p.id); if (!drag.current.id) document.body.style.cursor = out.has(p.id) ? '' : 'grab'; }}
            onOut={() => { setHover(null); if (!drag.current.id) document.body.style.cursor = ''; }}
            onGrab={(e) => grab(p.id, e)} />
        );
      })}
    </group>
  );
}

function Port({ id, x, thick, color, out, hovered, drag, geo, tip, onOver, onOut, onGrab }: {
  id: string; x: number; thick: boolean; color: string; out: boolean; hovered: boolean;
  drag: React.MutableRefObject<Drag>; geo: THREE.TubeGeometry; tip: string;
  onOver: () => void; onOut: () => void; onGrab: (e: PointerEvent) => void;
}) {
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const plug = useRef<THREE.Group>(null);
  const cable = useRef<THREE.Group>(null);
  const strand = useRef<THREE.Mesh>(null);
  const strandMat = useRef<THREE.MeshStandardMaterial>(null);
  const bootMat = useRef<THREE.MeshStandardMaterial>(null);
  const z = useRef(spring(0)); const y = useRef(spring(0)); const tilt = useRef(spring(0));
  const base = useMemo(() => new THREE.Color(color), [color]);
  const hot = useMemo(() => new THREE.Color('#e6a947'), []);
  const w = thick ? 0.12 : 0.09; const h = thick ? 0.09 : 0.072;
  useEffect(() => { invalidate(); }, [out, hovered, invalidate]);

  useFrame((_, dt) => {
    const d = drag.current;
    const active = d.id === id;
    const t = active ? Math.min(1, d.px / POP_PX) : 0;
    const shake = active && t > 0.7 ? Math.sin(d.px * 1.7) * 0.0025 * (t - 0.7) / 0.3 : 0;
    let moving = false;
    // Popped plugs drop on a looser spring so they bounce once and settle.
    moving = stepSpring(z.current, out ? 0.22 : active ? travel(t) : 0, dt, out ? 120 : 420, out ? 11 : 26, reduced || (active && !out)) || moving;
    moving = stepSpring(y.current, out ? -0.1 : shake, dt, 110, 9, reduced || (active && !out)) || moving;
    moving = stepSpring(tilt.current, out ? 0.75 : t * 0.08, dt, 100, 9, reduced) || moving;
    const g = plug.current!;
    g.position.set(x, y.current.x, z.current.x);
    g.rotation.x = tilt.current.x;
    // Tension: the cable straightens toward you and the latch strand stretches and warms.
    if (cable.current) { cable.current.scale.set(1, 1 - 0.38 * t, 1 + 0.5 * t); }
    if (strand.current && strandMat.current) {
      const len = out ? 0 : z.current.x;
      strand.current.visible = len > 0.003;
      strand.current.scale.set(1 - 0.5 * t, Math.max(len, 0.001), 1 - 0.5 * t);
      strand.current.position.z = len / 2;
      strandMat.current.emissive.copy(base).lerp(hot, t);
      strandMat.current.emissiveIntensity = 0.2 + t * 1.4;
    }
    if (bootMat.current) bootMat.current.emissiveIntensity = hovered && !out ? 0.35 : 0;
    if (moving || active) invalidate();
  });

  return (
    <group>
      {/* socket */}
      <mesh position={[x, 0.004, 0.004]}>
        <boxGeometry args={[w + 0.022, h + 0.02, 0.01]} />
        <meshStandardMaterial color="#0b0e10" roughness={0.9} />
      </mesh>
      {/* link light above the port: lit while a cable is in */}
      <mesh position={[x, h / 2 + 0.036, 0.008]}>
        <boxGeometry args={[0.022, 0.012, 0.008]} />
        <meshStandardMaterial color={out ? '#1a1f22' : thick ? '#e6a947' : '#79cfa6'} emissive={out ? '#000000' : thick ? '#e6a947' : '#79cfa6'} emissiveIntensity={out ? 0 : 1.6} toneMapped={false} />
      </mesh>
      {/* latch strand that stretches while you pull */}
      <group position={[x, 0, 0]}>
        <mesh ref={strand} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <cylinderGeometry args={[thick ? 0.012 : 0.008, thick ? 0.012 : 0.008, 1, 8]} />
          <meshStandardMaterial ref={strandMat} color="#1c2226" emissive={color} emissiveIntensity={0.2} />
        </mesh>
      </group>
      <group ref={plug} position={[x, 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onOver(); }}
        onPointerOut={(e) => { e.stopPropagation(); onOut(); }}
        onPointerDown={(e) => { e.stopPropagation(); onGrab(e.nativeEvent); }}>
        <mesh position={[0, 0, 0.055]}>
          <boxGeometry args={[w, h, 0.11]} />
          <meshStandardMaterial ref={bootMat} color={color} emissive={color} emissiveIntensity={0} roughness={0.38} metalness={0.05} />
        </mesh>
        <mesh position={[0, h / 2 + 0.006, 0.06]}>
          <boxGeometry args={[w * 0.55, 0.012, 0.08]} />
          <meshStandardMaterial color={color} roughness={0.3} />
        </mesh>
        <group ref={cable}>
          <mesh geometry={geo}>
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        </group>
        {hovered && (
          <Html position={[0, h / 2 + 0.07, 0.04]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="hs-tip">{tip}</div>
          </Html>
        )}
      </group>
    </group>
  );
}

function makeStrip(ports: PatchPort[], up: PatchPort | null) {
  const c = document.createElement('canvas');
  const n = ports.length + (up ? 1 : 0);
  c.width = n * 200; c.height = 40;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  drawStrip(tex, ports, up);
  return tex;
}
function drawStrip(tex: THREE.CanvasTexture, ports: PatchPort[], up: PatchPort | null) {
  const c = tex.image as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9d4c9'; g.fillRect(0, 0, c.width, c.height);
  const all = up ? [...ports, up] : ports;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  all.forEach((p, i) => {
    const cx = i * 200 + 100;
    g.fillStyle = '#1b2226';
    g.font = '700 24px "Atkinson Hyperlegible", system-ui, sans-serif';
    g.fillText(up && p.id === up.id ? 'UP' : p.id, cx - 62, 21);
    g.font = '400 20px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = up && p.id === up.id ? '#8a5a12' : '#33414a';
    g.fillText(p.tag, cx + 22, 21);
    if (i) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(i * 200, 6, 2, 28); }
  });
  tex.needsUpdate = true;
}
