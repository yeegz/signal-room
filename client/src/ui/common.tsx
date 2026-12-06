import { currentObjective, PHASES } from './guideText';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SourceId, ViewEvidence } from '@shared/types';
import { fmt } from '@shared/time';
import { useGame } from '../store';
import { seatOf } from '../world/interactables';
import { sfx } from '../audio';

/** Highlights what matters in guidance text. `**words**` become a highlight; asset tags, ports and the
 *  lookalike domain are set as data so the eye finds them. Plain strings in, inline nodes out. */
const KEY_RE = /\*\*(.+?)\*\*|\b(UA-\d{4}|FLOOR-3|merbau-payrol1\.example|P\d\b)/g;
export function Rich({ text }: { text: ReactNode }) {
  if (typeof text !== 'string') return <>{text}</>;
  const out: ReactNode[] = [];
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  KEY_RE.lastIndex = 0;
  while ((m = KEY_RE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <mark key={k++} className="key">{m[1]}</mark> : <code key={k++} className="key-id">{m[2]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
/** Guidance text without highlight marks, for aria labels and speech. */
export const plainText = (t: string) => t.replace(/\*\*/g, '');

export const useView = () => useGame((s) => s.view)!;
export const useSeat = () => seatOf(useGame((s) => s.view)!);
export const dispatch = (...a: Parameters<ReturnType<typeof useGame.getState>['dispatch']>) => useGame.getState().dispatch(...a);

/** A popup. `paper` gives the warm coach-card shell (one header, close as an icon, no guide band). */
const SHEETS: symbol[] = [];
export function Sheet({ title, sub, onClose, children, size, right, paper }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; size?: 'narrow' | 'wide'; right?: ReactNode; paper?: boolean }) {
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // only the sheet on top closes on Escape (the journal can sit over another pop-up)
    const me = Symbol('sheet'); SHEETS.push(me);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && (useGame.getState().journalOpen ? !!boxRef.current?.querySelector('.jr') : SHEETS[SHEETS.length - 1] === me)) { e.preventDefault(); e.stopPropagation(); closeRef.current(); } };
    window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('keydown', k, true); SHEETS.splice(SHEETS.indexOf(me), 1); };
  }, []);
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={boxRef} className={`sheet ${size ?? ''}${paper ? ' paper' : ''}`} role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
        {!paper && <SheetGuide />}
        <div className="sheet-head">
          <div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div>
          <div className="row">{right}{paper
            ? <button className="pp-x" onClick={onClose} aria-label="Close (Esc)" title="Close (Esc)"><svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg></button>
            : <button className="btn small ghost" onClick={onClose}>Close <kbd>Esc</kbd></button>}</div>
        </div>
        {children}
      </div>
    </div>
  );
}

/** One record: raw lines in mono, then what it does and does not establish, in plain words. */
export function EvidenceCard({ ev, compact }: { ev: ViewEvidence; compact?: boolean }) {
  const v = useView();
  const pinned = v.pins.some((p) => p.evidenceId === ev.id);
  const [open, setOpen] = useState(!compact);
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h4>{ev.title}</h4>
          <div className="muted small">Read at {fmt(ev.at, false)} · {sourceName(ev.source)}</div>
        </div>
        <div className="row">
          {compact && <button className="btn small ghost" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</button>}
          {v.tutorial.steps === 'hands' ? (pinned ? <span className="pp-filed" role="status"><svg viewBox="0 0 16 16" aria-hidden><path d="m3.4 8.4 3 3 6.2-6.6" /></svg>In the case file</span> : null) : pinned
            ? <span className="pp-filed" role="status"><svg viewBox="0 0 16 16" aria-hidden><path d="m3.4 8.4 3 3 6.2-6.6" /></svg>Added to the case file</span>
            : <button className="btn small" disabled={v.stage === 'debrief'} onClick={() => dispatch('PIN', ev.id)}>Add to case file</button>}
        </div>
      </div>
      {open && (
        <>
          <pre className="rec-raw">{ev.body.lines.join('\n')}</pre>
          {ev.body.plain && <p className="plain"><Rich text={ev.body.plain} /></p>}
          <div className="sr-open">
            <div className="est">
              <div className="y"><h5>What this tells you</h5><ul>{ev.body.establishes.map((x) => <li key={x}><Rich text={x} /></li>)}</ul></div>
              <div className="n"><h5>What it doesn't tell you</h5><ul>{ev.body.doesNotEstablish.map((x) => <li key={x}><Rich text={x} /></li>)}</ul></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function sourceName(s: SourceId): string {
  return ({
    'sec.queue': 'Security queue', 'sec.mail': 'Mail records', 'sec.identity': 'Sign-ins', 'sec.audit': 'Mailbox audit', 'sec.trace': 'Message trace',
    'sec.phone': 'Callback', 'subject.pc': 'Endpoint agent', 'subject.tag': 'Asset tag', 'subject.talk': 'Conversation', 'subject.sent': 'Sent folder',
    'self.memory': 'Your memory', 'daniel.pc': "Daniel's PC", 'daniel.talk': 'Conversation', 'spare.pc': 'Spare PC', 'closet.panel': 'Switch panel', 'wall.alerts': 'Operations display',
  } as Record<SourceId, string>)[s] ?? s;
}

export function EvidenceFrom({ sources, empty }: { sources: SourceId[]; empty?: ReactNode }) {
  const v = useView();
  const list = v.evidence.filter((e) => sources.includes(e.source));
  const pending = v.pending.filter((p) => sources.includes(p.source));
  return (
    <>
      {list.map((e) => <EvidenceCard key={e.id} ev={e} />)}
      {pending.map((p) => (
        <div key={p.id} className="card warncard tight">
          <b>{p.title}</b>
          <span className="small">Still being ingested by the log pipeline. Available from {fmt(p.availableAt)}. Come back then.</span>
        </div>
      ))}
      {!list.length && !pending.length && (empty ?? <p className="muted">Nothing here yet.</p>)}
    </>
  );
}

/** Press-and-hold button for consequential actions (isolation). */
export function HoldButton({ ms, onDone, children, className, disabled }: { ms: number; onDone: () => void; children: ReactNode; className?: string; disabled?: boolean }) {
  const [p, setP] = useState(0);
  const t = useRef<number | null>(null);
  const start = useRef(0);
  const stop = () => { if (t.current) cancelAnimationFrame(t.current); t.current = null; setP(0); };
  const loop = () => {
    const prog = (performance.now() - start.current) / ms;
    if (prog >= 1) { stop(); onDone(); return; }
    setP(prog);
    t.current = requestAnimationFrame(loop);
  };
  const begin = () => { if (disabled) return; start.current = performance.now(); sfx('tick', { volume: 0.25 }); t.current = requestAnimationFrame(loop); };
  return (
    <button
      className={`btn hold ${className ?? ''}`} disabled={disabled}
      onPointerDown={begin} onPointerUp={stop} onPointerLeave={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !t.current) { e.preventDefault(); begin(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(); }}
    >
      <div className="fill" style={{ transform: `scaleX(${p})` }} />
      <span>{children}</span>
    </button>
  );
}

export const closePanel = () => useGame.getState().closePanel();

/** A highlighted band at the top of every popup: what to do here, and which part of the job it is. */
function SheetGuide() {
  const v = useGame((s) => s.view);
  const walk = useGame((s) => s.walk);
  if (!v || v.stage === 'debrief') return null;
  if (walk) return <div className="sheet-guide"><span className="ph">Spot</span><span><b>Risk Walk.</b> Decide: is this a risk, or does it only look like one? Then choose the best first fix.</span></div>;
  const o = currentObjective(v);
  const ph = PHASES[Math.min(o.phase, 2)];
  return (
    <div className="sheet-guide">
      <span className="ph">{ph.name}</span>
      <span><b>{o.title}.</b> <Rich text={o.task} />{o.hint && <span className="h"> Hint: <Rich text={o.hint} /></span>}</span>
    </div>
  );
}

/** A stable shuffle: the same order for the same seed, so the right answer is not always first
 *  and the order does not jump between renders. */
export function mixed<T>(list: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    const j = Math.abs(h) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
