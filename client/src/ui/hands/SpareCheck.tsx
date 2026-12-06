import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import { HandStage, spring, stepSpring, useReducedMotion, type HandSound } from './shared';

export type SpareCheckItem = { id: string; label: string; /** Plain line shown when it passes. */ result: string };
export type SpareCheckProps = {
  checks: SpareCheckItem[];
  onAllPassed: () => void;
  onSound?: (s: HandSound) => void;
};

export function SpareCheck({ checks, onAllPassed, onSound }: SpareCheckProps) {
  const [passed, setPassed] = useState<string[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [line, setLine] = useState('');
  const fired = useRef(false);

  const press = useCallback((id: string) => {
    const c = checks.find((x) => x.id === id);
    if (!c) return;
    setPassed((p) => (p.includes(id) ? p : [...p, id]));
    setLine(c.result);
    onSound?.('tick');
  }, [checks, onSound]);

  useEffect(() => {
    if (fired.current || !checks.length || passed.length < checks.length) return;
    fired.current = true;
    setLine('Every check passed. The spare is ready to hand over.');
    onAllPassed();
  }, [passed, checks, onAllPassed]);

  return (
    <div className="hands hs-spare">
      <HandStage label={`Spare PC front panel with ${checks.length} check lights, ${passed.length} passed.`} camera={{ position: [0.35, 0.3, 1.25], fov: 30 }}>
        <SpareScene checks={checks} passed={passed} hover={hover} setHover={setHover} press={press} />
      </HandStage>
      <p className="hs-line" aria-live="polite">{line}</p>
      <div className="hs-keys" role="group" aria-label="Run checks without the model">
        {checks.map((c) => {
          const ok = passed.includes(c.id);
          return (
            <button key={c.id} type="button" className={`hs-key${ok ? ' is-ok' : ''}`} disabled={ok}
              onFocus={() => setHover(c.id)} onBlur={() => setHover(null)} onClick={() => press(c.id)}>
              {ok ? <>{c.label}: passed</> : <>Check {c.label.toLowerCase()}</>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SpareScene({ checks, passed, hover, setHover, press }: {
  checks: SpareCheckItem[]; passed: string[]; hover: string | null;
  setHover: (id: string | null) => void; press: (id: string) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); }, [passed, hover, invalidate]);
  const H = 0.5; const W = 0.24;
  const gap = Math.min(0.085, (H - 0.16) / Math.max(1, checks.length));
  return (
    <group position={[0, -0.22, 0]} rotation={[0, 0.42, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <circleGeometry args={[0.36, 32]} /><meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <mesh position={[0, H / 2, 0]}>
        <boxGeometry args={[W, H, 0.42]} /><meshStandardMaterial color="#d7dadc" metalness={0.2} roughness={0.5} />
      </mesh>
      <mesh position={[0, H / 2, 0.213]}>
        <boxGeometry args={[W - 0.02, H - 0.02, 0.008]} /><meshStandardMaterial color="#c6cacd" roughness={0.6} />
      </mesh>
      {checks.map((c, i) => (
        <Indicator key={c.id} y={H - 0.1 - i * gap} ok={passed.includes(c.id)} hovered={hover === c.id}
          onOver={() => { setHover(c.id); document.body.style.cursor = 'pointer'; }}
          onOut={() => { setHover(null); document.body.style.cursor = ''; }}
          onPress={() => press(c.id)} />
      ))}
    </group>
  );
}

function Indicator({ y, ok, hovered, onOver, onOut, onPress }: {
  y: number; ok: boolean; hovered: boolean; onOver: () => void; onOut: () => void; onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const btn = useRef<THREE.Mesh>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const depth = useRef(spring(0)); const lit = useRef(spring(ok ? 1 : 0));
  const pressed = useRef(false);
  useEffect(() => { invalidate(); }, [ok, invalidate]);
  useFrame((_, dt) => {
    let m = stepSpring(depth.current, pressed.current ? -0.008 : 0, dt, 500, 22, reduced);
    m = stepSpring(lit.current, ok ? 1 : 0, dt, 160, 14, reduced) || m;
    btn.current!.position.z = 0.222 + depth.current.x;
    if (led.current) led.current.emissiveIntensity = 0.05 + lit.current.x * 2.2;
    if (m) invalidate();
  });
  return (
    <group position={[0, y, 0]}>
      <mesh ref={btn} position={[0.03, 0, 0.222]}
        onPointerOver={(e) => { e.stopPropagation(); onOver(); }} onPointerOut={(e) => { e.stopPropagation(); onOut(); pressed.current = false; invalidate(); }}
        onPointerDown={(e) => { e.stopPropagation(); pressed.current = true; invalidate(); }}
        onPointerUp={(e) => { e.stopPropagation(); if (pressed.current) { pressed.current = false; onPress(); invalidate(); } }}>
        <boxGeometry args={[0.1, 0.04, 0.014]} />
        <meshStandardMaterial color={hovered ? '#eef0f1' : '#b6bbbf'} roughness={0.35} />
      </mesh>
      <mesh position={[-0.065, 0, 0.219]}>
        <boxGeometry args={[0.026, 0.016, 0.008]} />
        <meshStandardMaterial ref={led} color={ok ? '#79cfa6' : '#4a5257'} emissive="#79cfa6" emissiveIntensity={0.05} toneMapped={false} />
      </mesh>
    </group>
  );
}
