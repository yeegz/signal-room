// The running score, always in the corner. Every logged move is scored (results/decisions.ts):
// good moves add points, costly ones take them away. When the score changes, the move floats out
// under the pill with its points, then settles away. Motion is entrance-only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../store';
import { decisionsOf, totalOf, type Decision } from './results/decisions';
import { sfx } from '../audio';

type Float = Decision & { t: number };

export function ScorePill() {
  const v = useGame((s) => s.view)!;
  const decisions = useMemo(() => decisionsOf(v), [v]);
  const total = totalOf(decisions);
  const seen = useRef<Set<string> | undefined>(undefined);
  const [floats, setFloats] = useState<Float[]>([]);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    // First render (or a rewind): remember what is already there; only new moves float out.
    if (!seen.current || decisions.length < seen.current.size) { seen.current = new Set(decisions.map((d) => d.key + d.label)); return; }
    const fresh = decisions.filter((d) => !seen.current!.has(d.key + d.label));
    if (!fresh.length) return;
    fresh.forEach((d) => seen.current!.add(d.key + d.label));
    const now = Date.now();
    setFloats((f) => [...f, ...fresh.map((d, i) => ({ ...d, t: now + i }))].slice(-3));
    setBump((b) => b + 1);
    sfx(fresh.some((d) => d.pts < 0) ? 'error-2' : 'ui-select', { volume: 0.35 });
  }, [decisions]);

  useEffect(() => {
    if (!floats.length) return;
    const id = setTimeout(() => setFloats((f) => f.slice(1)), 3600);
    return () => clearTimeout(id);
  }, [floats]);

  return (
    <div className="hud-score">
      <div className={`score-pill${bump ? ' bump' : ''}`} key={bump} title="Your score: good moves add points, costly moves take them away. Every move is listed on the results.">
        <svg viewBox="0 0 20 20" aria-hidden><path d="M10 2.6l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 7.9l5-.7z" /></svg>
        <b>{total}</b><span>points</span>
      </div>
      <div className="score-floats" aria-live="polite">
        {floats.map((f) => (
          <div key={f.t} className={`score-float ${f.pts < 0 ? 'minus' : 'plus'}`}>
            <b>{f.pts > 0 ? '+' : '−'}{Math.abs(f.pts)}</b><span>{f.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
