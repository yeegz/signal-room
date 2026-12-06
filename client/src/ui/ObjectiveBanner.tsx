// "Step done → here's what's next", centred and brief. Shown when the guided step changes,
// held back while a panel is open so the player sees it when they look up. Settles and leaves.
import './objective-banner.css';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { seatOf } from '../world/interactables';
import { freeObjective } from './guideText';
import { Rich } from './common';
import { sfx } from '../audio';
import { storyOf, uncoveredLine } from './story';
import { learned } from './learned';

type Banner = { key: number; done: string; next: string; task: string; n?: number; total?: number };

export function ObjectiveBanner() {
  const v = useGame((s) => s.view)!;
  const panel = useGame((s) => s.panel);
  const walk = useGame((s) => s.walk);
  const seat = seatOf(v);
  const step = v.tutorial.active ? v.tutorial.current : undefined;
  const cur = step ? { title: step.title, task: step.task } : freeObjective(v, seat);
  const last = useRef<{ stage: string; title: string } | undefined>(undefined);
  const [queued, setQueued] = useState<Banner>();
  const [shown, setShown] = useState<Banner>();

  useEffect(() => {
    if (walk || v.stage === 'debrief') { last.current = undefined; return; }
    const prev = last.current;
    last.current = { stage: v.stage, title: cur.title };
    if (!prev || prev.stage !== v.stage || prev.title === cur.title) return;
    setQueued({ key: Date.now(), done: prev.title, next: cur.title, task: cur.task, n: step ? v.tutorial.step + 1 : undefined, total: step ? v.tutorial.total : undefined });
  }, [cur.title, v.stage, walk]); // eslint-disable-line react-hooks/exhaustive-deps

  // Show only once the view is clear of panels.
  useEffect(() => {
    if (!queued || panel) return;
    setShown(queued); setQueued(undefined);
    sfx('confirm', { volume: 0.45 });
  }, [queued, panel]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(undefined), 3400);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown || panel) return null;
  return (
    <div className="objban" key={shown.key} role="status" aria-live="polite" onClick={() => setShown(undefined)}>
      <div className="objban-done"><i className="objban-tick" aria-hidden />{shown.done}<span>done</span></div>
      <div className="objban-next">
        <span className="objban-lbl">Next{shown.n && shown.total ? ` · step ${shown.n} of ${shown.total}` : ''}</span>
        <h2>{shown.next}</h2>
        <p><Rich text={shown.task} /></p>
      </div>
    </div>
  );
}

/** When a part of "How it happened" becomes known, say so in one plain note. */
export function UncoveredNotes() {
  const v = useGame((s) => s.view)!;
  const seen = useRef<Map<string, string> | undefined>(undefined);
  const states = v.chain.map((c) => `${c.id}:${c.state}`).join('|');
  useEffect(() => {
    const steps = storyOf(v);
    if (!seen.current || v.stage === 'stage1') { seen.current = new Map(steps.map((s) => [s.id, s.state])); return; }
    for (const s of steps) {
      const before = seen.current.get(s.id);
      if (s.state !== 'unknown' && before !== s.state) learned(uncoveredLine(s).replace(/^\*\*Uncovered:\*\* /, ''), `Uncovered: ${s.title.toLowerCase()}`);
      seen.current.set(s.id, s.state);
    }
  }, [states, v.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
