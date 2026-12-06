import { LiveEvents, SaveYourself } from './Moment';
import { ScorePill } from './ScorePill';
import { MarcusGuide, marcusTip } from './MarcusGuide';
import { portrait, portraitNow } from './portraits';
import { IncidentTicket } from './IncidentTicket';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt } from '@shared/time';
import { DIFFICULTY } from '@shared/engine';
import { PAYROLL_CLOSE } from '@shared/scenario/payrollFriday';
import { useGame } from '../store';
import { interactRef } from '../world/Player';
import { handsTargetId, seatOf, type Interactable } from '../world/interactables';
import { allInteractables, useInteractable, gotoStation, stationFor } from '../world/Player';
import { STATIONS } from '../world/layout';
import { splitTask, freeObjective, phaseOf, PHASES } from './guideText';
import type { ClientView } from '@shared/types';
import { dispatch, Rich } from './common';
import { sfx } from '../audio';
import { advance, currentCaption } from '../voice';
import { NarratorMark, Portrait } from './Portrait';
import { warmPortraits } from './portraits';
import { LESSONS, lessonByN } from '../lessons';
import { ObjectiveBanner, UncoveredNotes } from './ObjectiveBanner';
import { LearnedFx } from './learned';

/** True while someone is talking in the dialogue box; polled because captions live outside the store. */
function useTalking() {
  const [talking, setTalking] = useState(() => !!currentCaption());
  useEffect(() => {
    const t = window.setInterval(() => setTalking(!!currentCaption()), 150);
    return () => clearInterval(t);
  }, []);
  return talking;
}

/** Each HUD element animates in the first time it appears, not every time a panel closes. */
const shownOnce = new Set<string>();
function useEnter(key: string) {
  const [first] = useState(() => !shownOnce.has(key));
  useEffect(() => { shownOnce.add(key); }, [key]);
  return first ? ' enter' : '';
}

export function HUD() {
  const v = useGame((s) => s.view)!;
  const hover = useGame((s) => s.hover);
  const locked = useGame((s) => s.locked);
  const panel = useGame((s) => s.panel);
  const toasts = useGame((s) => s.toasts);
  const mode = useGame((s) => s.mode);
  const pairSeat = useGame((s) => s.pairSeat);
  const lobby = useGame((s) => s.lobby);
  const me = useGame((s) => s.me);
  const station = useGame((s) => s.station);
  const walk = useGame((s) => s.walk);
  const seat = seatOf(v);
  const it = interactRef.list.find((x) => x.id === hover);
  const step = v.tutorial.active ? v.tutorial.current : undefined;
  const modal = !!panel;

  return (
    <div className="hud">
      {station && <div className="cam-cut" key={station} aria-hidden />}
      {!modal && <Objective />}
      {!modal && <PhaseBar />}
      {createPortal(
      <div className="topright">
        {!walk && (v.stage === 'stage1' || v.stage === 'stage2') && <ScorePill />}
        {v.stage !== 'stage1' && <Chip><div className="chip shift" title={`Difficulty: ${DIFFICULTY[v.difficulty].name}`}><span className="k">{seat === 'employee' ? 'Rin, employee' : 'Arif, IT trainee'}</span><span className={`clock ${v.running ? '' : 'frozen'}`}>{fmt(v.clock, false)}<small className="clock-s">{fmt(v.clock, true).slice(-2)}</small></span>{v.stage === 'stage2' && <PayrollDue v={v} />}</div></Chip>}
        {mode !== 'coop' && v.stage === 'stage2' && (v.pending?.length ?? 0) > 0 && <SpeedButton />}
        {mode === 'pair' && (
          <button className="btn small" style={{ pointerEvents: 'auto' }} onClick={() => useGame.getState().set({ pairSeat: pairSeat === 'employee' ? 'trainee' : 'employee' })}>
            Pass the laptop<span className="sub">Switch to {pairSeat === 'employee' ? 'IT trainee' : 'Employee'}</span>
          </button>
        )}
      </div>,
        document.body)}
      {!modal && v.stage === 'stage2' && <EventFeed />}
      {!modal && locked && <div className={`crosshair ${it ? 'on' : ''}`} />}
      {!modal && it && (
        <div className={`prompt ${locked ? '' : 'at-cursor'}`}>
          {it.label} · {locked ? <kbd>E</kbd> : <span className="teal">{it.hold ? 'Hold click' : 'Click'}</span>} {it.hold ? `to ${it.verb.toLowerCase()}` : `to ${it.verb.toLowerCase()}`}
          {!it.enabled && it.reason && <span className="why">{it.reason}</span>}
        </div>
      )}
      {!modal && !locked && <ControlHint pair={mode === 'pair'} />}
      <Caption />
      <Stamp />
      <ObjectiveBanner />
      <UncoveredNotes />
      <LearnedFx />
      {!modal && !(v.tutorial.steps === 'hands' && v.stage === 'stage2' && !walk) && <MarcusGuide />}
      <SaveYourself />
      <IncidentTicket />
      <LiveEvents />
      {!modal && <CameraStrip />}
      {!modal && (v.stage !== 'stage1' || walk) && <Tools />}
      {lobby?.paused && v.stage !== 'debrief' && (
        <div className="pausedbar">
          {lobby.pauseReason}. The clock is paused.
          {me && lobby.players.find((p) => p.name === me.name)?.host && <ContinueSolo />}
        </div>
      )}
      <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}><Rich text={t.text} /></div>)}</div>
      {step && seat === 'employee' && step.role === 'trainee' && null}
    </div>
  );
}

/** Lesson 2 adds the shift clock; it rises in once. */
function Chip({ children }: { children: React.ReactNode }) {
  const enter = useEnter('chip');
  return <div className={`chip-wrap${enter}`}>{children}</div>;
}

/** Lesson 2 tools: the case file once there is evidence; everything else behind one quiet "More". Keys work regardless. */
function Tools() {
  const [more, setMore] = useState(false);
  const enter = useEnter('tools');
  return (
    <div className={`bottombar slim${enter}`}>
      {more && (
        <div className="tools-more">
          <button className="btn small ghost b-list" onClick={() => useGame.getState().set({ controlsOpen: true })}>List <kbd>Tab</kbd></button>
          <button className="btn small ghost b-guide" onClick={() => useGame.getState().openPanel('', 'guide', 'policy')}>Guide <kbd>G</kbd></button>
          <button className="btn small ghost b-notebook" onClick={() => useGame.getState().openPanel('', 'binder', 'notebook')}>Notebook <kbd>N</kbd></button>
        </div>
      )}
      <button className={`btn small ghost b-more ${more ? 'on' : ''}`} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'More'}</button>
    </div>
  );
}

/** Time left until payroll closes, as words and a bar that empties. */
function PayrollDue({ v }: { v: ClientView }) {
  const left = Math.max(0, PAYROLL_CLOSE - v.clock);
  const mins = Math.ceil(left / 60);
  if (v.payroll === 'submitted') return <span className="pay-due done">Payroll sent on time</span>;
  if (v.payroll === 'missed' || left <= 0) return <span className="pay-due late">Payroll missed 17:00</span>;
  const frac = Math.min(1, left / (18 * 60));
  return (
    <span className={`pay-due${mins <= 5 ? ' soon' : ''}`}>
      <span className="pay-row"><span>Payroll closes 17:00</span><b>{mins} min left</b></span>
      <span className="pay-bar" aria-hidden><i style={{ width: `${frac * 100}%` }} /></span>
    </span>
  );
}

function CaseButton() {
  const enter = useEnter('case');
  return <button className={`cam-case${enter}`} onClick={() => useGame.getState().set({ caseOpen: true })}>Case file <kbd>C</kbd></button>;
}

/** Shown until the player has moved and looked once, then it steps aside. */
function ControlHint({ pair }: { pair: boolean }) {
  const [seen, setSeen] = useState(() => sessionStorage.getItem('signal-room:moved') === '1');
  useEffect(() => {
    if (seen) return;
    let moved = false, looked = false;
    const k = (e: KeyboardEvent) => { if (/Key[WASD]|Arrow/.test(e.code)) moved = true; done(); };
    const m = (e: PointerEvent) => { if (e.buttons === 1) looked = true; done(); };
    const done = () => { if (moved && looked) { sessionStorage.setItem('signal-room:moved', '1'); setTimeout(() => setSeen(true), 1200); } };
    window.addEventListener('keydown', k); window.addEventListener('pointermove', m);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('pointermove', m); };
  }, [seen]);
  useEffect(() => { if (seen) return; const t = setTimeout(() => setSeen(true), 14000); return () => clearTimeout(t); }, [seen]);
  // Show once per session: a later remount (after a panel closes) stays hidden.
  useEffect(() => { if (!seen) sessionStorage.setItem('signal-room:moved', '1'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (seen) return null;
  return (
    <div className="clickhint">
      <span><kbd>1</kbd>–<kbd>{STATIONS.length}</kbd> switch view</span><span><b>Click</b> to use</span><span><b>Drag</b> to look</span>{pair && <span>Pass the laptop on the other seat's turn</span>}
    </div>
  );
}

/** Waiting for a log to arrive is realistic; waiting in a 3-minute demo is not. */
function SpeedButton() {
  const speed = useGame((s) => s.speed);
  const v = useGame((s) => s.view)!;
  const waiting = v.pending?.length ?? 0;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyF' && !(e.target as HTMLElement)?.closest?.('input,textarea')) { const st = useGame.getState(); st.set({ speed: st.speed === 1 ? 4 : 1 }); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <button className={`btn small ${speed > 1 ? 'primary' : ''}`} style={{ pointerEvents: 'auto' }} onClick={() => useGame.getState().set({ speed: speed === 1 ? 4 : 1 })}>
      {speed > 1 ? 'Time ×4' : 'Speed up time'} <kbd>F</kbd>
      <span className="sub">{waiting ? `${waiting} log${waiting === 1 ? '' : 's'} still on the way` : 'Clock runs at shift pace'}</span>
    </button>
  );
}

function ContinueSolo() {
  const [sure, setSure] = useState(false);
  return sure
    ? <><span className="small">Your partner becomes a spectator for this round.</span><button className="btn small warn" onClick={() => import('../net').then(({ net }) => net.continueSolo())}>Continue solo</button></>
    : <button className="btn small" onClick={() => setSure(true)}>Continue solo…</button>;
}

/** The last task the ticket showed; survives the ticket unmounting while a panel is open. */
let lastTask: { stage: string; title: string } | undefined;

function Objective() {
  const v = useGame((s) => s.view)!;
  const seat = seatOf(v);
  const step = v.tutorial.active ? v.tutorial.current : undefined;
  const free = freeObjective(v, seat);
  const hintKey = () => dispatch('HINT');
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyH' && !(e.target as HTMLElement)?.closest?.('input,textarea')) hintKey(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const walk = useGame((s) => s.walk);
  const notebook = useGame((s) => s.notebook);
  const walkTotal = walk ? allInteractables(v).filter((x) => x.id.startsWith('hs:')).length : 0;
  const walkTask = walk
    ? notebook.length < walkTotal
      ? { title: `Examine what looks off · ${notebook.length} of ${walkTotal} logged`, task: 'Look closely at each item, decide if it is a real risk or only looks like one, then pick the best first fix.' }
      : { title: 'Walk complete', task: 'Open the notebook (N) and press "Finish the walk" to see your risk register.' }
    : undefined;
  const title = walkTask ? walkTask.title : step ? step.title : free.title;
  const enter = useEnter(`objective-${v.stage}`);
  // Presentation only: when the step changes (often inside a panel), the old one is stamped done for a moment.
  const [closed, setClosed] = useState<string | null>(null);
  useEffect(() => {
    const prev = lastTask;
    lastTask = { stage: v.stage, title };
    if (prev && prev.stage === v.stage && prev.title !== title) setClosed(prev.title);
  }, [title, v.stage]);
  useEffect(() => {
    if (!closed) return;
    const t = setTimeout(() => setClosed(null), 1600);
    return () => clearTimeout(t);
  }, [closed]);
  if (v.stage === 'debrief') return null;
  const coopTask = step && v.mode === 'coop' ? splitTask(step.task, seat) : step?.task;
  const started = useGame((s) => s.lessonN);
  // Hands-on lessons: this card is Marcus. One voice, one place, one line.
  const handsOn = v.tutorial.steps === 'hands' && v.stage === 'stage2' && !walk;
  const tip = handsOn ? marcusTip(v, false, false) : undefined;
  const lesson = walk ? 3 : started && started <= 2 ? started : v.stage === 'stage1' ? 1 : 2;
  return (
    <section className={`objective ticket${enter}`} aria-label="Your task">
      <header className="tk-head">
        <span className="tk-id">Lesson {lesson} of {LESSONS.length}</span>
        <span className="tk-lesson">{lessonByN(lesson)?.title}</span>
      </header>
      {closed && <div className="tk-closed" key={closed}><i className="tk-tick" aria-hidden />Done · {closed}</div>}
      <div className={`tk-body${closed ? ' swap' : ''}`} key={title}>
        {tip ? <div className="tk-marcus"><MarcusFace /><div><b>Marcus</b><p className="tk-task"><Rich text={tip.text} /></p></div></div> : <>
          <h3>{title}</h3>
          <p className="tk-task"><Rich text={walkTask ? walkTask.task : step ? coopTask : free.task} /></p>
        </>}
      </div>
      {!walk && v.tutorial.hint && <div className="hint" key={v.tutorial.hint}>{v.tutorial.hint}</div>}
      <GoButton />
      <div className="tk-foot">
        {!walk && <button className="linkbtn" onClick={hintKey}>Need a hint? <kbd>H</kbd></button>}
        {step && !walk && !handsOn && <button className="linkbtn quiet" onClick={() => dispatch('TUTORIAL_SKIP')}>Skip guidance</button>}
        {handsOn && v.tutorial.active && <span className="tk-count">Step {v.tutorial.step + 1} of {v.tutorial.total}</span>}
      </div>
    </section>
  );
}

function MarcusFace() {
  const [face, setFace] = useState(() => portraitNow('marcus'));
  useEffect(() => { let live = true; void portrait('marcus').then((x) => { if (live && x) setFace(x); }); return () => { live = false; }; }, []);
  return <span className="tk-face">{face ? <img src={face} alt="" /> : null}</span>;
}

/** FNAF-style camera strip: jump between the few places that matter, then click what you see. */
function CameraStrip() {
  const v = useGame((s) => s.view)!;
  const walk = useGame((s) => s.walk);
  const station = useGame((s) => s.station);
  const seat = seatOf(v);
  const list = STATIONS.filter((x) => walk || x.for.includes(seat));
  // Naming the PC's owner before the trainee has worked out who opened the email would give the answer away.
  const label = (id: string, l: string) => (id === 'subject' ? (v.identified ? `${v.subjectInfo.first}'s PC` : 'Finance PC') : l);
  const [moreViews, setMoreViews] = useState(false);
  const showCase = !walk && v.stage === 'stage2' && v.evidence.length > 0;
  const next = walk ? undefined : nextTarget(v)?.station;
  const enter = useEnter(`camstrip-${v.stage}`);
  // Presentation only: the viewfinder locks on when the view changes, not when the strip remounts.
  const prevStation = useRef(station);
  const [cut, setCut] = useState<string | null>(null);
  useEffect(() => { if (prevStation.current !== station) { prevStation.current = station; setCut(station ?? null); } }, [station]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const st = useGame.getState();
      if (st.panel || st.caseOpen || st.controlsOpen || st.pauseOpen || st.story) return;
      const n = Number(e.key);
      if (n >= 1 && n <= list.length) gotoStation(list[n - 1].id, v.subject);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [list.length, v.subject]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <nav className={`camstrip${enter}`} aria-label="Views">
      {list.map((x, i) => (list.length <= 5 || moreViews || i < 4 || station === x.id || next === x.id) && (
        <button key={x.id} className={[station === x.id ? 'on' : '', cut === x.id ? 'lock' : '', next === x.id && station !== x.id ? 'next' : ''].join(' ')} onClick={() => gotoStation(x.id, v.subject)} aria-current={station === x.id ? 'true' : undefined}>
          <span className="cam-id">Cam <kbd>{i + 1}</kbd></span><span className="cam-name">{label(x.id, x.label)}</span>{next === x.id && station !== x.id && <em>Next</em>}
        </button>
      ))}
      {list.length > 5 && <button className="cam-more" aria-expanded={moreViews} onClick={() => setMoreViews(!moreViews)}>{moreViews ? 'Fewer views' : 'More views'}</button>}
      <button className="cam-case" onClick={() => useGame.getState().set({ journalOpen: true })}>Journal <kbd>J</kbd></button>
      {showCase && <CaseButton />}
    </nav>
  );
}

/** Spot → Understand → Respond, always visible: the theme is the spine of every mode. */
function PhaseBar() {
  const v = useGame((s) => s.view)!;
  const walk = useGame((s) => s.walk);
  const p = walk ? 0 : phaseOf(v);
  const enter = useEnter(`phasebar-${v.stage}`);
  // Presentation only: a phase change fills the new phase's rail once.
  const prevPhase = useRef(p);
  const [filled, setFilled] = useState<number | null>(null);
  useEffect(() => { if (prevPhase.current !== p) { prevPhase.current = p; setFilled(p); } }, [p]);
  const talking = useTalking();
  if (talking) return null;
  return (
    <ol className={`phasebar${enter}`} aria-label="Where you are">
      {PHASES.map((x, i) => <li key={x.name} className={[i === p ? 'on' : i < p ? 'done' : '', filled === i ? 'fill' : ''].join(' ')} aria-current={i === p ? 'step' : undefined}><i className="ph-rail" aria-hidden /><b>{x.name}</b><span>{x.what}</span></li>)}
    </ol>
  );
}

/** The one thing to do next, as a single click. The same target carries the marker in the room. */
export function nextTarget(v: ClientView): { id: string; label: string; station?: string; go: () => void } | undefined {
  const seat = seatOf(v);
  const list = allInteractables(v);
  const by = (id: string) => list.find((x) => x.id === id);
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  // Move the camera to the view that shows the thing, let the glide land, then use it.
  const wrap = (it?: Interactable) => {
    if (!it || !it.enabled) return undefined;
    const station = stationFor(it.center, seat, v.subject, useGame.getState().walk);
    return {
      id: it.id,
      label: it.label,
      station,
      go: () => {
        if (!station || useGame.getState().station === station) return useInteractable(it);
        gotoStation(station, v.subject);
        setTimeout(() => useInteractable(it), useGame.getState().settings.reducedMotion ? 0 : 650);
      },
    };
  };
  if (useGame.getState().walk) {
    // Risk Walk: the next thing nobody has examined yet. Deciding risk or fine stays the player's job.
    const st = useGame.getState();
    const nextSpot = list.find((x) => x.id.startsWith('hs:') && !st.notebook.some((e) => `hs:${e.hotspotId}` === x.id));
    return nextSpot ? wrap(nextSpot) : { id: 'notebook', label: 'Notebook', go: () => st.openPanel('', 'binder', 'notebook') };
  }
  const ht = handsTargetId(v);
  if (ht) return wrap(by(ht));
  if (step === 'pin' || step === 'pinned') return { id: 'case', label: 'Case file', go: () => useGame.getState().set({ caseOpen: true }) };
  // Evidence before isolation: if the file ran, collect the triage package on the PC before pulling its port.
  if (step === 'respond' && v.chain.find((c) => c.id === 'ran')?.state !== 'ruled-out' && v.evidencePreservedAt === undefined && v.evidence.some((e) => e.id === 'E-EDR-01')) return wrap(by(`tower-${v.subject}`));
  const marked = list.find((x) => x.attention && x.enabled);
  if (marked) return wrap(marked);
  const subjDesk: string = v.subject;
  if (step === 'trace') return wrap(by(v.evidence.some((e) => e.id === 'E-TAG') ? 'secdesk' : `tower-${subjDesk}`));
  if (step === 'identify') {
    const who = ['amina', 'rin', 'daniel'].find((p) => !v.interviewed.includes(p) && by(`npc-${p}`));
    return wrap(who ? by(`npc-${who}`) : by('secdesk'));
  }
  if (step === 'recover') return wrap(by('tower-spare'));
  // Blocked variant: nothing to isolate; the right response is recording the finding at the security desk.
  if (step === 'respond' && v.chain.find((c) => c.id === 'ran')?.state === 'ruled-out') return wrap(by('secdesk'));
  if (v.stage === 'stage1') return wrap(seat === 'employee' ? by('monitor-rin') : by('secdesk'));
  if (v.stage !== 'stage2') return undefined;
  if (seat === 'employee') return wrap(by(`npc-${v.subject}`));
  if (!v.evidence.some((e) => e.id === 'E-EDR-01')) return wrap(by(`tower-${subjDesk}`));
  if (!v.callback) return wrap(by('phone-sec'));
  const acct = v.account;
  if (acct.unknownMethodVisible && !(acct.sessionsRevoked && acct.authMethodRemoved && acct.passwordReset)) return wrap(by('secdesk'));
  if (!v.lurePurged) return wrap(by('secdesk'));
  if (!v.employees[v.subject]?.canWork) return wrap(by('tower-spare'));
  return wrap(by('secdesk'));
}

function GoButton() {
  const v = useGame((s) => s.view)!;
  const t = nextTarget(v);
  if (!t) return null;
  return (
    <button className="btn primary go" onClick={t.go}>
      <span className="go-l">Take me there</span><span className="sub">{t.label}</span>
    </button>
  );
}

function EventFeed() {
  const v = useGame((s) => s.view)!;
  const recent = v.events.filter((e) => v.clock - e.at < 75).slice(-3).reverse();
  // One voice at a time: no card while someone is talking, and during guided steps only what needs the
  // player (consequences and requests). The opening report is already the task, so it never repeats here.
  const talking = !!currentCaption();
  const shown = recent.filter((e) => e.id !== 'EV-SUBJECT-REPORT' && (!v.tutorial.active || e.type === 'consequence' || e.request));
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const e of recent) if (!seen.current.has(e.id)) { seen.current.add(e.id); sfx(e.type === 'consequence' ? 'alarm-beep' : 'notify', { volume: e.type === 'consequence' ? 0.25 : 0.35 }); }
  }, [recent.map((e) => e.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="feed">
      {!talking && shown.slice(0, 1).map((e) => (
        <div key={e.id} className={`event ${e.type} ${e.request ? 'request' : ''}`}>
          <div className="meta">{fmt(e.at, false)} · {e.source}</div>
          <div className="t">{e.title}</div>
          <div className="small">{e.detail}</div>
        </div>
      ))}
    </div>
  );
}

/** RPG-style dialogue box: nameplate, portrait, typed text in step with the voice, press to advance. */
export function Caption() {
  const captions = useGame((s) => s.settings.captions);
  const [, force] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = () => { force((n) => (n + 1) % 1e6); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    const k = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && currentCaption() && !(e.target as HTMLElement)?.closest?.('input,textarea,button,select')) { e.preventDefault(); advance(); }
    };
    window.addEventListener('keydown', k);
    const warm = window.setTimeout(warmPortraits, 900);
    return () => { cancelAnimationFrame(raf); clearTimeout(warm); window.removeEventListener('keydown', k); };
  }, []);
  const c = currentCaption();
  if (!c || !captions) return null;
  const shown = c.text.slice(0, Math.ceil(c.text.length * c.typed));
  const narrator = c.id === 'narrator';
  // portalled to <body> so the line sits above every pop-up scrim instead of blurred behind it
  const covered = !!document.querySelector('.scrim, .moment-scrim, .story');
  // the ticket is a form to fill in: let the voice play, keep the words off it
  if (document.querySelector('.tk-scrim')) return null;
  // a story card (Marcus's call) already shows the words being spoken: never say it twice
  if (document.querySelector('.story')) return null;
  return createPortal(
    <div aria-live="polite" className={`dialogue ${narrator ? 'narr' : ''}${covered ? ' over' : ''}`} onClick={advance} style={{ ['--who' as string]: c.color }}>
      {narrator ? <NarratorMark /> : <Portrait key={c.id} id={c.id} speaking={c.typed < 1} label={`${c.speaker}${c.role ? `, ${c.role}` : ''}`} />}
      <div className="dbox">
        <div className="nameplate">{c.speaker}{c.role && <span> · {c.role}</span>}</div>
        <p>{shown}<span className="ghost">{c.text.slice(shown.length)}</span></p>
        {c.typed >= 1 && <span className="more">{c.queued ? '▼' : '■'} <kbd>Space</kbd></span>}
      </div>
    </div>,
    document.body,
  );
}

function Stamp() {
  const v = useGame((s) => s.view)!;
  const last = [...v.history].reverse().find((h) => h.stamp);
  const [show, setShow] = useState<{ seq: number; text: string; dis: boolean } | null>(null);
  const seen = useRef(last?.seq ?? 0);
  useEffect(() => {
    if (!last || last.seq <= seen.current) return;
    seen.current = last.seq;
    setShow({ seq: last.seq, text: last.stamp!, dis: !!last.disruption });
    const t = setTimeout(() => setShow(null), 1800);
    return () => clearTimeout(t);
  }, [last?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
  return show ? <div className={`stamp ${show.dis ? 'disrupt' : ''}`} key={show.seq}>{show.text}</div> : null;
}
