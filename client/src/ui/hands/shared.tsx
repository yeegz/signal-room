import '../../hands.css';
import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { IS_PHONE } from '../../store';

/** Sound hooks every hands-on component may emit. Map them to `sfx()` in the panel. */
export type HandSound = 'grab' | 'strain' | 'unplug' | 'snap' | 'turn' | 'found' | 'drop' | 'stamp' | 'seal' | 'tick';

/** True when the player asked for reduced motion (html.reduced) or the OS does. */
export function useReducedMotion(): boolean {
  const read = () =>
    typeof document !== 'undefined' &&
    (document.documentElement.classList.contains('reduced') ||
      (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches));
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setReduced(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(read());
    mq.addEventListener('change', on);
    return () => { mo.disconnect(); mq.removeEventListener('change', on); };
  }, []);
  return reduced;
}

/** A damped spring value. Mutated in place, so no per-frame allocation. */
export type Spring = { x: number; v: number };
export const spring = (x = 0): Spring => ({ x, v: 0 });

/** Step the spring toward `target`. Returns true while it is still moving. */
export function stepSpring(s: Spring, target: number, dt: number, stiffness = 260, damping = 18, snap = false): boolean {
  if (snap) { s.x = target; s.v = 0; return false; }
  const h = Math.min(dt, 1 / 30);
  s.v += (stiffness * (target - s.x) - damping * s.v) * h;
  s.x += s.v * h;
  if (Math.abs(target - s.x) < 1e-4 && Math.abs(s.v) < 1e-3) { s.x = target; s.v = 0; return false; }
  return true;
}

/**
 * Lazy-mounted, on-demand r3f stage. The Canvas only mounts once the box scrolls
 * into view, and only renders when something calls invalidate().
 */
export function HandStage({ children, camera, label, className = '' }: {
  children: ReactNode;
  camera: { position: [number, number, number]; fov: number };
  label: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return (
    <div ref={box} className={`hs-stage ${className}`} role="img" aria-label={label}>
      {seen && (
        <Canvas frameloop="demand" dpr={IS_PHONE ? [1, 1.5] : [1, 2]} camera={{ ...camera, near: 0.05, far: 20 }} gl={{ antialias: !IS_PHONE, alpha: true }} shadows={false}>
          <hemisphereLight args={['#dfe9f0', '#1a1410', 0.55]} />
          <directionalLight position={[2.2, 3, 2.6]} intensity={2.1} color="#fff1e2" />
          <directionalLight position={[-2.5, 1.2, -1.5]} intensity={0.9} color="#7fd3c8" />
          <pointLight position={[0, -0.4, 1.4]} intensity={0.6} color="#e8a86a" distance={4} />
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>
      )}
    </div>
  );
}
