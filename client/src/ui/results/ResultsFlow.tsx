// Results, one idea per screen, one main button each:
// (1) the outcome: big points number, grade word, the parts as tiles
// (2) progress: better than last time? plus "your thinking" checks where a lesson has them
// (3) learn: what went well, one thing to do differently at work, the right answers to anything missed
// (4) what next: the hand-off buttons, with the full record folded away for anyone who wants it.
// Points are explained in one sentence. No leaderboards: you only compete with your own last try.
import '../../coach.css';
import '../../results.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Rich } from '../common';
import { tryOf, useAttempts } from '../Improvement';
import type { Attempt } from '../../lib/attempts';
import type { Decision } from './decisions';
import type { Ending } from './endings';
import { POINTS_RULE, pointsFor, toneOf, type PartIn } from './points';

export interface Fix { title: string; text: string }
export type Learned = Record<'Spot' | 'Understand' | 'Respond', Array<{ id: string; rule: string; firstTry: boolean }>>;
export interface Check { id: string; label: string; ok: boolean }

export interface ResultsFlowProps {
  /** Lesson number for score history. Leave out for the free sandbox (nothing is recorded). */
  lesson?: number;
  runId: string;
  kicker: string;
  /** What happened, in words. */
  outcome: string;
  outcomeSub?: string;
  parts: PartIn[];
  checks?: Check[];
  well: string[];
  change: string;
  fixes: Fix[];
  /** Final-screen buttons. */
  actions: ReactNode;
  /** Anything to show above the buttons on the final screen (e.g. the week-complete card). */
  finalExtra?: ReactNode;
  /** The full record, folded on the final screen. */
  record: ReactNode;
  /** Rules learned this run, by theme part, shown first on "What to learn". */
  learned?: Learned;
  /** An optional report screen, shown after "What to learn" and before "What next", as short pages. */
  report?: ReactNode[];
  /** How the story ended, from what you did (its own first screen). */
  ending?: Ending;
  /** Buttons under the ending (rewind, try again), shown when it didn't end well. */
  endingActions?: ReactNode;
  /** Every scored move (results/decisions.ts), shown as its own screen after the points. */
  decisions?: Decision[];
  /** Full-screen over the game (default) or inline inside a page. */
  inline?: boolean;
}

type Key = 'ending' | 'score' | 'moves' | 'progress' | 'learn' | 'report' | 'next';
const HINT: Record<Key, string> = { ending: '', score: 'Next: your points', moves: 'Next: every move you made', progress: 'Next: your progress', learn: 'Next: what to learn', report: 'Next: your incident report', next: 'Next: where to go from here' };

const reducedMotion = () =>
  typeof document !== 'undefined' && (document.documentElement.classList.contains('reduced') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Counts up to the number once, on entrance, then settles. Straight to the number with reduced motion. */
function useCountUp(target: number, ms = 900) {
  const [n, setN] = useState(() => (reducedMotion() ? target : 0));
  const done = useRef(false);
  useEffect(() => {
    if (done.current || reducedMotion()) { setN(target); return; }
    done.current = true;
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

const Chevron = () => <svg viewBox="0 0 16 16" aria-hidden><path d="M10 3 5 8l5 5" /></svg>;

export function ResultsFlow(p: ResultsFlowProps) {
  const pts = pointsFor(p.parts);
  const history = useAttempts(p.lesson, p.runId, pts.total, pts.parts.map((x) => [x.label, x.score]));
  const tr = tryOf(history, p.runId);
  // Screens, each split into short pages where needed: one idea per page.
  const learnedCount = p.learned ? p.learned.Spot.length + p.learned.Understand.length + p.learned.Respond.length : 0;
  const learnPages = learnedCount ? 2 : 1;
  const mains: Array<[Key, number]> = [...(p.ending ? [['ending', 1] as [Key, number]] : []), ['score', 1], ...(p.decisions?.length ? [['moves', 1] as [Key, number]] : []), ['progress', 1], ['learn', learnPages], ...(p.report?.length ? [['report', p.report.length] as [Key, number]] : []), ['next', 1]];
  const entries = mains.flatMap(([key, n], mi) => Array.from({ length: n }, (_, page) => ({ key, page, pages: n, mi })));
  const [step, setStep] = useState(0);
  const last = entries.length - 1;
  const cur = entries[step];
  const k = cur.key;
  const nextEntry = entries[step + 1];
  const samePage = nextEntry && nextEntry.key === k;
  const btn = useRef<HTMLButtonElement>(null);
  const shown = useCountUp(pts.total);

  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || step >= last) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('button, a, summary, input, select, textarea')) return;
      e.preventDefault(); setStep((s) => Math.min(last, s + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, last]);

  const right = p.checks?.filter((c) => c.ok).length ?? 0;

  const card = (
    <article className="coachcard rs-card" aria-label="Your results">
      <header className="rs-top">
        <button className="coach-x" style={{ visibility: step ? 'visible' : 'hidden' }} onClick={() => setStep((s) => Math.max(0, s - 1))} aria-label="Back"><Chevron /></button>
        <div className="coach-bar" aria-hidden>{mains.map((_, i) => <i key={i} className={i <= cur.mi ? 'done' : ''} />)}</div>
        <span className="coach-step">{cur.mi + 1} of {mains.length}</span>
      </header>

      <div className="coach-stage rs-stage" key={step}>
        {k === 'ending' && p.ending && (
          <div className={`rs-ending ${p.ending.tone}`}>
            <p className="coach-tag">{p.kicker}</p>
            <span className="rs-ending-k">{p.ending.tone === 'good' ? 'How it ended' : 'How it ended, because of what you did'}</span>
            <h2 className="rs-ending-t">{p.ending.title}</h2>
            <p className="rs-ending-scene"><Rich text={p.ending.scene} /></p>
            {p.ending.choices.length > 0 && (
              <section className="rs-choices" aria-label="Your choices and what they caused">
                <h3>Your choices, and what they caused</h3>
                <ol>{p.ending.choices.map((c, i) => (
                  <li key={c.did} className={c.ok ? 'ok' : 'no'} style={{ ['--i' as string]: i }}>
                    <span className="rs-choice-mark" aria-label={c.ok ? 'Good call' : 'Cost you'}>{c.ok
                      ? <svg viewBox="0 0 16 16"><path d="m3.4 8.4 3 3 6.2-6.6" /></svg>
                      : <svg viewBox="0 0 16 16"><path d="M8 4v5M8 12h.01" /></svg>}</span>
                    <span className="rs-choice-t"><b>{c.did}</b><span>{c.led}</span></span>
                    <em>{c.lesson}</em>
                  </li>
                ))}</ol>
              </section>
            )}
            {p.outcomeSub && <p className="rs-ending-truth">{p.outcomeSub}</p>}
            {p.ending.tone !== 'good' && p.endingActions && <div className="rs-ending-acts"><p>Want a different ending? Go back and choose again.</p><div>{p.endingActions}</div></div>}
          </div>
        )}

        {k === 'score' && (
          <>
            {!p.ending && <p className="coach-tag">{p.kicker}</p>}
            {!p.ending && <h2 className="rs-outcome">{p.outcome}</h2>}
            {!p.ending && p.outcomeSub && <p className="coach-note rs-centre">{p.outcomeSub}</p>}
            {p.ending && <p className="coach-tag">Your points</p>}
            <div className={`rs-score ${toneOf(pts.grade)}`}>
              <span className="rs-num" aria-label={`${pts.total} points out of 100`}>{shown}</span>
              <span className="rs-num-label">points out of 100</span>
              <span className="rs-grade">{pts.grade}</span>
              {history.length > 0 && <span className="rs-try">Try {tr.n}{tr.best !== undefined && history.length > 1 ? ` · best ${tr.best}` : ''}</span>}
            </div>
            <ul className={`rs-tiles n${pts.parts.length}`}>
              {pts.parts.map((x, i) => (
                <li key={x.label} className={toneOf(x.score >= 85 ? 'Strong' : x.score >= 65 ? 'Sound' : x.score >= 40 ? 'Partial' : 'Needs work')} style={{ ['--i' as string]: i, ['--v' as string]: x.max ? x.earned / x.max : 0 }}>
                  {x.theme && <span className="rs-tile-theme">{x.theme}</span>}
                  <span className="rs-tile-name" title={x.plain}>{x.label}</span>
                  <span className="rs-tile-pts"><b>{x.earned}</b> of {x.max}</span>
                  <span className="rs-tile-bar" aria-hidden><i /></span>
                  <span className="rs-tile-why">{x.why}</span>
                </li>
              ))}
            </ul>
            <p className="rs-rule">{POINTS_RULE}</p>
          </>
        )}

        {k === 'moves' && p.decisions && <Moves list={p.decisions} />}

        {k === 'progress' && (
          <>
            <p className="coach-tag">Your progress</p>
            <h2 className="coach-q">{!tr.prev ? 'Your starting point.' : pts.total > tr.prev.overall ? 'Better than last time.' : pts.total < tr.prev.overall ? 'A little lower than last time.' : 'The same as last time.'}</h2>
            {history.length > 0
              ? <Progress history={history} runId={p.runId} total={pts.total} parts={pts.parts.map((x) => [x.label, x.score] as const)} />
              : <p className="coach-note">Sandbox runs are not saved. Run a lesson from the program to track your progress.</p>}
            {p.checks && p.checks.length > 0 && (
              <section className="rs-checks" aria-label="Your thinking">
                <h3>Your thinking: {right} of {p.checks.length} checks right first time</h3>
                <ul>
                  {p.checks.map((c, i) => (
                    <li key={c.id} className={c.ok ? 'ok' : 'no'} style={{ ['--i' as string]: i }}>
                      <span>{c.label}</span><b>{c.ok ? 'Right' : 'Not quite'}</b>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {k === 'learn' && p.learned && learnPages === 2 && cur.page === 0 && (
          <>
            <p className="coach-tag">What to learn</p>
            {(
              <section className="rs-learned" aria-label="What you learned today">
                <h2 className="coach-q">What you learned today</h2>
                <div className="rs-learned-groups">
                  {(['Spot', 'Understand', 'Respond'] as const).filter((sk) => p.learned![sk].length).map((sk, gi) => (
                    <div key={sk} className="rs-learned-group" style={{ ['--i' as string]: gi }}>
                      <h3>{sk}</h3>
                      {p.learned![sk].length ? (
                        <ul>{p.learned![sk].slice(0, 3).map((r) => (
                          <li key={r.id} className={r.firstTry ? 'first' : 'retry'}>
                            {r.firstTry && <svg className="rs-tick" viewBox="0 0 16 16" aria-label="Right first time"><path d="m3.4 8.4 3 3 6.2-6.6" /></svg>}
                            <span><Rich text={r.rule} />{!r.firstTry && <em className="rs-retry">Took a second try</em>}</span>
                          </li>
                        ))}</ul>
                      ) : <p className="rs-none">Not reached this run</p>}
                      {p.learned![sk].length > 3 && (
                        <details className="rs-fold"><summary>{p.learned![sk].length - 3} more</summary>
                          <ul>{p.learned![sk].slice(3).map((r) => <li key={r.id} className={r.firstTry ? 'first' : 'retry'}>{r.firstTry && <svg className="rs-tick" viewBox="0 0 16 16" aria-label="Right first time"><path d="m3.4 8.4 3 3 6.2-6.6" /></svg>}<span><Rich text={r.rule} />{!r.firstTry && <em className="rs-retry">Took a second try</em>}</span></li>)}</ul>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {k === 'learn' && cur.page === learnPages - 1 && (
          <>
            <p className="coach-tag">What to learn</p>
            <section className="rs-change">
              <h3>One thing to do differently at work</h3>
              <p><Rich text={p.change} /></p>
            </section>
            {p.well.length > 0 && (
              <section className="rs-well">
                <h3>What you got right</h3>
                <ul>{p.well.slice(0, 3).map((x) => <li key={x}><Rich text={x} /></li>)}</ul>
              </section>
            )}
            {p.fixes.length > 0 && (
              <section className="rs-fixes">
                <h3>The right answers to what you missed</h3>
                <ul>{p.fixes.slice(0, 3).map((f, i) => <li key={i}><b>{f.title}</b><span><Rich text={f.text} /></span></li>)}</ul>
                {p.fixes.length > 3 && (
                  <details className="rs-fold"><summary>{p.fixes.length - 3} more</summary>
                    <ul>{p.fixes.slice(3).map((f, i) => <li key={i}><b>{f.title}</b><span><Rich text={f.text} /></span></li>)}</ul>
                  </details>
                )}
              </section>
            )}
          </>
        )}

        {k === 'report' && p.report && (
          <>
            <p className="coach-tag">Your incident report<span className="rs-page"> · page {cur.page + 1} of {cur.pages}</span></p>
            {p.report[cur.page]}
          </>
        )}

        {k === 'next' && (
          <>
            <p className="coach-tag">What next</p>
            <h2 className="coach-q">{pts.total} points{history.length ? `, try ${tr.n}` : ''}. {pts.grade === 'Strong' ? 'Ready for the next lesson.' : 'Go on, or try again to beat it.'}</h2>
            {p.finalExtra}
            <div className="rs-actions">{p.actions}</div>
            <details className="rs-record">
              <summary>See full record</summary>
              <div className="rs-record-body">{p.record}</div>
            </details>
          </>
        )}
      </div>

      {step < last && (
        <footer className="coach-foot rs-foot">
          <p className="coach-hint">{samePage ? `Page ${nextEntry.page + 1} of ${nextEntry.pages} next` : HINT[nextEntry.key]}</p>
          <button ref={btn} className="coach-btn" onClick={() => setStep((s) => Math.min(last, s + 1))}>{samePage ? 'Next' : 'Continue'}<kbd>Enter</kbd></button>
        </footer>
      )}
    </article>
  );

  return <div className={p.inline ? 'rs-inline' : 'rs-screen'}>{card}</div>;
}

/** Progress at a glance: last try, this try, best; every try on a chart; what moved, part by part. */
function Progress({ history, runId, total, parts }: { history: Attempt[]; runId: string; total: number; parts: ReadonlyArray<readonly [string, number]> }) {
  const idx = Math.max(0, history.findIndex((a) => a.id === runId));
  const prev = idx > 0 ? history[idx - 1] : undefined;
  const best = Math.max(...history.map((a) => a.overall));
  const shown = history.slice(Math.max(0, idx - 7), idx + 1);
  const W = 600, H = 150, pad = 26;
  const x = (i: number) => (shown.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (shown.length - 1));
  const y = (v: number) => H - 22 - (v / 100) * (H - 40);
  const path = shown.map((a, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(a.overall).toFixed(1)}`).join(' ');
  const first = history.length - shown.length;
  const d = prev ? total - prev.overall : 0;
  return (
    <div className="rs-prog">
      <div className="rs-prog-nums">
        {prev && <div><span>Last try</span><b>{prev.overall}</b></div>}
        <div className={`now ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}><span>This try</span><b>{total}</b>{prev && <em>{d > 0 ? `+${d}` : d < 0 ? `${d}` : 'same'}</em>}</div>
        <div><span>Best</span><b>{best}</b></div>
      </div>
      {shown.length > 1 && (
        <svg className="rs-prog-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your scores, try by try: ${shown.map((a) => a.overall).join(', ')}`}>
          <line x1={pad} x2={W - pad} y1={y(65)} y2={y(65)} className="goal" />
          <text x={W - pad} y={y(65) - 6} textAnchor="end" className="goal-t">65 = sound</text>
          <path d={path} pathLength={1} className="line" />
          {shown.map((a, i) => (
            <g key={a.id}>
              <circle cx={x(i)} cy={y(a.overall)} r={i === shown.length - 1 ? 6 : 4} className={i === shown.length - 1 ? 'now' : ''} />
              <text x={x(i)} y={H - 4} textAnchor="middle" className="try-t">{first + i + 1}</text>
              {i === shown.length - 1 && <text x={x(i)} y={y(a.overall) - 12} textAnchor="middle" className="val-t">{a.overall}</text>}
            </g>
          ))}
        </svg>
      )}
      {prev && (
        <ul className="rs-prog-parts">
          {parts.map(([label, now]) => {
            const before = prev.parts[label];
            const dd = before === undefined ? 0 : Math.round(now - before);
            return <li key={label} className={dd > 0 ? 'up' : dd < 0 ? 'down' : ''}><span>{label}</span><b>{dd > 0 ? `Better, +${dd}%` : dd < 0 ? `Lower, ${dd}%` : 'No change'}</b></li>;
          })}
        </ul>
      )}
    </div>
  );
}

/** Every move, scored: the good ones, then the costly ones with what to do instead. */
function Moves({ list }: { list: Decision[] }) {
  const good = list.filter((d) => d.pts > 0);
  const bad = list.filter((d) => d.pts < 0);
  const missed = list.filter((d) => d.pts === 0);
  const net = list.reduce((t, d) => t + d.pts, 0);
  return (
    <div className="rs-moves">
      <p className="coach-tag">Every move you made</p>
      <h2 className="coach-q">{bad.length === 0 && missed.length === 0 ? 'No costly moves. Nothing missed.' : bad.length === 0 ? `${good.length} good moves, ${missed.length} missed.` : `${good.length} good ${good.length === 1 ? 'move' : 'moves'}, ${bad.length} that cost you.`}</h2>
      <div className="rs-moves-cols">
        {bad.length > 0 && (
          <section aria-label="Moves that cost you">
            <h3>What cost you, and what to do instead</h3>
            <ol>{bad.map((d, i) => (
              <li key={d.key + d.label} className="no" style={{ ['--i' as string]: i }}>
                <b className="rs-mv-pts">−{Math.abs(d.pts)}</b>
                <span><b>{d.label}</b>{d.better && <em>{d.better}</em>}</span>
              </li>
            ))}</ol>
          </section>
        )}
        {missed.length > 0 && (
          <section aria-label="What you missed">
            <h3>What you missed</h3>
            <ol>{missed.map((d, i) => (
              <li key={d.key} className="no" style={{ ['--i' as string]: i + bad.length }}>
                <b className="rs-mv-pts">0</b>
                <span><b>{d.label}</b>{d.better && <em>{d.better}</em>}</span>
              </li>
            ))}</ol>
          </section>
        )}
        <section aria-label="Good moves">
          <h3>Good moves</h3>
          {good.length ? <ol>{good.map((d, i) => (
            <li key={d.key + d.label} className="ok" style={{ ['--i' as string]: i + bad.length }}>
              <b className="rs-mv-pts">+{d.pts}</b><span><b>{d.label}</b></span>
            </li>
          ))}</ol> : <p className="coach-note">None scored yet. Checking, reporting and saving evidence all earn points.</p>}
        </section>
      </div>
      <p className="rs-rule">Moves add up to <b>{net >= 0 ? '+' : '−'}{Math.abs(net)}</b> in play. The score out of 100 is worked out separately, from the case itself.</p>
    </div>
  );
}
