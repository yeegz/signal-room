// Risk Lab: compose a scenario (threat, people, defences), run it, read the console as an analyst,
// name where it started, choose a response, then see the real chain and what each defence changed.
import '../coach.css';
import '../lab-coach.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  LAB_CONTROLS, LAB_PRESETS, LAB_RESPONSES, LAB_THREATS, RESPONSE_ORDER, defaultConfig, getLabThreat, normaliseControls, runLab, scoreResponse,
  type LabConfig, type LabControlId, type LabEvent, type LabResponse, type LabResponseId, type LabRun, type LabStage, type LabThreatId, type LiveEventId, type PeopleFactors, type StageResult,
} from '@shared/sim/riskLab';
import { Rich } from './common';
import { learned, LearnedFx } from './learned';
import { labLearned, ruleFor, type LabRule } from './labRules';
import { useGame } from '../store';
import { sfx } from '../audio';
import { markLesson } from '../lib/progress';
import { DAYS, kicker, lessonByN, toProgram, weekState, type Lesson } from '../lessons';
import { BackToProgram, NextLessonButton, WeekComplete } from './NextUp';
import { MarcusCard } from './MarcusGuide';

type Phase = 'brief' | 'compose' | 'spot' | 'understand' | 'respond' | 'results';
const PHASES: Array<[Phase, string]> = [['compose', 'Build'], ['spot', 'Spot'], ['understand', 'Understand'], ['respond', 'Respond'], ['results', 'Results']];

const ROLE_LABEL: Record<PeopleFactors['role'], string> = { 'new-starter': 'New starter', 'payroll-lead': 'Payroll lead', developer: 'Developer', helpdesk: 'Helpdesk agent', 'exec-assistant': 'Executive assistant' };
const AWARE_LABEL: Record<PeopleFactors['awareness'], string> = { new: 'No training yet', trained: 'Had the annual training', champion: 'Security champion' };
const WORK_LABEL: Record<PeopleFactors['workload'], string> = { normal: 'Normal day', deadline: 'On a deadline' };
const CULT_LABEL: Record<PeopleFactors['culture'], string> = { blame: 'People get blamed for clicking', neutral: 'Neutral', just: 'Reporting is thanked, never blamed' };
const LIVE_LABEL: Record<'auto' | 'none' | LiveEventId, string> = { auto: 'Surprise me (difficulty 4+)', none: 'None', 'attacker-pivot': 'Attacker pivots mid-way', 'second-wave': 'A second wave', 'vip-pressure': 'A director applies pressure', 'legit-lookalike': 'Something legitimate looks alarming' };
const OUTCOME_LABEL = { succeeded: 'Succeeded', prevented: 'Prevented', detected: 'Detected', 'not-reached': 'Not reached' } as const;
const rm = (n: number) => `RM ${n.toLocaleString('en-MY')}`;

function Sel<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <label className="col" style={{ gap: 4 }}>
      <span className="small muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}
      </select>
    </label>
  );
}

/** The lab either runs a lesson from the training week (opens on its preset) or the free sandbox. */
export function RiskLab() {
  const ll = useGame((s) => s.labLesson);
  const lesson = ll ? lessonByN(ll.n) : undefined;
  return <Lab key={ll ? `lesson-${ll.n}` : 'sandbox'} lesson={lesson} presetId={ll?.preset} />;
}

function Lab({ lesson, presetId }: { lesson?: Lesson; presetId?: string }) {
  const presetCfg = presetId ? LAB_PRESETS.find((p) => p.id === presetId)?.config : undefined;
  const [cfg, setCfg] = useState<LabConfig>(() => presetCfg ? { ...presetCfg } : ({ ...defaultConfig(), difficulty: (Number(localStorage.getItem('signal-room:diff')) || 2) as LabConfig['difficulty'] }));
  const [phase, setPhase] = useState<Phase>(lesson && presetCfg ? 'brief' : 'compose');
  const [run, setRun] = useState<LabRun>();
  const [marked, setMarked] = useState<string[]>([]);
  const [entry, setEntry] = useState('');
  const [resp, setResp] = useState<LabResponseId[]>([]);
  // What the learner said about each line they judged (true = "part of the attack"), and whether
  // they got a "did this step happen?" check right. Only feeds "What you learned"; scoring is unchanged.
  const [said, setSaid] = useState<Record<string, boolean>>({});
  // "Did this step happen?" answers: right or not, and whether the step really happened.
  const [checks, setChecks] = useState<Record<string, { ok: boolean; did: boolean }>>({});
  const [preset, setPreset] = useState<string | undefined>(presetId);
  const steps: Array<[Phase, string]> = lesson ? [['brief', 'Brief'], ...PHASES.slice(1)] : PHASES;
  const stepAt = (p: Phase) => steps.findIndex((x) => x[0] === (p === 'compose' && lesson ? 'brief' : p));

  const go = (c: LabConfig = cfg) => {
    const r = runLab({ ...c, controls: normaliseControls(c.controls) });
    setRun(r); setMarked([]); setEntry(''); setResp([]); setSaid({}); setChecks({}); setPhase('spot'); sfx('confirm');
  };
  const score = useMemo(() => (run && phase === 'results' ? scoreResponse(run, marked, entry, resp) : undefined), [run, phase, marked, entry, resp]);
  const learnedNow = useMemo(() => {
    if (!run || phase !== 'results') return undefined;
    const t = getLabThreat(run.threat.id);
    const byId = new Map(run.timeline.map((e) => [e.id, e]));
    const answered = Object.keys(said).map((id) => byId.get(id)).filter((e): e is LabEvent => !!e);
    return labLearned(run.threat.id, {
      spotStages: answered.filter((e) => e.isSignal && said[e.id] && e.stageId).map((e) => e.stageId!),
      decoyRight: answered.some((e) => e.decoy && !said[e.id]),
      entryRight: entry === run.truth.entryStageId,
      checkRight: Object.values(checks).some((c) => c.ok && !c.did),
      goodMoves: resp.filter((id) => run.neededResponses.includes(id) || t.helpful.includes(id)),
      inScope: !resp.some((id) => moveKind(run, id) === 'extra' && respOf(id).disruption > 0),
    });
  }, [run, phase, said, entry, checks, resp]);
  // Answer points, as on the Lesson 2 card: 10 for each right answer (every question here is answered
  // once). Worked out from the answers, so it survives re-renders and an undone move takes its points back.
  const points = useMemo(() => {
    if (!run) return 0;
    const byId = new Map(run.timeline.map((e) => [e.id, e]));
    const spot = Object.entries(said).filter(([id, attack]) => { const e = byId.get(id); return e && e.isSignal === attack; }).length;
    const moves = resp.filter((id) => moveKind(run, id) !== 'extra').length;
    return 10 * (spot + (entry === run.truth.entryStageId ? 1 : 0) + Object.values(checks).filter((c) => c.ok).length + moves);
  }, [run, said, entry, checks, resp]);

  // Spot, Understand and Respond: one paper card, one thing at a time (the Lesson 2 coach card).
  if (run && (phase === 'spot' || phase === 'understand' || phase === 'respond')) {
    const kick = lesson ? `Lesson ${lesson.n}` : 'Risk Lab';
    return (
      <>
        {phase === 'spot' && (
          <LabSpot run={run} kick={kick} points={points} onAnswer={(e, attack) => {
            setSaid((m) => ({ ...m, [e.id]: attack }));
            setMarked((m) => (attack ? [...m.filter((x) => x !== e.id), e.id] : m.filter((x) => x !== e.id)));
          }} onDone={() => { setPhase('understand'); sfx('confirm'); }} />
        )}
        {phase === 'understand' && (
          <LabUnderstand run={run} kick={kick} points={points} setEntry={setEntry} onCheck={(id, ok, did) => setChecks((m) => ({ ...m, [id]: { ok, did } }))} onDone={() => { setPhase('respond'); sfx('confirm'); }} />
        )}
        {phase === 'respond' && (
          <LabRespond run={run} kick={kick} points={points} resp={resp} setResp={setResp} onDone={() => { setPhase('results'); if (lesson) markLesson(lesson.n); sfx('confirm-2'); }} />
        )}
        <LearnedFx />
        {lesson && <LabMarcus phase={phase} threatId={run.threat.id} run={run} dock="gutter" />}
      </>
    );
  }

  // A lab lesson opens on one sheet of paper: the situation, the steps ahead and one Start button.
  if (phase === 'brief' && lesson) {
    return (
      <div className="title lab lab-brief-screen">
        <div className="title-inner lb-wrap">
          <LabMarcus phase="brief" threatId={cfg.threatId} dock="bar" />
          <LessonBrief lesson={lesson} watchFor={LAB_PRESETS.find((p) => p.id === presetId)?.watchFor} steps={steps.map((x) => x[1])} onStart={() => go()} onChange={() => setPhase('compose')} />
          <p className="small muted lb-note">All people, hosts and domains are fictional. Probabilities, delays and RM figures are illustrative, chosen to show cause and effect, not to forecast a real incident. Sources for every control are in the field guide and docs/research/risk-lab-research.md.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="title lab">
      <div className="title-inner" style={{ maxWidth: 1180, gap: 20 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {lesson ? (
            <div>
              <span className="teal" style={{ fontWeight: 700 }}>{kicker(lesson)} · {DAYS.find((d) => d.n === lesson.day)?.theme}</span>
              <h1 style={{ fontSize: '2.2em' }}>{lesson.title}</h1>
            </div>
          ) : (
            <div>
              <span className="teal" style={{ fontWeight: 700 }}>Risk Lab sandbox</span>
              <h1 style={{ fontSize: '2.2em' }}>Build a scenario. Then work it like an analyst.</h1>
            </div>
          )}
          <button className="btn ghost" onClick={toProgram}>Back to the program</button>
        </div>
        {lesson && <LabMarcus phase={phase} threatId={phase === 'results' && run ? run.threat.id : cfg.threatId} run={run} dock="bar" />}
        <ol className="labsteps">
          {steps.map(([p, t], i) => <li key={p} className={i === stepAt(phase) ? 'on' : stepAt(phase) > i ? 'done' : ''}>{i + 1}. {t}</li>)}
        </ol>

        {phase === 'compose' && (
          <Compose cfg={cfg} setCfg={(c) => { setCfg(c); setPreset(undefined); }} preset={preset}
            pickPreset={(id) => { const p = LAB_PRESETS.find((x) => x.id === id)!; setCfg(p.config); setPreset(id); }} onRun={() => go()}
            onBack={lesson && presetCfg ? () => { setCfg({ ...presetCfg }); setPreset(presetId); setPhase('brief'); } : undefined} />
        )}

        {run && score && phase === 'results' && (
          <Results lessonN={lesson?.n} run={run} score={score} learned={learnedNow} onWhatIf={(id, change) => {
            const next = { ...run.config, controls: change === 'add' ? normaliseControls([...run.config.controls, id]) : run.config.controls.filter((c) => c !== id) };
            setCfg(next); go(next);
          }} footer={lesson ? (
            <>
              {lesson.n === 7 && <WeekComplete compact />}
              <div className="row">
                <NextLessonButton after={lesson.n} />
                <button className="btn" onClick={() => go()}>Run this lesson again<span className="sub">Same scenario, a fresh look</span></button>
                <button className="btn" onClick={() => setPhase('compose')}>Change the scenario</button>
                <BackToProgram primary={lesson.n === 7 && weekState().complete} />
              </div>
            </>
          ) : (
            <div className="row"><button className="btn primary" onClick={() => setPhase('compose')}>Change the scenario</button><BackToProgram /></div>
          )} />
        )}
        <p className="small muted">Everyone here is fictional, and the figures are illustrative.</p>
      </div>
    </div>
  );
}

function Compose({ cfg, setCfg, preset, pickPreset, onRun, onBack }: { cfg: LabConfig; setCfg: (c: LabConfig) => void; preset?: string; pickPreset: (id: string) => void; onRun: () => void; onBack?: () => void }) {
  const t = getLabThreat(cfg.threatId);
  const toggle = (id: LabControlId) => setCfg({ ...cfg, controls: cfg.controls.includes(id) ? cfg.controls.filter((c) => c !== id) : normaliseControls([...cfg.controls, id]) });
  const ppl = (p: Partial<PeopleFactors>) => setCfg({ ...cfg, people: { ...cfg.people, ...p } });
  return (
    <section className="col" style={{ gap: 18 }}>
      {onBack && <div className="row"><button className="btn ghost" onClick={onBack}>Back to the lesson brief</button><span className="small muted">Changes here still count as this lesson.</span></div>}
      <div className="col" style={{ gap: 8 }}>
        <b>Start from a ready scenario</b>
        <div className="presets">
          {LAB_PRESETS.map((p) => (
            <button key={p.id} className={`card tight respbtn ${preset === p.id ? 'on' : ''}`} onClick={() => pickPreset(p.id)}>
              <b>{p.name}</b><span className="small muted">{p.watchFor}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid2">
        <div className="card">
          <b>1. The threat</b>
          <select value={cfg.threatId} onChange={(e) => setCfg({ ...cfg, threatId: e.target.value as LabConfig['threatId'], people: { ...cfg.people, role: getLabThreat(e.target.value as LabConfig['threatId']).defaultRole } })}>
            {LAB_THREATS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <p className="small" style={{ margin: 0 }}>{t.plain}</p>
          <p className="small muted" style={{ margin: 0 }}>{t.stages.length} steps: {t.stages.map((s) => s.label).join(' → ')}</p>
        </div>
        <div className="card">
          <b>2. The person it targets</b>
          <div className="grid2">
            <Sel label="Role" value={cfg.people.role} options={ROLE_LABEL} onChange={(v) => ppl({ role: v })} />
            <Sel label="Awareness" value={cfg.people.awareness} options={AWARE_LABEL} onChange={(v) => ppl({ awareness: v })} />
            <Sel label="Workload" value={cfg.people.workload} options={WORK_LABEL} onChange={(v) => ppl({ workload: v })} />
            <Sel label="Reporting culture" value={cfg.people.culture} options={CULT_LABEL} onChange={(v) => ppl({ culture: v })} />
          </div>
          <label className="check"><input type="checkbox" checked={!!cfg.afterHours} onChange={(e) => setCfg({ ...cfg, afterHours: e.target.checked })} /><span>After hours (tired people, slower on-call)</span></label>
        </div>
      </div>
      <div className="card">
        <b>3. The defences in place</b>
        <p className="small muted" style={{ margin: 0 }}>Pick only one MFA type and one EDR mode; picking another replaces it.</p>
        <div className="controlsgrid">
          {LAB_CONTROLS.map((c) => {
            const on = cfg.controls.includes(c.id);
            return (
              <label key={c.id} className={`ctl ${on ? 'on' : ''}`} title={c.limits}>
                <input type="checkbox" checked={on} onChange={() => toggle(c.id)} />
                <span><b>{c.name}</b><span className="small muted">{c.plain}</span></span>
              </label>
            );
          })}
        </div>
      </div>
      <div className="grid2">
        <div className="card">
          <b>4. How hard</b>
          <Sel label="Difficulty" value={String(cfg.difficulty) as '1'} options={{ 1: '1 · Guided: alerts say ALERT', 2: '2 · Standard', 3: '3 · Busy: alarming-looking noise', 4: '4 · Under pressure: late logs, a live event', 5: '5 · Unguided' } as Record<'1', string>} onChange={(v) => setCfg({ ...cfg, difficulty: Number(v) as LabConfig['difficulty'] })} />
          <Sel label="Live event" value={(cfg.liveEvent ?? 'auto') as 'auto'} options={LIVE_LABEL as Record<'auto', string>} onChange={(v) => setCfg({ ...cfg, liveEvent: v })} />
        </div>
        <div className="card">
          <b>5. Run it</b>
          <p className="small muted" style={{ margin: 0 }}>The same seed always plays out the same way, so changing one defence shows exactly what that defence did.</p>
          <div className="row">
            <label className="col" style={{ gap: 4 }}><span className="small muted">Seed</span><input type="number" value={cfg.seed} onChange={(e) => setCfg({ ...cfg, seed: Number(e.target.value) || 1 })} style={{ width: 120 }} /></label>
            <button className="btn small" onClick={() => setCfg({ ...cfg, seed: Math.floor(Math.random() * 9000) + 1000 })}>New seed</button>
          </div>
          <button className="btn primary" onClick={onRun}>Run the scenario<span className="sub">You get the console, not the answer</span></button>
        </div>
      </div>
    </section>
  );
}

/** What each step of a lab lesson asks of you, in the order the tabs run. */
const STEP_LINE: Record<string, string> = {
  Brief: 'Read the situation',
  Spot: 'Judge the console, one line at a time',
  Understand: 'Name where it started',
  Respond: 'Build your plan, one move at a time',
  Results: 'See what really happened',
};

/** A lab lesson opens here: the situation, your role, what you practise, the steps ahead and one Start button. */
function LessonBrief({ lesson, watchFor, steps, onStart, onChange }: { lesson: Lesson; watchFor?: string; steps: string[]; onStart: () => void; onChange: () => void }) {
  const day = DAYS.find((d) => d.n === lesson.day);
  return (
    <article className="labbrief sr-paper" aria-labelledby="lb-title">
      <header className="lb-top">
        <button className="lb-back" onClick={toProgram}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Back to the program
        </button>
        <span className="lb-where">{kicker(lesson)}{day ? ` · ${day.theme}` : ''}</span>
      </header>

      <div className="lb-stage">
        <h1 id="lb-title" className="lb-title">{lesson.title}</h1>
        {lesson.scene && <p className="lb-scene">{lesson.scene}</p>}
        <p className="lb-slip">{lesson.threat}</p>
        <dl className="lb-facts">
          <div><dt>Your role</dt><dd>{lesson.role}: you work the alert console for Merbau University. About {lesson.min} minutes.</dd></div>
          <div><dt>You will practise</dt><dd>{lesson.practise.charAt(0).toUpperCase() + lesson.practise.slice(1)}</dd></div>
          <div><dt>What to look for</dt><dd>{watchFor ?? 'Lines that belong to the attack, among ordinary office noise.'}</dd></div>
        </dl>
        <ol className="lb-path" aria-label={`${steps.length} steps`}>
          {steps.map((t, i) => (
            <li key={t} className={i === 0 ? 'now' : ''} style={{ ['--i' as string]: i }} aria-current={i === 0 ? 'step' : undefined}>
              <span className="lb-key" aria-hidden><span>{i + 1}</span></span>
              <b>{t}</b>
              <span className="lb-step-line">{i === 0 ? 'You are here' : STEP_LINE[t] ?? ''}</span>
            </li>
          ))}
        </ol>
      </div>

      <footer className="lb-foot">
        <button className="lb-change" onClick={onChange}>Change the scenario</button>
        <button className="sr-press" onClick={onStart} autoFocus>
          Start
          <svg className="sr-arrow" viewBox="0 0 24 24" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </footer>
    </article>
  );
}

// ============================================================================ Spot · Understand · Respond
// One paper card, one thing at a time, like the Lesson 2 coach: a tag, one question, one record slip,
// chunky answers with number keys, Check, then a right / not-quite verdict with the reason and Continue.

const respOf = (id: LabResponseId) => LAB_RESPONSES.find((r) => r.id === id)!;
const DISRUPTION = ['No disruption', 'Small cost', 'Disruptive', 'Very disruptive'] as const;
/** Needed now, sensible here, or not called for by this run's evidence. */
function moveKind(run: LabRun, id: LabResponseId): 'needed' | 'helpful' | 'extra' {
  if (run.neededResponses.includes(id)) return 'needed';
  return getLabThreat(run.threat.id).helpful.includes(id) ? 'helpful' : 'extra';
}
/** The same shuffle for the same seed, so a re-run reads the same way. */
const seeded = <T,>(xs: T[], seed: number) => xs.map((x, i) => ({ x, k: Math.sin(seed * 1.7 + i * 3.1) })).sort((a, b) => a.k - b.k).map((o) => o.x);
/** "Pivot: fake invoice approval" reads as "Fake invoice approval". */
const stepName = (label: string) => { const t = label.replace(/^Pivot:\s*/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const happened = (c?: StageResult) => !!c && (c.outcome === 'succeeded' || c.outcome === 'detected');

// ============================================================================ Marcus in the lab
// One line from Marcus for each step of each lab lesson: what to do now, and why. The lines are
// keyed by the attack, and each one that names evidence or a move is only used when this run really
// has it (a "what if" re-run can stop the attack early); otherwise he gives the plain version.

type LabTip = { text: string; why?: string };
type LabTips = {
  brief: LabTip;
  /** `stage`: the step whose console line the tip points at. */
  spot: LabTip & { stage: string };
  understand: LabTip;
  /** `moves`: the moves the tip names. */
  respond: LabTip & { moves: LabResponseId[] };
  results: LabTip;
};

const LAB_TIPS: Partial<Record<LabThreatId, LabTips>> = {
  // Lesson 4
  'mfa-fatigue': {
    brief: { text: 'Read the situation, then **press Start**. Someone already has the assistant\'s password, so the prompt on her phone is the last lock.' },
    spot: { stage: 'mfa-approve', text: 'Look for **many denied prompts, then one approval**. That one tap is the break-in.', why: 'One denied prompt is a mis-tap. A long run of them is someone else knocking.' },
    understand: { text: 'The buzzing phone is a symptom. Ask **what the attacker already had before the first prompt**.', why: 'Fix the start and it can\'t happen again.' },
    respond: { moves: ['revoke-sessions', 'remove-mfa-method', 'reset-password'], text: '**Lock them out of the account**: end the sessions, remove the phone they added, reset the password.', why: 'It is one stolen account. Cutting off computers would only stop people working.' },
    results: { text: 'Go through your results one screen at a time. At the end, **See full record** shows what really happened.', why: 'The lasting fix: prompts that make you type a number, so a sleepy tap can\'t approve.' },
  },
  // Lesson 5
  'vishing-helpdesk': {
    brief: { text: 'Read the situation, then **press Start**. Nobody hacks anything here: the attacker just **phones the helpdesk**.' },
    spot: { stage: 'call', text: 'Look for **a caller whose number isn\'t in the staff directory**, then a sign-in reset a few minutes later.', why: 'Strong sign-in doesn\'t help if the helpdesk resets it for a stranger.' },
    understand: { text: 'Go back to **the first contact**: who did the attacker speak to, and what did they ask for?', why: 'The sign-in was fine. The reset process was the weak point.' },
    respond: { moves: ['callback-verify', 'remove-mfa-method', 'revoke-sessions', 'reset-password'], text: '**Call the real person back** on their directory number. Then undo the reset: remove the new sign-in method, end the sessions, reset the password.', why: 'Payroll data left, so the privacy (PDPA) assessment starts too.' },
    results: { text: 'Go through your results one screen at a time. At the end, **See full record** shows what really happened.', why: 'The lasting fix: no reset until you have called the person back on a number you already hold.' },
  },
  // Lesson 6
  'infostealer-download': {
    brief: { text: 'Read the situation, then **press Start**. The tool the developer installed **really works**, which is why nothing looked wrong.' },
    spot: { stage: 'run-installer', text: 'Look for **a program with no maker\'s signature starting from a user folder**. That is the hidden extra inside the installer.', why: 'Proper software is signed by its maker and comes from the Software Centre.' },
    understand: { text: 'Start where **the file first reached the PC**. Running it and copying passwords came after.', why: 'Then say which steps the log really shows. Not every step got through.' },
    respond: { moves: ['isolate-endpoint', 'preserve-evidence', 'revoke-sessions', 'reset-password'], text: '**Cut off that one PC** and keep it switched on for evidence. Then sign the developer out everywhere and reset their passwords.', why: 'Copied passwords and logins are worthless once they are changed.' },
    results: { text: 'Go through your results one screen at a time. At the end, **See full record** shows what really happened.', why: 'The lasting fix: install from the Software Centre, and set security software to block, not just watch.' },
  },
  // Lesson 7
  'exploited-service': {
    brief: { text: 'Read the situation, then **press Start**. **Nobody clicks anything** this time: the way in is the VPN, the staff\'s remote door, left without a fix.' },
    spot: { stage: 'exploit', text: 'Scans that the firewall blocks are routine. Look for **one huge login request that errored**, then a file that isn\'t part of the VPN\'s own software.', why: 'That oversized request is the break-in.' },
    understand: { text: 'Scanning comes first, but it only finds the door. The start is **the request that got in**.', why: 'A known flaw with a fix already out: that is what you patch.' },
    respond: { moves: ['isolate-endpoint', 'isolate-segment', 'preserve-evidence', 'reset-password', 'restore-backup', 'notify-pdpa'], text: 'This one spread, so bigger cuts are fair: **isolate the VPN box and the file server\'s part of the network**, save evidence, reset the VPN passwords.', why: 'Backups were wiped and data left, so restore from backup and start the privacy (PDPA) assessment.' },
    results: { text: 'Go through your results one screen at a time. At the end, **See full record** shows what really happened.', why: 'The lasting fix: patch anything that faces the internet within days, not weeks.' },
  },
};

const PLAIN_TIPS: Record<Phase, LabTip> = {
  brief: { text: 'Read the situation, then **press Start**. You will judge the log one line at a time.' },
  compose: { text: 'Change **one thing at a time**, then press **Run the scenario**.', why: 'One change shows exactly what that defence did.' },
  spot: { text: 'For each line, ask: **is this the attack, or normal office noise?** Read who, where and when.', why: 'Some lines only look alarming.' },
  understand: { text: 'Pick **the first step that let the attacker in**, then say which steps the log really shows.', why: 'Later steps are symptoms.' },
  respond: { text: 'Pick **only the moves this run\'s evidence supports**: the smallest cut that stops it.', why: 'Every extra move stops someone working.' },
  results: { text: 'Go through your results one screen at a time. At the end, **See full record** shows what really happened.' },
};

/** What Marcus says at this step. Keyed so the card opens again only when the advice changes. */
function labTip(phase: Phase, threatId: LabThreatId, run?: LabRun): LabTip & { key: string } {
  const t = LAB_TIPS[threatId];
  const plain = { ...PLAIN_TIPS[phase], key: `lab-${phase}` };
  if (!t || phase === 'compose') return plain;
  const own = (tip: LabTip) => ({ text: tip.text, why: tip.why, key: `lab-${threatId}-${phase}` });
  if (phase === 'brief' || phase === 'results') return own(t[phase]);
  if (!run || run.threat.id !== threatId) return plain;
  if (phase === 'spot') return run.timeline.some((e) => e.isSignal && e.stageId === t.spot.stage) ? own(t.spot) : plain;
  if (phase === 'understand') return happened(run.chain.find((c) => c.stageId === run.truth.entryStageId)) ? own(t.understand) : plain;
  return t.respond.moves.every((id) => moveKind(run, id) !== 'extra') ? own(t.respond) : plain;
}

/** `bar`: in the page, above the content (brief, build, results). `gutter`: beside the question card. */
function LabMarcus({ phase, threatId, run, dock }: { phase: Phase; threatId: LabThreatId; run?: LabRun; dock: 'bar' | 'gutter' }) {
  const tip = labTip(phase, threatId, run);
  return <MarcusCard tipKey={tip.key} text={tip.text} why={tip.why} className={`marcus-lab marcus-${dock}`} openMin={dock === 'gutter' ? 1240 : 641} />;
}

type Verdict = { ok: boolean; title: string; why: string; rule?: LabRule; note?: string; /** Points this answer added. */ plus?: number };
const PLUS = 10;

/** Keys for a card: digits pick, Enter moves on. Skips the small text buttons inside a slip. */
function useCardKeys(onDigit: ((n: number) => void) | undefined, onEnter: (() => void) | undefined) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('.slip-more, .lc-link, .coach-x')) return;
      if (onDigit && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); onDigit(Number(e.code.slice(5)) - 1); }
      else if (onEnter && e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); onEnter(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
}

function LabCard({ total, at, step, label, points, children, foot, tone = '' }: { total: number; at: number; step: string; label: string; points: number; children: ReactNode; foot: ReactNode; tone?: '' | 'right' | 'wrong' }) {
  // The points pill ticks once when points are added (re-keyed so the entrance plays again).
  const prev = useRef(points);
  const [bump, setBump] = useState(0);
  useEffect(() => { if (points > prev.current) setBump((b) => b + 1); prev.current = points; }, [points]);
  // The "learned" slip sits low over the card's footer here, not over the question.
  useEffect(() => { document.body.classList.add('lc-body'); return () => document.body.classList.remove('lc-body'); }, []);
  return (
    <div className="title lab lab-brief-screen lc-screen">
      <div className="lc-wrap">
        <section className="coachcard lc-card" aria-label={label}>
          <header className="coach-top">
            <button className="coach-x" onClick={toProgram} aria-label="Back to the program">
              <svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
            </button>
            <div className="coach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at} aria-label={step}>
              {Array.from({ length: total }, (_, i) => <i key={i} className={i < at ? 'done' : i === at ? 'now' : ''} />)}
            </div>
            <span className={`coach-pts${bump ? ' bump' : ''}`} key={`p${bump}`} title="Answer points: 10 for each right answer">
              <svg viewBox="0 0 20 20" aria-hidden><path d="M10 2.6l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 7.9l5-.7z" /></svg><b>{points}</b> points
            </span>
            <span className="coach-step">{step}</span>
          </header>
          {children}
          <footer className={`coach-foot ${tone}`}>{foot}</footer>
        </section>
        <p className="lc-note">Everyone here is fictional, and the figures are illustrative.</p>
      </div>
    </div>
  );
}

/** The one rule a right answer teaches, beside Continue. */
function RuleBox({ rule }: { rule: LabRule }) {
  return (
    <div className="lc-learn">
      <span className="lc-learn-k">{rule.skill} rule</span>
      <p><Rich text={rule.rule} /></p>
    </div>
  );
}

function VerdictView({ v, children }: { v: Verdict; children: ReactNode }) {
  return (
    <>
      <div className="coach-verdict" role="status">
        <span className="coach-mark" aria-hidden>
          {v.ok ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : <svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" /></svg>}
        </span>
        <div>
          <h3>{v.title}{v.plus ? <span className="coach-plus">+{v.plus} points</span> : null}</h3>
          {/* With a rule below, the reason stays plain so only the lesson is highlighted. */}
          <p><Rich text={v.rule ? v.why.replace(/\*\*/g, '') : v.why} /></p>
          {v.note && <p className="lc-cost">{v.note}</p>}
        </div>
      </div>
      {v.rule && <RuleBox rule={v.rule} />}
      <div className="lc-acts">{children}</div>
    </>
  );
}

function Choices({ items, pick, verdictFor, onPick, many }: { items: Array<{ key: string; label: ReactNode; sub?: ReactNode }>; pick?: number; verdictFor?: (i: number) => string; onPick: (i: number) => void; many?: boolean }) {
  return (
    <div className={`coach-choices${many ? ' many' : ''}`} role="radiogroup" aria-label="Your answer">
      {items.map((c, i) => (
        <button key={c.key} role="radio" aria-checked={pick === i} className={`coach-choice ${verdictFor ? verdictFor(i) : pick === i ? 'picked' : ''}`}
          disabled={!!verdictFor} onClick={() => onPick(i)} style={{ ['--i' as string]: i }}>
          <kbd>{i + 1}</kbd>
          <span className="lc-choice">{c.label}{c.sub && <small>{c.sub}</small>}</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------- Spot

type SpotStep = { kind: 'batch'; lines: LabEvent[] } | { kind: 'line'; e: LabEvent };

/** Every real signal and every alarming-looking decoy, plus a few ordinary lines to judge; the rest of the routine noise in one batch. */
function spotSteps(run: LabRun): { steps: SpotStep[]; lines: number } {
  const sorted = [...run.timeline].sort((a, b) => a.visibleAt - b.visibleAt);
  if (sorted.length <= 12) return { steps: sorted.map((e) => ({ kind: 'line', e })), lines: sorted.length };
  const key = sorted.filter((e) => e.isSignal || e.decoy);
  const plain = sorted.filter((e) => !e.isSignal && !e.decoy);
  const extra = Math.max(1, Math.min(3, 14 - key.length, plain.length));
  const ask = new Set([...key, ...Array.from({ length: extra }, (_, i) => plain[Math.floor(((i + 0.5) * plain.length) / extra)])]);
  const batch = plain.filter((e) => !ask.has(e));
  const lines = sorted.filter((e) => ask.has(e));
  return { steps: [...(batch.length ? [{ kind: 'batch' as const, lines: batch }] : []), ...lines.map((e) => ({ kind: 'line' as const, e }))], lines: lines.length };
}

function spotVerdict(run: LabRun, e: LabEvent, attack: boolean): Verdict {
  const t = run.threat.id;
  if (e.isSignal) return attack
    ? { ok: true, plus: PLUS, title: 'Right: part of the attack', why: e.why, rule: e.stageId ? ruleFor(t, { stage: e.stageId }) : undefined }
    : { ok: false, title: 'Missed: this was part of the attack', why: e.why };
  if (e.decoy) return attack
    ? { ok: false, title: 'Looks alarming, but it\'s fine', why: `**Not a risk.** ${e.why}` }
    : { ok: true, plus: PLUS, title: 'Right: not a risk', why: `It only looks alarming. ${e.why}`, rule: ruleFor(t, { when: 'decoy' }) };
  return attack
    ? { ok: false, title: 'Not quite: this one is ordinary', why: e.why }
    : { ok: true, plus: PLUS, title: 'Right: ordinary', why: e.why };
}

function LabSpot({ run, kick, points, onAnswer, onDone }: { run: LabRun; kick: string; points: number; onAnswer: (e: LabEvent, attack: boolean) => void; onDone: () => void }) {
  const { steps, lines } = useMemo(() => spotSteps(run), [run]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number>();
  const [verdict, setVerdict] = useState<Verdict>();
  const [all, setAll] = useState(false);
  const taught = useRef(new Set<string>());
  const btn = useRef<HTMLButtonElement>(null);
  const step = steps[i];
  const lineNo = steps.slice(0, i + 1).filter((s) => s.kind === 'line').length;
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, [verdict, i]);

  const check = () => {
    if (step.kind !== 'line' || pick === undefined || verdict) return;
    const attack = pick === 0;
    onAnswer(step.e, attack);
    const v = spotVerdict(run, step.e, attack);
    setVerdict(v);
    sfx(v.ok ? 'ui-select' : 'error-2', { volume: 0.4 });
  };
  const next = () => {
    // The first catch for each rule goes into the notes as the learner moves on, so it never covers the reason.
    if (step.kind === 'line' && verdict?.ok && step.e.isSignal && verdict.rule && !taught.current.has(verdict.rule.id)) {
      taught.current.add(verdict.rule.id); learned(verdict.rule.rule, 'Spot rule added to your notes');
    }
    if (i >= steps.length - 1) { onDone(); return; }
    setI(i + 1); setPick(undefined); setVerdict(undefined); setAll(false);
  };
  useCardKeys(step.kind === 'line' && !verdict ? (n) => { if (n < 2) setPick(n); } : undefined, step.kind === 'batch' || verdict ? next : check);

  const person = <><b>{run.person.name}</b> ({run.person.roleLabel}, {run.person.host})</>;
  let body: ReactNode, foot: ReactNode;
  if (step.kind === 'batch') {
    const shown = all ? step.lines : step.lines.slice(0, 4);
    body = (
      <div className="coach-stage" key="batch">
        <p className="coach-tag">{kick} · Spot</p>
        <h2 className="coach-q"><Rich text={`Most of a console is routine. **These ${step.lines.length} lines are ordinary office noise.**`} /></h2>
        <p className="coach-note">You are on call. {person} is the person most likely involved. Next, judge the other <b>{lines} lines</b> one at a time: some are the attack, some only look alarming.</p>
        <figure className="slip">
          <figcaption className="slip-head"><b>Routine lines</b><span>{step.lines[0].clock}–{step.lines[step.lines.length - 1].clock}</span></figcaption>
          <pre className="slip-raw lc-batch">{shown.map((e) => <span key={e.id}>{`${e.clock}  ${e.source}  ${e.line}`}</span>)}</pre>
          {step.lines.length > 4 && <button className="slip-more" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${step.lines.length}`}</button>}
        </figure>
      </div>
    );
    foot = <><p className="coach-hint">Updates, newsletters, printer tickets: nothing to decide.</p><button ref={btn} className="coach-btn" onClick={next}>Start judging<kbd>Enter</kbd></button></>;
  } else {
    const e = step.e;
    body = (
      <div className="coach-stage" key={e.id}>
        <p className="coach-tag">{kick} · Spot</p>
        <h2 className="coach-q">Part of this attack, or something you'd see on a normal day?</h2>
        {i === 0 && <p className="coach-note">You are on call. {person} is the person most likely involved.</p>}
        <figure className="slip">
          <figcaption className="slip-head"><b>{e.source}</b><span>{e.clock}</span></figcaption>
          <pre className="slip-raw">{e.line}</pre>
        </figure>
        <Choices items={[{ key: 'a', label: 'Part of this attack' }, { key: 'o', label: 'Normal day, not a risk' }]} pick={pick} onPick={setPick}
          verdictFor={verdict ? (n) => (n === pick ? (verdict.ok ? 'right' : 'wrong') : 'dim') : undefined} />
      </div>
    );
    foot = verdict
      ? <VerdictView v={verdict}><button ref={btn} className="coach-btn" onClick={next}>{i >= steps.length - 1 ? 'Next: how did they get in?' : 'Continue'}<kbd>Enter</kbd></button></VerdictView>
      : <><p className="coach-hint">Pick one (keys 1–2).</p><button className="coach-btn" disabled={pick === undefined} onClick={check}>Check<kbd>Enter</kbd></button></>;
  }
  return (
    <LabCard points={points} total={steps.length} at={i} label="Spot: judge the console" step={step.kind === 'batch' ? `${lines} lines to judge` : `Line ${lineNo} of ${lines}`} foot={foot} tone={verdict ? (verdict.ok ? 'right' : 'wrong') : ''}>
      {body}
    </LabCard>
  );
}

// ---------------------------------------------------------------------------- Understand

type UStep = { kind: 'entry' } | { kind: 'check'; s: LabStage; did: boolean } | { kind: 'story' };

function LabUnderstand({ run, kick, points, setEntry, onCheck, onDone }: { run: LabRun; kick: string; points: number; setEntry: (id: string) => void; onCheck: (stageId: string, ok: boolean, did: boolean) => void; onDone: () => void }) {
  const t = getLabThreat(run.threat.id);
  const all = useMemo(() => [...t.stages, t.pivot.stage], [t]);
  const options = useMemo(() => seeded(all, run.config.seed), [all, run.config.seed]);
  const resultOf = (id: string) => run.chain.find((c) => c.stageId === id);
  // Ask about one step that did not happen (stopped, never reached, or never tried) and one that did.
  const steps = useMemo<UStep[]>(() => {
    const rank = (s: LabStage) => { const c = resultOf(s.id); return !c ? 2 : c.outcome === 'prevented' ? 0 : c.outcome === 'not-reached' ? 1 : 9; };
    const absent = all.filter((s) => rank(s) < 9).sort((a, b) => rank(a) - rank(b))[0];
    const presentRes = [...run.chain].reverse().find((c) => happened(c) && c.stageId !== t.entryStageId && run.timeline.some((e) => e.stageId === c.stageId && e.isSignal));
    const present = presentRes && all.find((s) => s.id === presentRes.stageId);
    const checks: UStep[] = [...(absent ? [{ kind: 'check' as const, s: absent, did: false }] : []), ...(present ? [{ kind: 'check' as const, s: present, did: true }] : [])];
    return [{ kind: 'entry' }, ...(run.config.seed % 2 ? checks.reverse() : checks), { kind: 'story' }];
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number>();
  const [verdict, setVerdict] = useState<Verdict>();
  const [shown, setShown] = useState(1);
  const btn = useRef<HTMLButtonElement>(null);
  const newest = useRef<HTMLLIElement>(null);
  const step = steps[i];
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, [verdict, i, shown]);

  // "How it happened": each revealed step goes into the notes.
  const told = useRef(0);
  const storyLine = (c: StageResult) => c.outcome === 'succeeded' || c.outcome === 'detected' ? c.plain : c.reason;
  useEffect(() => {
    if (step.kind !== 'story' || told.current >= shown) return;
    told.current = shown;
    const c = run.chain[shown - 1];
    // Only the moments that matter go into the notes: where it came from, and what stopped it.
    if (c && c.stageId === t.entryStageId) learned(`**${stepName(c.label)}**. ${t.source}`, 'Where it came from');
    else if (c && c.outcome === 'prevented') learned(`**${stepName(c.label)}** was stopped by **${c.byName ?? 'a defence'}**.`, 'What stopped it');
    newest.current?.scrollIntoView({ block: 'nearest', behavior: document.documentElement.classList.contains('reduced') ? 'auto' : 'smooth' });
  }, [step.kind, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  const check = () => {
    if (pick === undefined || verdict) return;
    let v: Verdict;
    if (step.kind === 'entry') {
      const s = options[pick];
      setEntry(s.id);
      const c = resultOf(s.id);
      v = s.id === t.entryStageId
        ? { ok: true, plus: PLUS, title: 'Right: this is where it came from', why: t.source, rule: ruleFor(t.id, { when: 'entry' }) }
        : happened(c) && run.chain.indexOf(c!) < run.chain.findIndex((x) => x.stageId === t.entryStageId)
          ? { ok: false, title: 'That came first, but it isn\'t the way in', why: `**${stepName(s.label)}** happened earlier, but it did not get the attacker in. The way in was **${stepName(run.truth.entryLabel)}**. ${t.source}` }
        : happened(c)
          ? { ok: false, title: 'That is a symptom, not the start', why: `**${stepName(s.label)}** is where the attack showed up. It started earlier: **${stepName(run.truth.entryLabel)}**. ${t.source}` }
          : { ok: false, title: 'That step didn\'t happen here', why: `It started with this: **${stepName(run.truth.entryLabel)}**. ${t.source}` };
    } else if (step.kind === 'check') {
      const saidYes = pick === 0;
      const ok = saidYes === step.did;
      const c = resultOf(step.s.id);
      const line = run.timeline.find((e) => e.stageId === step.s.id && e.isSignal);
      const why = step.did
        ? `The console shows it at **${line?.clock ?? c?.clock}**: ${line?.why ?? c?.reason ?? ''}`
        : c ? c.reason : 'No record points to it: the attacker **never tried this step** in this run.';
      v = { ok, plus: ok ? PLUS : undefined, title: ok ? (step.did ? 'Right: it happened' : 'Right: it didn\'t happen') : (step.did ? 'It did happen' : 'It didn\'t happen'), why, rule: ok && !step.did ? ruleFor(t.id, { when: 'absent' }) : undefined };
      onCheck(step.s.id, ok, step.did);
    } else return;
    setVerdict(v);
    sfx(v.ok ? 'ui-select' : 'error-2', { volume: 0.4 });
  };
  const next = () => {
    if (step.kind === 'story') {
      if (shown < run.chain.length) { setShown(shown + 1); return; }
      onDone(); return;
    }
    setI(i + 1); setPick(undefined); setVerdict(undefined);
  };
  const choicesNow = step.kind === 'entry' ? options.length : step.kind === 'check' ? 2 : 0;
  useCardKeys(choicesNow && !verdict ? (n) => { if (n < choicesNow) setPick(n); } : undefined, step.kind === 'story' || verdict ? next : check);

  const vFor = verdict ? (n: number) => (n === pick ? (verdict.ok ? 'right' : 'wrong') : 'dim') : undefined;
  let body: ReactNode, foot: ReactNode;
  const checkFoot = (n: number) => verdict
    ? <VerdictView v={verdict}><button ref={btn} className="coach-btn" onClick={next}>Continue<kbd>Enter</kbd></button></VerdictView>
    : <><p className="coach-hint">Pick one (keys 1–{Math.min(9, n)}).</p><button className="coach-btn" disabled={pick === undefined} onClick={check}>Check<kbd>Enter</kbd></button></>;

  if (step.kind === 'entry') {
    body = (
      <div className="coach-stage" key="entry">
        <p className="coach-tag">{kick} · Understand</p>
        <h2 className="coach-q">Where did the attacker first get in?</h2>
        <p className="coach-note">Not the first thing that happened: the first thing that <b>gave them access</b>. That is what you fix so it can't happen again.</p>
        <Choices many={options.length > 4} items={options.map((s) => ({ key: s.id, label: stepName(s.label) }))} pick={pick} onPick={setPick} verdictFor={vFor} />
      </div>
    );
    foot = checkFoot(options.length);
  } else if (step.kind === 'check') {
    body = (
      <div className="coach-stage" key={`check-${step.s.id}`}>
        <p className="coach-tag">{kick} · Understand</p>
        <h2 className="coach-q">Did this step get through this time?</h2>
        <figure className="slip lc-paper">
          <figcaption className="slip-head"><b>{stepName(step.s.label)}</b></figcaption>
          <p className="slip-plain">{step.s.plain}</p>
        </figure>
        <Choices items={[{ key: 'y', label: 'Yes, it got through' }, { key: 'n', label: 'No, it was stopped or never got that far' }]} pick={pick} onPick={setPick} verdictFor={vFor} />
      </div>
    );
    foot = checkFoot(2);
  } else {
    const done = shown >= run.chain.length;
    const rule = ruleFor(t.id, { when: 'story' });
    body = (
      <div className="coach-stage" key="story">
        <p className="coach-tag">{kick} · Understand</p>
        <h2 className="coach-q">How it happened</h2>
        <ol className="lc-story">
          {run.chain.slice(0, shown).map((c, n) => {
            const isEntry = c.stageId === t.entryStageId;
            const state = c.outcome === 'succeeded' ? 'Happened' : c.outcome === 'detected' ? `Happened, spotted by ${c.byName ?? 'a defence'}` : c.outcome === 'prevented' ? `Stopped by ${c.byName ?? 'a defence'}` : 'Never reached';
            return (
              <li key={c.stageId} ref={n === shown - 1 ? newest : undefined} className={`lc-step ${happened(c) ? 'did' : 'stopped'}${isEntry ? ' entry' : ''}`}>
                <span className="lc-node" aria-hidden>{n + 1}</span>
                <div>
                  <h4>{stepName(c.label)} <span className="lc-state">{state}{c.live ? ' · changed mid-way' : ''}</span></h4>
                  {isEntry && <p className="lc-from"><b>Where it came from.</b> {t.source}</p>}
                  <p>{storyLine(c)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    );
    foot = done
      ? <>{rule ? <RuleBox rule={rule} /> : <span />}<button ref={btn} className="coach-btn" onClick={next}>Next: respond<kbd>Enter</kbd></button></>
      : <><p className="coach-hint">Step {shown} of {run.chain.length} of the attack.</p><button ref={btn} className="coach-btn" onClick={next}>Next step<kbd>Enter</kbd></button></>;
  }
  const qn = steps.length - 1;
  return (
    <LabCard points={points} total={steps.length} at={i} label="Understand: where it started and how" foot={foot} tone={verdict ? (verdict.ok ? 'right' : 'wrong') : ''}
      step={step.kind === 'story' ? 'How it happened' : `Question ${i + 1} of ${qn}`}>
      {body}
    </LabCard>
  );
}

// ---------------------------------------------------------------------------- Respond

function moveVerdict(run: LabRun, r: LabResponse): Verdict {
  const t = getLabThreat(run.threat.id);
  const kind = moveKind(run, r.id);
  if (kind === 'needed') {
    const all = [...t.stages, t.pivot.stage];
    const why = run.chain.find((c) => happened(c) && all.find((s) => s.id === c.stageId)?.needs?.includes(r.id));
    return { ok: true, plus: PLUS, title: 'Needed now', why: why ? `This happened: **${stepName(why.label)}**. ${r.plain}` : r.plain, rule: ruleFor(t.id, { response: r.id }) };
  }
  if (kind === 'helpful') return { ok: true, plus: PLUS, title: 'Helpful here', why: `Not strictly required, but sensible in this case. ${r.plain}`, rule: ruleFor(t.id, { response: r.id }) };
  return r.disruption > 0
    ? { ok: false, title: 'Not needed here', why: 'The evidence doesn\'t support it.', note: `${DISRUPTION[r.disruption]}: ${r.cost}` }
    : { ok: false, title: 'Not needed here', why: 'Nothing in this run calls for it, though it does little harm.', note: `Cost: ${r.cost}` };
}

function LabRespond({ run, kick, points, resp, setResp, onDone }: { run: LabRun; kick: string; points: number; resp: LabResponseId[]; setResp: (r: LabResponseId[]) => void; onDone: () => void }) {
  const order = useMemo(() => seeded(RESPONSE_ORDER, run.config.seed + 7), [run.config.seed]);
  const [more, setMore] = useState(false);
  const [last, setLast] = useState<{ id: LabResponseId; v: Verdict; from: LabResponseId[] }>();
  const [review, setReview] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    if (last) document.querySelector('.lc-card .coach-choice.right, .lc-card .coach-choice.wrong')?.scrollIntoView({ block: 'nearest' });
  }, [last, review]);

  const left = order.filter((id) => !resp.includes(id));
  let shown = more ? left : left.slice(0, 4);
  // Always offer at least one move the case needs among the first four.
  const neededLeft = left.find((id) => moveKind(run, id) === 'needed');
  if (!more && neededLeft && !shown.includes(neededLeft)) shown = [...shown.slice(0, 3), neededLeft];

  const choose = (id: LabResponseId) => {
    setResp([...resp, id]);
    const v = moveVerdict(run, respOf(id));
    setLast({ id, v, from: shown }); setMore(false);
    sfx(v.ok ? 'ui-select' : 'error-2', { volume: 0.4 });
  };
  const undo = () => { if (!last) return; setResp(resp.filter((x) => x !== last.id)); setLast(undefined); };
  const keep = () => setLast(undefined);
  useCardKeys(!last && !review ? (n) => { if (n < shown.length) choose(shown[n]); } : undefined, last ? keep : review ? onDone : undefined);

  // While a verdict shows, the move is already the heading: the strip shows only the moves before it.
  const before = last ? resp.slice(0, -1) : resp;
  const plan = before.length > 0 && (
    <ol className="lc-plan" aria-label="Your plan so far">
      {before.map((id, n) => <li key={id} className={moveKind(run, id)} style={{ ['--i' as string]: n }}><b>{n + 1}</b>{respOf(id).label}</li>)}
    </ol>
  );

  let body: ReactNode, foot: ReactNode, tone: '' | 'right' | 'wrong' = '';
  if (review) {
    const skipped = LAB_RESPONSES.filter((r) => !resp.includes(r.id) && moveKind(run, r.id) === 'extra' && r.disruption >= 2);
    const inScope = !resp.some((id) => moveKind(run, id) === 'extra' && respOf(id).disruption > 0);
    const scope = inScope ? ruleFor(run.threat.id, { when: 'scope' }) : undefined;
    body = (
      <div className="coach-stage" key="review">
        <p className="coach-tag">{kick} · Respond</p>
        <h2 className="coach-q">Your plan, in order</h2>
        <ol className="lc-review">
          {resp.map((id, n) => { const k = moveKind(run, id); return <li key={id} className={k} style={{ ['--i' as string]: n }}><b>{n + 1}</b><span>{respOf(id).label}</span><em>{k === 'needed' ? 'Needed' : k === 'helpful' ? 'Helpful' : 'Not needed'}</em></li>; })}
        </ol>
        <button className="lc-link" onClick={() => setReview(false)}>Change my plan</button>
      </div>
    );
    const overkill = resp.filter((id) => moveKind(run, id) === 'extra' && respOf(id).disruption > 0).map(respOf);
    tone = overkill.length ? 'wrong' : skipped.length ? 'right' : '';
    foot = overkill.length
      ? <VerdictView v={{ ok: false, title: overkill.length > 1 ? `${overkill.length} moves aren't needed` : 'One move isn\'t needed', why: `**${overkill.map((r) => r.label).join(', ')}**: the evidence doesn't support ${overkill.length > 1 ? 'them' : 'it'}, and ${overkill.length > 1 ? 'each' : 'it'} would stop people working. Change your plan, or keep it and see what it costs.` }}>
          <button ref={btn} className="coach-btn" onClick={onDone}>See what really happened<kbd>Enter</kbd></button>
        </VerdictView>
      : skipped.length
      ? <VerdictView v={{ ok: true, title: 'Right to leave out', why: `**${skipped.map((r) => r.label).join(', ')}**: nothing in this run called for ${skipped.length > 1 ? 'them' : 'it'}, and ${skipped.length > 1 ? 'each' : 'it'} would stop people working.`, rule: scope }}>
          <button ref={btn} className="coach-btn" onClick={onDone}>See what really happened<kbd>Enter</kbd></button>
        </VerdictView>
      : <>{scope ? <RuleBox rule={scope} /> : <span />}<button ref={btn} className="coach-btn" onClick={onDone}>See what really happened<kbd>Enter</kbd></button></>;
  } else {
    body = (
      <div className="coach-stage" key={`move-${before.length}`}>
        <p className="coach-tag">{kick} · Respond</p>
        <h2 className="coach-q">{before.length ? 'Next move?' : 'Your first move?'}</h2>
        {plan}
        {last ? (
          <Choices items={last.from.map((id) => ({ key: id, label: respOf(id).label, sub: respOf(id).plain }))} pick={last.from.indexOf(last.id)} onPick={() => {}}
            verdictFor={(n) => (last.from[n] === last.id ? (last.v.ok ? 'right' : 'wrong') : 'dim')} />
        ) : (
          <>
            <Choices items={shown.map((id) => ({ key: id, label: respOf(id).label, sub: respOf(id).plain }))} onPick={(n) => choose(shown[n])} />
            {!more && left.length > shown.length && <button className="lc-link" onClick={() => setMore(true)}>Show {left.length - shown.length} more options</button>}
          </>
        )}
      </div>
    );
    if (last) {
      tone = last.v.ok ? 'right' : 'wrong';
      foot = (
        <VerdictView v={last.v}>
          <button className="lc-undo" onClick={undo}>Undo</button>
          <button ref={btn} className="coach-btn" onClick={keep}>Keep it<kbd>Enter</kbd></button>
        </VerdictView>
      );
    } else {
      foot = <><p className="coach-hint">{resp.length ? 'Add another move, or finish.' : `Pick a move (keys 1–${Math.min(9, shown.length)}).`}</p><button className="coach-btn" disabled={!resp.length} onClick={() => setReview(true)}>That's my plan</button></>;
    }
  }
  return (
    <LabCard points={points} total={Math.max(3, resp.length + 1)} at={review ? Math.max(3, resp.length + 1) : resp.length} label="Respond: build your plan" step={review ? 'Your plan' : resp.length ? `${resp.length} move${resp.length === 1 ? '' : 's'} so far` : 'First move'} foot={foot} tone={tone}>
      {body}
    </LabCard>
  );
}

import { ResultsFlow } from './results/ResultsFlow';
import { hashOf } from '../lib/attempts';

function Results({ lessonN, run, score, learned: taught, onWhatIf, footer }: { lessonN?: number; run: LabRun; score: ReturnType<typeof scoreResponse>; learned?: ReturnType<typeof labLearned>; onWhatIf: (id: LabControlId, change: 'add' | 'remove') => void; footer: ReactNode }) {
  const resp = (id: LabResponseId) => LAB_RESPONSES.find((r) => r.id === id)!;
  const sp = score.spot, rp = score.respond;
  const needed = rp.covered.length + rp.missing.length;
  const lineOf = (id: string) => run.timeline.find((e) => e.id === id);
  const fixes = [
    ...(!score.understand.correct ? [{ title: 'Where it started', text: `It started with **${run.truth.entryLabel}**. ${score.understand.note}` }] : []),
    ...rp.missing.map((id) => ({ title: `Still needed: ${resp(id).label}`, text: resp(id).plain })),
    ...rp.penalties.map((x) => ({ title: `Not needed: ${resp(x.id).label}`, text: x.reason })),
    ...rp.orderNotes.map((n) => ({ title: 'Order of steps', text: n })),
    ...sp.missed.slice(0, 2).map((id) => ({ title: 'A real signal you missed', text: `At ${lineOf(id)?.clock ?? '?'} in ${lineOf(id)?.source ?? 'the log'}: ${lineOf(id)?.line ?? id}` })),
  ];
  return (
    <ResultsFlow
      inline lesson={lessonN} runId={`lab-${hashOf([run.config, score.spot.score, score.understand.score, score.respond.score])}`}
      kicker={lessonN !== undefined ? `Lesson ${lessonN} · Risk Lab` : 'Risk Lab sandbox'}
      outcome={`${run.threat.name}: ${score.understand.correct ? 'you traced it to where it started.' : 'the starting point slipped past you.'}`}
      outcomeSub={run.summary[0]}
      parts={[
        { label: 'Spot', plain: 'Real signals in the log', score: sp.score, share: 30, why: `${sp.truePicked.length} real signals found${sp.missed.length ? `, ${sp.missed.length} missed` : ''}${sp.noisePicked.length ? `, ${sp.noisePicked.length} ordinary line${sp.noisePicked.length === 1 ? '' : 's'} marked` : ''}.` },
        { label: 'Understand', plain: 'Where it started', score: score.understand.score, share: 30, why: score.understand.correct ? `Right: ${run.truth.entryLabel}.` : `It started with ${run.truth.entryLabel}.` },
        { label: 'Respond', plain: 'The right steps, in order', score: rp.score, share: 40, why: `${rp.covered.length} of ${needed} needed steps${rp.penalties.length ? `, ${rp.penalties.length} not needed` : ''}${rp.orderNotes.length ? ', one out of order' : ''}.` },
      ]}
      well={score.wentWell} change={score.improvement.replace(/^Main improvement:\s*(.)/, (_, c: string) => c.toUpperCase())} fixes={fixes}
      actions={footer} learned={taught}
      record={<>
        <div className="card">
          <h4>What really happened</h4>
          <ol className="chainlist">
            {run.chain.map((c) => (
              <li key={c.stageId} className={c.outcome}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <b>{c.clock} · {c.label}{c.live ? ' (live event)' : ''}</b>
                  <span className="small" style={{ fontWeight: 700 }}>{OUTCOME_LABEL[c.outcome]}{c.byName ? ` by ${c.byName}` : ''}</span>
                </div>
                <span className="small">{c.reason}</span>
                {c.notes.map((n) => <span key={n} className="small muted">{n}</span>)}
                {c.attack && <span className="small muted">MITRE ATT&CK {c.attack}{c.attackUnsure ? ' (closest fit)' : ''}</span>}
              </li>
            ))}
          </ol>
          {run.truth.story.map((l) => <p key={l} className="small" style={{ margin: 0 }}>{l}</p>)}
        </div>

        <div className="grid2">
          <div className="card">
            <h4>Impact (illustrative)</h4>
            <div className="kv">
              <span className="k">Accounts</span><span>{run.impact.accounts}</span>
              <span className="k">Records exposed</span><span>{run.impact.records.toLocaleString('en-MY')}</span>
              <span className="k">Downtime</span><span>{run.impact.downtimeHours} h</span>
              <span className="k">Cost range</span><span>{rm(run.impact.moneyLow)} to {rm(run.impact.moneyHigh)}</span>
            </div>
            <p className="small muted" style={{ margin: 0 }}>{run.impact.note}</p>
          </div>
          <div className="card">
            <h4>What if one defence changed?</h4>
            <p className="small muted" style={{ margin: 0 }}>Same seed, one change. Click to re-run with it.</p>
            <div className="col" style={{ gap: 6 }}>
              {run.whatIf.slice(0, 6).map((w) => (
                <button key={w.controlId + w.change} className="card tight respbtn" onClick={() => onWhatIf(w.controlId, w.change)}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{w.change === 'add' ? 'Add' : 'Remove'} {w.controlName}</b>
                    <span className={`small ${w.harmDelta < 0 ? 'good' : w.harmDelta > 0 ? 'red' : 'muted'}`} style={{ fontWeight: 700 }}>{w.harmDelta < 0 ? 'Less harm' : w.harmDelta > 0 ? 'More harm' : 'No change'}</span>
                  </div>
                  <span className="small muted">{w.summary}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        {score.uncertainty.length > 0 && <div className="card"><h4>What this run cannot tell you</h4><ul className="lines">{score.uncertainty.map((u) => <li key={u}>{u}</li>)}</ul></div>}
      </>}
    />
  );
}
