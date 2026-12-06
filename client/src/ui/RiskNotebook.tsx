// Risk Walk detective notebook: examine a detail, log it in plain words, get scored with reasons,
// and leave with a risk register you could hand to IT on Monday.
import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_LABEL, HOTSPOT_BY_ID, OWNER_LABEL, REGISTER_COLUMNS, RISK_WALK_INTRO, hotspotsFor, registerToCsv, scoreRiskWalk,
  type HotspotId, type NotebookEntry, type Owner, type RiskCategory, type Severity, type Verdict,
} from '@shared/scenario/riskWalk';
import { useGame } from '../store';
import { Rich, Sheet, closePanel } from './common';
import '../coach.css';
import '../panels.css';
import '../paper-screens.css';
import { speak } from '../narration';
import { sfx } from '../audio';
import { markLesson } from '../lib/progress';
import { NextLessonButton, BackToProgram } from './NextUp';

const SEVERITIES: Severity[] = ['low', 'medium', 'high'];
const OWNERS: Owner[] = ['me', 'manager', 'it', 'facilities'];

function Choice<T extends string>({ value, options, label, onPick }: { value?: T; options: Array<[T, string]>; label: string; onPick: (v: T) => void }) {
  return (
    <div className="col" style={{ gap: 6 }}>
      <b className="small">{label}</b>
      <div className="choices" role="radiogroup" aria-label={label}>
        {options.map(([v, t]) => (
          <button key={v} role="radio" aria-checked={value === v} className={`choice ${value === v ? 'on' : ''}`} onClick={() => onPick(v)}>{t}</button>
        ))}
      </div>
    </div>
  );
}

/** Stable shuffle so the right fix is not always first. */
function order<T>(arr: T[], seed: string): T[] {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr.map((x, i) => ({ x, k: Math.sin(h + i * 7.3) })).sort((a, b) => a.k - b.k).map((y) => y.x);
}

export function RiskNotebookPanel() {
  const arg = useGame((s) => s.panelArg);
  if (!arg || arg === 'notebook') return <NotebookList />;
  return <Examine id={arg as HotspotId} />;
}

type ExStep = 'verdict' | 'category' | 'severity' | 'fix' | 'owner';

/** One detail, one question at a time: risk or fine, what kind, how serious, the best first fix, who acts.
 *  Writing it down shows right or not straight away, with the reason. */
function Examine({ id }: { id: HotspotId }) {
  const h = HOTSPOT_BY_ID[id];
  const st = useGame.getState();
  const prev = useGame((s) => s.notebook.find((e) => e.hotspotId === id));
  const difficulty = useGame((s) => s.difficulty);
  const walk = useGame((s) => s.walk);
  const [e, setE] = useState<NotebookEntry>(prev ?? { hotspotId: id, verdict: undefined as unknown as Verdict });
  const [stepName, setStep] = useState<ExStep>('verdict');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof scoreRiskWalk>['marks'][number]>();
  const fixes = useMemo(() => order([...h.fixes], id), [h, id]);
  const hint = difficulty <= 3 ? hotspotsFor(difficulty).find((x) => x.id === id)?.hint : undefined;
  const steps: ExStep[] = e.verdict === 'fine' ? ['verdict'] : ['verdict', 'category', 'severity', 'fix', 'owner'];
  const ix = steps.indexOf(stepName);
  const ready = e.verdict === 'fine' || (e.verdict === 'risk' && e.category && e.severity && e.fixId);
  const last = ix === steps.length - 1;

  const pick = (patch: Partial<NotebookEntry>, auto = true) => {
    const next = { ...e, ...patch };
    setE(next); setShowHint(false);
    const order2: ExStep[] = next.verdict === 'fine' ? ['verdict'] : ['verdict', 'category', 'severity', 'fix', 'owner'];
    const i = order2.indexOf(stepName);
    if (auto && i < order2.length - 1) setTimeout(() => setStep(order2[i + 1]), 220);
  };
  const save = () => {
    st.logNote(e); sfx('badge-accept');
    const m = scoreRiskWalk([e], [id], difficulty).marks.find((x) => x.hotspotId === id);
    setResult(m);
    if (m?.outcome === 'found') speak('n.riskwalk.found', { interrupt: true });
    else if (m?.outcome === 'false-alarm') speak('n.riskwalk.decoy', { interrupt: true });
  };
  const good = result && (result.outcome === 'found' || result.outcome === 'cleared') && (!result.isRisk || result.fixCorrect !== false);

  const q: Record<ExStep, { q: string; opts: Array<[string, string]>; val?: string; set: (v: string) => void }> = {
    verdict: { q: 'Is this **a real risk**, or does it only look like one?', opts: [['risk', 'This is a risk'], ['fine', 'This looks fine']], val: e.verdict, set: (v) => pick({ verdict: v as Verdict }) },
    category: { q: '**What kind** of risk is it?', opts: (Object.keys(CATEGORY_LABEL) as RiskCategory[]).map((c) => [c, CATEGORY_LABEL[c]]), val: e.category, set: (v) => pick({ category: v as RiskCategory }) },
    severity: { q: '**How serious** is it?', opts: SEVERITIES.map((sv) => [sv, sv === 'low' ? 'Low: an annoyance' : sv === 'medium' ? 'Medium: could cause real harm' : 'High: could cause harm today']), val: e.severity, set: (v) => pick({ severity: v as Severity }) },
    fix: { q: 'What is the **best first fix**?', opts: fixes.map((f) => [f.id, f.text]), val: e.fixId, set: (v) => pick({ fixId: v }) },
    owner: { q: '**Who should act** on it? (optional)', opts: OWNERS.map((o) => [o, OWNER_LABEL[o]]), val: e.owner, set: (v) => pick({ owner: v as Owner }, false) },
  };
  const cur = q[stepName];
  // Keys: 1-9 pick, Enter moves on.
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (result) { if (ev.code === 'Enter') { ev.preventDefault(); closePanel(); } return; }
      if (/^Digit[1-9]$/.test(ev.code)) { const n = Number(ev.code.slice(5)) - 1; const o = cur.opts[n]; if (o) { ev.preventDefault(); ev.stopPropagation(); cur.set(o[0]); } }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
  useEffect(() => {
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); closePanel(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);

  return (
    <div className="scrim coach-scrim" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) closePanel(); }}>
      <section className="coachcard" role="dialog" aria-label={h.title}>
        <header className="coach-top">
          <button className="coach-x" onClick={closePanel} aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg></button>
          <div className="coach-bar" aria-hidden>{steps.map((sx, i) => <i key={sx} className={result || i < ix ? 'done' : i === ix ? 'now' : ''} />)}</div>
          <span className="coach-step">{walk ? 'Risk Walk' : 'Noticed'}</span>
          <span />
        </header>
        <div className="coach-stage" key={result ? 'result' : stepName}>
          <p className="coach-tag">{h.where}</p>
          {stepName === 'verdict' || result ? (
            <figure className="slip">
              <figcaption className="slip-head"><b>{h.title}</b><span>{walk ? RISK_WALK_INTRO.time : ''}</span></figcaption>
              {h.look.map((l) => <p key={l} className="slip-plain" style={{ marginTop: 4 }}>{l}</p>)}
            </figure>
          ) : <p className="coach-note"><b>{h.title}</b></p>}
          {result ? (
            <>
              <h2 className="coach-q">{result.isRisk ? 'This is a real risk.' : 'This one only looks like a risk.'}</h2>
              <ul className="coach-tally" aria-label="Your answers">
                {([
                  ['Risk or fine', result.verdictCorrect],
                  ...(result.isRisk && result.verdict === 'risk' ? [
                    ['What kind', result.categoryCorrect],
                    ['How serious', result.severityMark === 'exact' ? true : result.severityMark === 'close' ? 'close' : false],
                    ['Best first fix', result.fixCorrect],
                    ...(result.ownerCorrect !== undefined ? [['Who acts', result.ownerCorrect]] : []),
                  ] : []),
                ] as Array<[string, boolean | 'close' | undefined]>).map(([k, ok]) => (
                  <li key={k} className={ok === true ? 'ok' : ok === 'close' ? 'close' : 'no'}><span>{k}</span><b>{ok === true ? 'Right' : ok === 'close' ? 'Close' : 'Not quite'}</b></li>
                ))}
              </ul>
              <p className="coach-note">{result.explanation}</p>
              {result.isRisk && <p className="coach-note"><Rich text={`**Best first fix:** ${result.correctFix}`} /></p>}
            </>
          ) : (
            <>
              <h2 className="coach-q"><Rich text={cur.q} /></h2>
              <div className={`coach-choices ${cur.opts.length > 4 && stepName !== 'fix' ? 'many' : ''}`} role="radiogroup">
                {cur.opts.map(([v, t], i) => (
                  <button key={v} role="radio" aria-checked={cur.val === v} className={`coach-choice ${cur.val === v ? 'picked' : ''}`} style={{ ['--i' as string]: i }} onClick={() => cur.set(v)}>
                    <kbd>{i + 1}</kbd><span>{t}</span>
                  </button>
                ))}
              </div>
              {showHint && hint && <p className="coach-note"><Rich text={`**Hint:** ${hint}`} /></p>}
            </>
          )}
        </div>
        <footer className={`coach-foot ${result ? (good ? 'right' : 'wrong') : ''}`}>
          {result ? (
            <>
              <div className="coach-verdict" role="status">
                <span className="coach-mark" aria-hidden>{good ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : <svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" /></svg>}</span>
                <div><h3>{good ? 'Right' : 'Not quite'}</h3><p>{result.feedback}</p></div>
              </div>
              <button className="coach-btn" autoFocus onClick={closePanel}>Continue</button>
            </>
          ) : (
            <>
              <div className="row" style={{ gap: 8 }}>
                {ix > 0 && <button className="coach-full" onClick={() => setStep(steps[ix - 1])}>Back</button>}
                {hint && !showHint && stepName === 'verdict' && <button className="coach-full" onClick={() => setShowHint(true)}>Need a hint?</button>}
                {!hint || showHint || stepName !== 'verdict' ? <span className="coach-hint">{ix + 1} of {steps.length}</span> : null}
              </div>
              {last || (stepName === 'verdict' && e.verdict === 'fine')
                ? <button className="coach-btn" disabled={!ready} onClick={save}>{prev ? 'Update notebook' : 'Write it down'}</button>
                : <button className="coach-btn" disabled={!cur.val} onClick={() => setStep(steps[ix + 1])}>Next</button>}
            </>
          )}
        </footer>
      </section>
    </div>
  );
}

function NotebookList() {
  const notebook = useGame((s) => s.notebook);
  const examined = useGame((s) => s.examined);
  const walk = useGame((s) => s.walk);
  const difficulty = useGame((s) => s.difficulty);
  const total = walk ? hotspotsFor(difficulty).length : undefined;
  return (
    <Sheet paper size="narrow" title="Notebook" sub={walk ? `${notebook.length} written up · ${examined.length}${total ? ` of ${total}` : ''} details examined` : 'Things you noticed in the office'} onClose={closePanel}>
      <div className="sheet-body ps-nb">
        {notebook.length === 0 && <p className="ps-empty">Nothing written yet. Click anything that catches your eye to examine it. Stuck? Press <kbd>H</kbd> and the next thing glows.</p>}
        {notebook.length > 0 && (
          <div className="ps-rows">
            {notebook.map((e) => {
              const h = HOTSPOT_BY_ID[e.hotspotId as HotspotId];
              return (
                <button key={e.hotspotId} className="ps-row" onClick={() => useGame.getState().openPanel(`hs:${e.hotspotId}`, 'binder', e.hotspotId)}>
                  <b>{h.title}</b>
                  <span>{e.verdict === 'fine' ? 'Looks fine' : `Risk · ${e.category ? CATEGORY_LABEL[e.category] : '?'} · ${e.severity ?? '?'}`}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {walk && (
        <footer className="ps-foot">
          <p>{total && examined.length < total ? 'You can finish any time. Anything you did not examine counts as missed, so it shows up in the review.' : 'Every detail examined.'}</p>
          <button className="btn primary" onClick={() => { closePanel(); useGame.getState().set({ walkDone: true }); }}>Finish the walk</button>
        </footer>
      )}
    </Sheet>
  );
}

function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const OUTCOME: Record<string, [string, string]> = {
  found: ['Found', 'good'], cleared: ['Rightly cleared', 'good'], 'false-alarm': ['False alarm', 'amber'],
  'missed-marked-fine': ['Missed: marked fine', 'red'], 'missed-not-examined': ['Not examined', 'red'], 'decoy-skipped': ['Not examined (fine)', 'muted'],
};

/** Full results screen at the end of the walk. */
import { ResultsFlow } from './results/ResultsFlow';
import { hashOf } from '../lib/attempts';

const firstSentence = (t: string) => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t);

export function WalkResults() {
  const notebook = useGame((s) => s.notebook);
  const examined = useGame((s) => s.examined);
  const difficulty = useGame((s) => s.difficulty);
  const r = useMemo(() => scoreRiskWalk(notebook, examined, difficulty), [notebook, examined, difficulty]);
  useMemo(() => markLesson(3), []);
  const st = useGame.getState();
  const c = r.counts;
  const foundMarks = r.marks.filter((m) => m.outcome === 'found');
  const judged = foundMarks.filter((m) => m.categoryCorrect && m.severityMark === 'exact').length;
  const fixed = foundMarks.filter((m) => m.fixCorrect).length;
  const wrong = r.marks.filter((m) => m.outcome === 'false-alarm' || m.outcome.startsWith('missed') || (m.outcome === 'found' && !m.fixCorrect));
  const fixes = wrong.map((m) => ({
    title: `${m.title}: ${(OUTCOME[m.outcome] ?? [m.outcome])[0].toLowerCase()}`,
    text: m.isRisk ? `${firstSentence(m.explanation)} Best first fix: **${firstSentence(m.correctFix)}**` : `**This one was fine.** ${firstSentence(m.explanation)}`,
  }));
  return (
    <ResultsFlow
      lesson={3} runId={`walk-${hashOf([difficulty, notebook])}`} kicker="Lesson 3 · Risk Walk · Finance, Level 3"
      outcome={`You found ${c.found} of ${c.risks} risks around the office.`}
      outcomeSub={`You cleared ${c.decoysCleared} of ${c.decoys} details that only looked wrong${c.falseAlarms ? `, with ${c.falseAlarms} false alarm${c.falseAlarms === 1 ? '' : 's'}` : ''}.`}
      parts={[
        { label: 'Spot', plain: 'Risk or fine?', score: r.totals.spotAccuracy, share: 40, why: `${c.found} of ${c.risks} risks found${c.missed ? `, ${c.missed} missed` : ''}${c.falseAlarms ? `, ${c.falseAlarms} false alarm${c.falseAlarms === 1 ? '' : 's'}` : ''}.` },
        { label: 'Understand', plain: 'What kind, how serious', score: r.totals.judgement, share: 30, why: `${judged} of ${c.risks} risks named and rated exactly right.` },
        { label: 'Respond', plain: 'The best first fix', score: r.totals.response, share: 30, why: `${fixed} of ${c.risks} risks given the best first fix.` },
      ]}
      well={r.didWell} change={r.improvement} fixes={fixes}
      actions={<>
        <NextLessonButton after={3} />
        <button className="btn" onClick={() => st.startRiskWalk(difficulty)}>Try again<span className="sub">Walk the floor again</span></button>
        <BackToProgram />
      </>}
      record={<>
        <h3 style={{ margin: 0 }}>Every detail, explained</h3>
        <div className="col">
          {r.marks.map((m) => {
            const [label, cls] = OUTCOME[m.outcome] ?? [m.outcome, ''];
            const h = HOTSPOT_BY_ID[m.hotspotId];
            return (
              <div className="card" key={m.hotspotId}>
                <div className="row" style={{ justifyContent: 'space-between' }}><b>{m.title}</b><span className={`small ${cls}`} style={{ fontWeight: 700 }}>{label}</span></div>
                <p className="small" style={{ margin: '4px 0' }}>{m.feedback}</p>
                <p className="small muted" style={{ margin: '4px 0' }}>{m.explanation}</p>
                {m.isRisk && <p className="small" style={{ margin: '4px 0' }}><b>Best first fix:</b> {m.correctFix}{m.chosenFixWhy && !m.fixCorrect ? <span className="muted"> · Your choice: {m.chosenFixWhy}</span> : null}</p>}
                {h.realWorld && <p className="small muted" style={{ margin: 0 }}>Source: <a className="link" href={h.realWorld.url} target="_blank" rel="noreferrer">{h.realWorld.publisher}, {h.realWorld.title}</a> ({h.realWorld.date})</p>}
              </div>
            );
          })}
        </div>
        <Register rows={r.register} />
      </>}
    />
  );
}

function Register({ rows }: { rows: ReturnType<typeof scoreRiskWalk>['register'] }) {
  if (!rows.length) return null;
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h4 style={{ margin: 0 }}>Risk register for Monday</h4>
        <button className="btn small" onClick={() => download('signal-room-risk-register.csv', registerToCsv(rows), 'text/csv')}>Download CSV</button>
      </div>
      <p className="small muted">Rating is likelihood × impact (1–5 each). "Found in review" rows are ones you missed; they still belong on the list.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="register">
          <thead><tr>{['ID', 'Finding', 'Rating', 'Owner', 'Action', 'Due', 'Source'].map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.id}</td><td>{r.finding}<div className="small muted">{r.location}</div></td>
                <td><b className={r.ratingLabel === 'High' ? 'red' : r.ratingLabel === 'Medium' ? 'amber' : ''}>{r.ratingLabel}</b> <span className="small muted">{r.likelihood}×{r.impact}</span></td>
                <td>{r.owner}</td><td>{r.action}</td><td>{r.due}</td><td className="small">{r.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span hidden>{REGISTER_COLUMNS.join(',')}</span>
    </div>
  );
}

/** In the shift debrief: anything the player noticed and logged along the way. */
export function RiskRegisterSection() {
  const notebook = useGame((s) => s.notebook);
  const examined = useGame((s) => s.examined);
  const rows = useMemo(() => {
    if (!notebook.length) return [];
    const r = scoreRiskWalk(notebook, examined, 3);
    const logged = new Set(notebook.map((n) => n.hotspotId));
    return r.register.filter((x) => logged.has(x.hotspotId));
  }, [notebook, examined]);
  if (!notebook.length) return <div className="card"><h4>Around the office</h4><p className="small muted">The office had other risks lying around (a password on a sticky note, payslips on the printer, a USB stick by the door). Next time, press <kbd>E</kbd> on anything odd and write it in the notebook <kbd>N</kbd>.</p></div>;
  return (
    <div className="col">
      <p className="small muted">You also logged {notebook.length} detail{notebook.length === 1 ? '' : 's'} in your notebook. Risks among them became register rows; fine ones were left off.</p>
      <Register rows={rows} />
    </div>
  );
}
