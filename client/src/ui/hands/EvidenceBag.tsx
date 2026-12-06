import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion, type HandSound } from './shared';

/** One collected item, as written on the bag label. */
export type BagEntry = { name: string; time: string; hash: string };
/** What the sealed bag records: the chain-of-custody line. */
export type SealRecord = { entries: BagEntry[]; sealedAt: string; hash: string; collector: string; caseId: string };

export type EvidenceBagProps = {
  /** What gets collected, in plain words. */
  items: string[];
  /** Fires once the bag is sealed (after the stamp lands), with the custody record. */
  onSealed: (rec: SealRecord) => void;
  onSound?: (s: HandSound) => void;
  /** Who collects it (goes on the label). */
  collector?: string;
  caseId?: string;
  /** The current time as it should be written on the label (the game clock). */
  now?: () => string;
  /** Mixed into each fingerprint so different PCs give different hashes. */
  seed?: string;
};

/** A stable, synthetic SHA-256-style fingerprint (fictional data for the custody record). */
export function fakeSha256(seed: string): string {
  let out = '';
  let h = 2166136261;
  for (let r = 0; out.length < 64; r++) {
    for (const ch of `${seed}:${r}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    out += h.toString(16).padStart(8, '0');
  }
  return out.slice(0, 64);
}
export const shortHash = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`;

const clockNow = () => new Date().toTimeString().slice(0, 8);

/** The printed bag label: one row per item as it goes in, then the sealed custody line. */
export function BagLabel({ items, entries, collector, caseId, seal }: { items: string[]; entries: BagEntry[]; collector: string; caseId: string; seal?: { at: string; hash: string } }) {
  return (
    <div className={`hs-label${seal ? ' is-sealed' : ''}`} aria-label="Bag label">
      <div className="hs-label-head"><b>Evidence bag</b><span className="mono">Case {caseId}</span></div>
      <ol className="hs-label-rows">
        {items.map((name) => {
          const e = entries.find((x) => x.name === name);
          return (
            <li key={name} className={e ? 'is-filled' : ''}>
              <span className="hs-label-item">{name}</span>
              {e
                ? <><span className="mono hs-label-t">{e.time}</span><span className="mono hs-label-h" title={`SHA-256 ${e.hash}`}>{shortHash(e.hash)}</span><span className="hs-label-by">{collector}</span></>
                : <span className="hs-label-empty">waiting</span>}
            </li>
          );
        })}
      </ol>
      {seal && (
        <p className="hs-label-seal">
          <span className="hs-label-stamp">Sealed</span>
          <span>by {collector} at <span className="mono">{seal.at}</span> · SHA-256 <span className="mono" title={seal.hash}>{shortHash(seal.hash)}</span></span>
        </p>
      )}
    </div>
  );
}

type Drag = { i: number; x: number; y: number; sx: number; sy: number; moved: boolean; id: number };

export function EvidenceBag({ items, onSealed, onSound, collector = 'Arif', caseId = 'SR-0412', now = clockNow, seed = '' }: EvidenceBagProps) {
  const reduced = useReducedMotion();
  const [entries, setEntries] = useState<BagEntry[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState(false);
  const [returning, setReturning] = useState<number | null>(null);
  const [seal, setSeal] = useState<{ at: string; hash: string } | null>(null);
  const [line, setLine] = useState('');
  const bag = useRef<HTMLDivElement>(null);
  const sealBtn = useRef<HTMLButtonElement>(null);
  const suppressClick = useRef(false);
  const inBag = items.map((name, i) => (entries.some((e) => e.name === name) ? i : -1)).filter((i) => i >= 0);
  const full = entries.length === items.length && items.length > 0;

  const add = useCallback((i: number) => {
    const name = items[i];
    setEntries((cur) => {
      if (cur.some((e) => e.name === name)) return cur;
      const time = now();
      const next = [...cur, { name, time, hash: fakeSha256(`${seed}:${name}:${time}`) }];
      const left = items.length - next.length;
      setLine(left ? `${name} logged at ${time}.` : '');
      return next;
    });
    onSound?.('drop');
    window.setTimeout(() => onSound?.('stamp'), reduced ? 0 : 260);
  }, [items, onSound, now, seed, reduced]);

  // Move focus to the seal step once everything is in, so keyboard players land on it.
  useEffect(() => { if (full && !seal) sealBtn.current?.focus({ preventScroll: true }); }, [full, seal]);

  const doSeal = () => {
    if (seal || !full) return;
    const at = now();
    const hash = fakeSha256(`${seed}:sealed:${at}:${entries.map((e) => e.hash).join('')}`);
    setSeal({ at, hash });
    onSound?.('seal');
    setLine('Sealed. Nothing can be added or changed now without breaking the seal.');
    window.setTimeout(() => onSealed({ entries, sealedAt: at, hash, collector, caseId }), reduced ? 0 : 1100);
  };

  const hit = (x: number, y: number) => {
    const r = bag.current?.getBoundingClientRect();
    return !!r && x > r.left - 16 && x < r.right + 16 && y > r.top - 16 && y < r.bottom + 16;
  };

  const down = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || inBag.includes(i)) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    setReturning(null);
    setDrag({ i, x: 0, y: 0, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = e.clientX - drag.sx; const y = e.clientY - drag.sy;
    const moved = drag.moved || Math.hypot(x, y) > 6;
    if (moved && !drag.moved) onSound?.('grab');
    setDrag({ ...drag, x, y, moved });
    setOver(moved && hit(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, moved } = drag;
    setDrag(null); setOver(false);
    if (!moved) return; // a plain tap or click: let onClick add it
    suppressClick.current = true;
    if (hit(e.clientX, e.clientY)) add(i);
    else { setReturning(i); onSound?.('snap'); }
  };

  return (
    <div className={`hands hs-evidence${seal ? ' is-sealed' : ''}${reduced ? ' is-reduced' : ''}`}>
      <div className="hs-ev-stage">
        <ul className="hs-ev-items" aria-label="Evidence to collect. Tap an item or drag it into the bag.">
          {items.map((it, i) => {
            const done = inBag.includes(i);
            const d = drag?.i === i ? drag : null;
            return (
              <li key={it}>
                <button type="button" className={`hs-ev-tag${done ? ' is-in' : ''}${d?.moved ? ' is-dragging' : ''}${returning === i ? ' is-returning' : ''}`}
                  disabled={done || !!seal}
                  style={d ? { transform: `translate(${d.x}px, ${d.y}px) rotate(${Math.max(-8, Math.min(8, d.x * 0.03))}deg)` } : undefined}
                  onPointerDown={down(i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                  onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } add(i); }}
                  aria-label={done ? `${it}, logged and in the bag` : `Put ${it} in the bag`}>
                  <span className="hs-ev-name">{it}</span>
                  {done && <span className="hs-ev-act" aria-hidden>In the bag</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div ref={bag} className={`hs-bag${over ? ' is-over' : ''}`} aria-label={`Evidence bag, ${inBag.length} of ${items.length} in${seal ? ', sealed' : ''}`} role="img">
          <div className="hs-bag-seal"><span className="hs-bag-zip" /></div>
          <div className="hs-bag-body">
            {entries.length === 0 && <span className="hs-bag-empty" aria-hidden>Tap or drag in</span>}
            <div className="hs-bag-pile">
              {entries.map((e, k) => (
                <span key={e.name} className="hs-bag-slip" style={{ ['--k' as string]: k, ['--r' as string]: `${(k % 2 ? 1 : -1) * (2 + k * 1.5)}deg` }}>
                  {e.name}{k === entries.length - 1 && <i className="hs-bag-mini">logged</i>}
                </span>
              ))}
            </div>
            {seal && <span className="hs-bag-stamp">Sealed</span>}
          </div>
        </div>
      </div>
      <p className="hs-line" aria-live="polite">{line}</p>
      {seal
        ? <BagLabel items={items} entries={entries} collector={collector} caseId={caseId} seal={seal} />
        : (
          <div className="hs-seal-row">
            <button ref={sealBtn} type="button" className="hs-seal-btn" disabled={!full} onClick={doSeal}>Seal the bag</button>
          </div>
        )}
    </div>
  );
}
