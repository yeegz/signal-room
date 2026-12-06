// Physical details for the Risk Walk: some are risks, some only look like them.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useGame } from '../store';
import type { V3 } from './layout';
import { HOTSPOT_BY_ID, hotspotsFor, type HotspotId } from '@shared/scenario/riskWalk';
import type { Interactable } from './interactables';

/** Where each hotspot lives. `walkOnly`: only during the 15:55 walk (the main shift uses the same object differently). */
export const HOTSPOT_POS: Record<HotspotId, { center: V3; half: V3; walkOnly?: boolean }> = {
  'sticky-password': { center: [-3.37, 0.97, 0.255], half: [0.05, 0.05, 0.04] },
  'unlocked-screen': { center: [1.6, 1.07, 0.24], half: [0.28, 0.17, 0.05], walkOnly: true },
  'usb-drop': { center: [-2.7, 0.03, 4.25], half: [0.14, 0.07, 0.14] },
  'door-propped': { center: [4.78, 0.24, 2.55], half: [0.22, 0.24, 0.22], walkOnly: true },
  'printer-payslips': { center: [2.4, 0.98, 4.55], half: [0.28, 0.2, 0.24] },
  'qr-sticker': { center: [-1.12, 1.33, -4.95], half: [0.07, 0.07, 0.03] },
  'switch-default': { center: [6.42, 1.62, 3.3], half: [0.05, 0.08, 0.28], walkOnly: true },
  'spare-updates': { center: [-5.06, 1.07, 3.5], half: [0.05, 0.17, 0.28] },
  'shared-admin': { center: [5.35, 0.79, -3.42], half: [0.1, 0.05, 0.08] },
  'guest-wifi': { center: [-0.62, 1.22, 4.5], half: [0.12, 0.1, 0.05] },
  'backup-notice': { center: [2.2, 1.75, -4.92], half: [0.95, 0.55, 0.08], walkOnly: true },
  'locked-cabinet': { center: [-6.75, 0.85, -3.8], half: [0.3, 0.85, 0.8] },
  'report-poster': { center: [-1.3, 1.78, -4.97], half: [0.3, 0.27, 0.03], walkOnly: true },
  'visitor-log': { center: [-1.85, 0.66, 4.6], half: [0.2, 0.08, 0.16] },
};

export function hotspotInteractables(walk: boolean, difficulty: 1 | 2 | 3 | 4 | 5): Interactable[] {
  const set = walk ? hotspotsFor(difficulty) : hotspotsFor(3);
  const st = useGame.getState();
  return set
    .filter((h) => walk || !HOTSPOT_POS[h.id].walkOnly)
    .map((h) => {
      const p = HOTSPOT_POS[h.id];
      const logged = st.notebook.some((e) => e.hotspotId === h.id);
      return {
        id: `hs:${h.id}`, label: logged ? `${h.title} (in notebook)` : walk ? h.title : `Look closer · ${h.where}`, verb: 'Examine',
        center: p.center, half: p.half, enabled: true,
        use: () => {
          const s = useGame.getState();
          if (!s.examined.includes(h.id)) s.set({ examined: [...s.examined, h.id] });
          s.openPanel(`hs:${h.id}`, 'binder', h.id);
        },
      } satisfies Interactable;
    });
}

function useCanvas(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }, [w, h]);
  useEffect(() => { const g = (tex.image as HTMLCanvasElement).getContext('2d')!; draw(g, w, h); tex.needsUpdate = true; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return tex;
}
const F = '"Atkinson Hyperlegible", system-ui, sans-serif';

function Note({ position, rotation = [0, 0, 0], size = [0.08, 0.08], color = '#f6e27a', lines, font = 30 }: { position: V3; rotation?: V3; size?: [number, number]; color?: string; lines: string[]; font?: number }) {
  const tex = useCanvas((g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2a2a'; g.font = `${font}px ${F}`;
    lines.forEach((l, i) => g.fillText(l, 12, 44 + i * (font + 10)));
  }, 256, 256 * (size[1] / size[0]));
  return <mesh position={position} rotation={rotation}><planeGeometry args={size} /><meshStandardMaterial map={tex} roughness={0.95} /></mesh>;
}

export function RiskProps() {
  const walk = useGame((s) => s.walk);
  const qr = useCanvas((g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111';
    const n = 21, cell = (w - 20) / n;
    const rnd = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.abs(rnd(y * n + x)) > 0.5) g.fillRect(10 + x * cell, 10 + y * cell, cell, cell);
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) { g.fillStyle = '#111'; g.fillRect(10 + ox * cell, 10 + oy * cell, 7 * cell, 7 * cell); g.fillStyle = '#fff'; g.fillRect(10 + (ox + 1) * cell, 10 + (oy + 1) * cell, 5 * cell, 5 * cell); g.fillStyle = '#111'; g.fillRect(10 + (ox + 2) * cell, 10 + (oy + 2) * cell, 3 * cell, 3 * cell); }
    g.fillStyle = '#e0a23a'; g.fillRect(0, h - 44, w, 44); g.fillStyle = '#111'; g.font = `700 26px ${F}`; g.fillText('Scan: FREE parking', 14, h - 14);
  }, 256, 300);
  const spare = useCanvas((g, w, h) => {
    g.fillStyle = '#123'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f1d3a1'; g.font = `700 30px ${F}`; g.fillText('Updates paused for 47 days', 24, 120);
    g.fillStyle = '#b9c7d3'; g.font = `22px ${F}`; g.fillText('Resume updates · Remind me later', 24, 160);
  }, 512, 300);
  return (
    <group>
      {/* sticky note on Amina's monitor */}
      <Note position={[-3.37, 0.97, 0.252]} lines={['payroll:', 'Merbau#', 'Dec2026']} font={40} />
      {/* USB stick near the entrance */}
      <group position={[-2.7, 0.012, 4.25]} rotation={[0, 0.6, 0]}>
        <mesh castShadow><boxGeometry args={[0.06, 0.012, 0.022]} /><meshStandardMaterial color="#1d2b44" /></mesh>
        <mesh position={[0.038, 0, 0]}><boxGeometry args={[0.018, 0.008, 0.014]} /><meshStandardMaterial color="#b8bec4" metalness={0.8} roughness={0.3} /></mesh>
        <Note position={[-0.005, 0.0065, 0]} rotation={[-Math.PI / 2, 0, 0]} size={[0.04, 0.016]} color="#ffffff" lines={['Salary 2027']} font={44} />
      </group>
      {/* printer with payslips */}
      <group position={[2.4, 0, 4.6]}>
        <mesh position={[0, 0.36, 0]} castShadow><boxGeometry args={[0.6, 0.72, 0.5]} /><meshStandardMaterial color="#d8dcdf" roughness={0.8} /></mesh>
        <mesh position={[0, 0.88, 0]} castShadow><boxGeometry args={[0.5, 0.3, 0.42]} /><meshStandardMaterial color="#e9ecef" roughness={0.5} /></mesh>
        <mesh position={[0, 1.035, -0.05]}><boxGeometry args={[0.46, 0.01, 0.22]} /><meshStandardMaterial color="#40484f" /></mesh>
        <Note position={[0, 1.042, -0.06]} rotation={[-Math.PI / 2, 0, 0.05]} size={[0.21, 0.28]} color="#fbfbf8" lines={['PAYSLIP · DEC', 'Name: N. Aziz', 'IC: 9•••••-••', 'Net: RM 5,4••', 'Bank: ••••3301']} font={26} />
      </group>
      {/* QR sticker over the reporting poster */}
      <mesh position={[-1.12, 1.33, -4.965]} rotation={[0, 0, 0.08]}><planeGeometry args={[0.12, 0.14]} /><meshStandardMaterial map={qr} roughness={0.6} /></mesh>
      {/* spare: updates paused */}
      <mesh position={[-5.07, 1.07, 3.5]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.5, 0.29]} /><meshBasicMaterial map={spare} toneMapped={false} /></mesh>
      {/* shared admin note on the security desk */}
      <Note position={[5.35, 0.772, -3.42]} rotation={[-Math.PI / 2, 0, -0.2]} size={[0.15, 0.1]} color="#fdfdf6" lines={['it-admin / Merbau123', 'shared, do not change']} font={22} />
      {/* guest Wi-Fi sign by the coffee machine */}
      <Note position={[-0.62, 1.22, 4.53]} rotation={[0, Math.PI, 0]} size={[0.2, 0.14]} color="#eef5f4" lines={['Guest Wi-Fi', 'MerbauGuest', 'pw: visit-2026', '(visitors only)']} font={28} />
      {/* visitor log on a side table near the entry */}
      <group position={[-1.85, 0, 4.6]}>
        <mesh position={[0, 0.3, 0]} castShadow><boxGeometry args={[0.5, 0.6, 0.4]} /><meshStandardMaterial color="#8a6a4a" roughness={0.7} /></mesh>
        <Note position={[0, 0.605, 0]} rotation={[-Math.PI / 2, 0, 0]} size={[0.3, 0.22]} color="#fbf8ee" lines={['Visitor log · 6 Dec', '09:10 J. Tan  out 10:02', '14:30 Courier out 14:41']} font={22} />
      </group>
      {walk && (
        <>
          {/* closet door propped open with a box */}
          <mesh position={[4.95, 1.02, 2.45]} rotation={[0, -1.1, 0]}><boxGeometry args={[0.92, 2.02, 0.04]} /><meshStandardMaterial color="#7b8792" roughness={0.6} /></mesh>
          <mesh position={[4.78, 0.2, 2.55]} castShadow><boxGeometry args={[0.36, 0.4, 0.3]} /><meshStandardMaterial color="#b48a5a" roughness={0.9} /></mesh>
          {/* default credential label on the switch */}
          <Note position={[6.43, 1.62, 3.3]} rotation={[0, -Math.PI / 2, 0]} size={[0.3, 0.07]} color="#ffffff" lines={['mgmt: admin / admin (default)']} font={30} />
        </>
      )}
      {!walk && (
        // the closet door in the main shift: closed-but-unlocked leaf swung inward
        <mesh position={[5.05, 1.02, 2.35]} rotation={[0, -1.45, 0]}><boxGeometry args={[0.92, 2.02, 0.04]} /><meshStandardMaterial color="#7b8792" roughness={0.6} /></mesh>
      )}
    </group>
  );
}

export { HOTSPOT_BY_ID };
