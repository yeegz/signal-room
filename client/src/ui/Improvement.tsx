// "Are you getting better?" One strip on every results screen: which try this is, the change
// since the last try, the best so far, and a small chart of every try. Plain words, no jargon.
import './improvement.css';
import { useState } from 'react';
import { recordAttempt, type Attempt } from '../lib/attempts';

export interface ImprovementProps {
  lesson: number;
  /** Stable id of this run. */
  runId: string;
  overall: number;
  /** Part scores, in display order: label → 0..100. */
  parts: Array<[string, number]>;
}

const signed = (n: number) => (n > 0 ? `up ${n}` : n < 0 ? `down ${-n}` : 'same as');

/** Record this run once (same run id = same try) when the results first show, and return the lesson's history.
 *  Later re-scores (what-if) don't add a try. With no lesson (the free sandbox) nothing is recorded. */
export function useAttempts(lesson: number | undefined, runId: string, overall: number, parts: Array<[string, number]>): Attempt[] {
  const [history] = useState<Attempt[]>(() => (lesson === undefined ? [] : recordAttempt(lesson, { id: runId, overall, parts: Object.fromEntries(parts) })));
  return history;
}

/** "Try N · best B" for a history and run. */
export function tryOf(history: Attempt[], runId: string) {
  const idx = Math.max(0, history.findIndex((a) => a.id === runId));
  return { n: idx + 1, best: history.length ? Math.max(...history.map((a) => a.overall)) : undefined, prev: idx > 0 ? history[idx - 1] : undefined };
}

export function Improvement({ lesson, runId, overall, parts, history: given }: ImprovementProps & { history?: Attempt[] }) {
  const recorded = useAttempts(given ? undefined : lesson, runId, overall, parts);
  const history = given ?? recorded;
  const idx = Math.max(0, history.findIndex((a) => a.id === runId));
  const mine = history[idx] ?? { overall, parts: Object.fromEntries(parts) };
  const prev = idx > 0 ? history[idx - 1] : undefined;
  const best = Math.max(...history.map((a) => a.overall));
  const isBest = mine.overall >= best && history.length > 1;
  const d = prev ? mine.overall - prev.overall : 0;

  const headline = !prev
    ? 'First try. Play it again to see whether your score improves.'
    : d > 0 ? `Better than last time: ${signed(d)} points.`
    : d < 0 ? `Lower than last time: ${signed(d)} points. Check what changed below.`
    : 'Same score as last time.';

  const shown = history.slice(-8);
  const w = 160, h = 40;
  const x = (i: number) => (shown.length === 1 ? w / 2 : 6 + (i * (w - 12)) / (shown.length - 1));
  const y = (s: number) => h - 5 - (s / 100) * (h - 10);
  const path = shown.map((a, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(a.overall).toFixed(1)}`).join(' ');

  return (
    <section className={`imp ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`} aria-label="Your progress on this lesson">
      <div className="imp-main">
        <span className="imp-try">Try {idx + 1}</span>
        <p className="imp-head"><b>{headline}</b></p>
        <p className="imp-sub">
          This try <b>{mine.overall}</b> points
          {prev && <> · last try {prev.overall}</>}
          {history.length > 1 && <> · best {best}{isBest ? ' (this one)' : ''}</>}
        </p>
        {prev && (
          <ul className="imp-parts">
            {parts.map(([label, s]) => {
              const p = prev.parts[label];
              const dd = p === undefined ? 0 : s - p;
              return (
                <li key={label} className={dd > 0 ? 'up' : dd < 0 ? 'down' : ''}>
                  <span>{label}</span>
                  <b>{p === undefined || dd === 0 ? 'no change' : dd > 0 ? `+${dd}` : `${dd}`}</b>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {shown.length > 1 && (
        <svg className="imp-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Scores on your last ${shown.length} tries: ${shown.map((a) => a.overall).join(', ')}`}>
          <line x1="0" x2={w} y1={y(65)} y2={y(65)} className="imp-goal" />
          <path d={path} pathLength={1} className="imp-line" />
          {shown.map((a, i) => <circle key={a.id} cx={x(i)} cy={y(a.overall)} r={i === shown.length - 1 ? 3.6 : 2.4} className={i === shown.length - 1 ? 'now' : ''} />)}
        </svg>
      )}
    </section>
  );
}
