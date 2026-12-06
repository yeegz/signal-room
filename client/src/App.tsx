import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useProgress } from '@react-three/drei';
import { STORIES } from '@shared/scenario/stories';
import { RISK_WALK_INTRO } from '@shared/scenario/riskWalk';
import { useGame, IS_PHONE } from './store';
import { Title, Lobby, StoryCards } from './ui/Title';
import { HUD } from './ui/HUD';
import { Debrief } from './ui/Debrief';
import { CaseFile } from './ui/CaseFile';
import { GuidePanel } from './ui/Guide';
import { RiskNotebookPanel, WalkResults } from './ui/RiskNotebook';
import { RiskLab } from './ui/RiskLab';
import { DesktopPanel } from './ui/Desktop';
import { MailPanel } from './ui/panels/Mail';
import { ConsolePanel } from './ui/panels/Console';
import { PhonePanel, TalkPanel } from './ui/panels/People';
import { EndpointPanel, ClosetPanel, SparePanel, WallPanel } from './ui/panels/Devices';
import { Sheet } from './ui/common';
import { Guard } from './ui/Guard';
import { MarcusBriefing } from './ui/MarcusBriefing';
import { Journal, JournalPing } from './ui/Journal';
import { Office } from './world/Office';
import { Characters } from './world/Characters';
import { Player, allInteractables } from './world/Player';
import { RiskProps } from './world/RiskProps';
import { Effects } from './world/Effects';
import { loadVoices, resetVoices } from './voice';
import { Narration } from './narration';
import { setMuted } from './audio';
import { markLesson } from './lib/progress';

export function App() {
  const screen = useGame((s) => s.screen);
  const settings = useGame((s) => s.settings);
  useEffect(() => { loadVoices(); }, []);
  useEffect(() => {
    document.documentElement.style.setProperty('--scale', String(settings.textScale));
    document.documentElement.classList.toggle('reduced', settings.reducedMotion);
  }, [settings.textScale, settings.reducedMotion]);
  if (screen === 'title') return <Title />;
  if (screen === 'lobby') return <Lobby />;
  if (screen === 'lab') return <RiskLab />;
  return <Game />;
}

/** Shown if a pop-up breaks: the game keeps running and the player goes back to the office. */
function PanelFailed() {
  const close = () => useGame.getState().closePanel();
  return (
    <div className="scrim coach-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="coachcard" role="alertdialog" aria-label="This view could not open" style={{ maxWidth: 380, padding: 24 }}>
        <p style={{ margin: '0 0 16px' }}>This view didn't load. Your progress is safe.</p>
        <button className="btn primary" autoFocus onClick={close}>Back to the office</button>
      </div>
    </div>
  );
}

function Game() {
  const panelKey = useGame((s) => `${s.panel ?? ''}:${s.panelArg ?? ''}`);
  const stage = useGame((s) => s.view?.stage);
  const walkDone = useGame((s) => s.walkDone);
  const view = useGame((s) => s.view);
  if (!view) return <div className="title"><div className="title-inner"><p>Loading the office…</p></div></div>;
  if (walkDone) return <WalkResults />;
  if (stage === 'debrief') return <Debrief />;
  return (
    <>
      <Guard name="world" fallback={() => <div className="office-loading" role="alert"><p>The 3D office stopped drawing. <button className="btn" onClick={() => location.reload()}>Reload</button></p></div>}><World /></Guard>
      <HUD />
      <Guard key={panelKey} name="panel" fallback={() => <PanelFailed />}><Panels /></Guard>
      <Overlays />
      <StoryLayer />
      <Narration />
      <Keys />
    </>
  );
}

/** The game clock runs on wall time, not on rendered frames: a slow device, a busy scene or a
 *  background tab must not slow the shift down. Ticks 10 times a second; long gaps (a tab that was
 *  asleep) are capped at 2 s so nothing jumps past the player. */
function Ticker() {
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(2, (now - last) / 1000);
      last = now;
      useGame.getState().localTick(dt);
    }, 100);
    return () => window.clearInterval(id);
  }, []);
  return null;
}

/** While a pop-up covers the office, stop drawing it: the last frame stays on screen, and the GPU is free
 *  for the pop-up (an interview runs its own 3D scene). Waits for the camera glide to land first. */
function PauseWhenCovered() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const covered = useGame((s) => !!(s.panel || s.caseOpen || s.journalOpen || s.pauseOpen));
  useEffect(() => {
    if (!covered) { setFrameloop('always'); return; }
    const id = window.setTimeout(() => setFrameloop('never'), 700);
    return () => window.clearTimeout(id);
  }, [covered, setFrameloop]);
  return null;
}

/** Mounts only once everything inside the scene's Suspense has loaded; waits two frames so the first image is drawn. */
function SceneReady({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    let a = 0, b = 0;
    a = requestAnimationFrame(() => { b = requestAnimationFrame(onReady); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, [onReady]);
  return null;
}

/** Shows real progress while the office downloads, and a way out if it stalls. */
function OfficeLoading() {
  const { progress, active } = useProgress();
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSlow(true), 25000); return () => window.clearTimeout(id); }, []);
  const pct = Math.round(progress);
  return (
    <div className="office-loading" role="status">
      <div>
        <p>{active || pct < 100 ? 'Loading the office' : 'Setting up the office'}</p>
        <div className="ol-bar" aria-hidden><i style={{ width: `${Math.max(4, pct)}%` }} /></div>
        <small>{pct}%</small>
        {slow && <small className="ol-slow">Slow connection? It keeps loading in the background. <button className="btn" onClick={() => location.reload()}>Reload</button></small>}
      </div>
    </div>
  );
}

function World() {
  const quality = useGame((s) => s.settings.quality);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const [lost, setLost] = useState(false);
  if (lost) return <div className="office-loading" role="alert"><p>The 3D office stopped drawing. <button className="btn" onClick={() => location.reload()}>Reload</button></p></div>;
  return (
    <>
    {!ready && <OfficeLoading />}
    <div className="canvas-wrap">
      <Canvas
        shadows={quality === 'high'}
        dpr={IS_PHONE ? [1, 1.25] : quality === 'high' ? [1, 1.75] : [1, 1.25]}
        camera={{ fov: 68, near: 0.05, far: 60, position: [-1.3, 1.62, 1.55] }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); }, { once: true })}
      >
        <Suspense fallback={null}>
          <Office />
          <RiskProps />
          <Characters />
          <Effects />
          <SceneReady onReady={onReady} />
        </Suspense>
        <Player />
        <PauseWhenCovered />
        {/* a laptop that can't hold a smooth frame rate on High drops to Low once (no shadows, ambient occlusion or multisampling) */}
        {quality === 'high' && <PerformanceMonitor flipflops={1} onDecline={() => useGame.getState().setSettings({ quality: 'low' })} />}
      </Canvas>
      <Ticker />
    </div>
    </>
  );
}

function Panels() {
  const panel = useGame((s) => s.panel);
  const arg = useGame((s) => s.panelArg);
  const close = () => useGame.getState().closePanel();
  switch (panel) {
    case 'mail': return <MailPanel />;
    case 'console': return <ConsolePanel />;
    case 'endpoint': return <EndpointPanel />;
    case 'closet': return <ClosetPanel />;
    case 'spare': return <SparePanel />;
    case 'phone': return <PhonePanel />;
    case 'talk': return <TalkPanel />;
    case 'wall': return <WallPanel />;
    case 'guide': return <GuidePanel initial={arg} onClose={close} />;
    case 'binder': return <RiskNotebookPanel />;
    case 'desktop': return <DesktopPanel />;
    default: return null;
  }
}

function Overlays() {
  const caseOpen = useGame((s) => s.caseOpen);
  const controlsOpen = useGame((s) => s.controlsOpen);
  const pauseOpen = useGame((s) => s.pauseOpen);
  const walk = useGame((s) => s.walk);
  return (
    <>
      {caseOpen && !walk && <CaseFile />}
      <Journal />
      <JournalPing />
      {controlsOpen && <ControlsList />}
      {pauseOpen && <Pause />}
    </>
  );
}

/** Tab: every usable thing as a list. The accessible route through the whole exercise without aiming. */
function ControlsList() {
  const view = useGame((s) => s.view)!;
  const close = () => useGame.getState().set({ controlsOpen: false });
  const items = allInteractables(view);
  return (
    <Sheet paper title="Everything you can use here" sub="Works without the mouse: arrow keys or Tab to move, Enter to use." onClose={close}>
      <div className="sheet-body">
        <div className="ps-rows two">
          {items.map((it) => (
            <button key={it.id} className="ps-row" disabled={!it.enabled} onClick={() => { close(); it.use(); }}>
              <b>{it.label}</b>
              <span>{!it.enabled && it.reason ? it.reason : it.verb}</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function Pause() {
  const st = useGame.getState();
  const s = useGame((x) => x.settings);
  const mode = useGame((x) => x.mode);
  const close = () => st.set({ pauseOpen: false });
  return (
    <Sheet paper size="narrow" title="Paused" sub={mode === 'coop' ? 'The shared clock keeps running in a two-player room.' : 'The clock is stopped.'} onClose={close}>
      <div className="sheet-body ps-pause">
        <div className="ps-checks">
          <MuteToggle />
          <label className="check"><input type="checkbox" checked={s.captions} onChange={(e) => st.setSettings({ captions: e.target.checked })} /><span>Dialogue box and captions</span></label>
          <label className="check"><input type="checkbox" checked={s.reducedMotion} onChange={(e) => st.setSettings({ reducedMotion: e.target.checked })} /><span>Reduce motion (instant text, no camera moves)</span></label>
        </div>
        <label className="ps-range"><span>Text size <b>{Math.round(s.textScale * 100)}%</b></span><input type="range" min={0.9} max={1.4} step={0.05} value={s.textScale} onChange={(e) => st.setSettings({ textScale: Number(e.target.value) })} /></label>
        <section className="sr-open">
          <h4>More settings</h4>
          <div className="ps-checks">
            <label className="check"><input type="checkbox" checked={s.clean} onChange={(e) => st.setSettings({ clean: e.target.checked })} /><span>Clean image (no film grain or vignette)</span></label>
            <label className="check"><input type="checkbox" checked={s.quality === 'low'} onChange={(e) => st.setSettings({ quality: e.target.checked ? 'low' : 'high' })} /><span>Low graphics for older laptops</span></label>
          </div>
          <label className="ps-range"><span>Mouse sensitivity <b>{s.sensitivity.toFixed(1)}</b></span><input type="range" min={0.3} max={2} step={0.1} value={s.sensitivity} onChange={(e) => st.setSettings({ sensitivity: Number(e.target.value) })} /></label>
        </section>
        <section className="sr-open ps-keys">
          <h4>Keys</h4>
          <dl>
            <div><dt><kbd>1</kbd>–<kbd>5</kbd></dt><dd>Switch view</dd></div>
            <div><dt>Click</dt><dd>Use</dd></div>
            <div><dt>Drag</dt><dd>Look</dd></div>
            <div><dt><kbd>Tab</kbd></dt><dd>List of everything you can use</dd></div>
            <div><dt><kbd>C</kbd></dt><dd>Case file</dd></div>
            <div><dt><kbd>G</kbd></dt><dd>Field guide</dd></div>
            <div><dt><kbd>N</kbd></dt><dd>Notebook</dd></div>
            <div><dt><kbd>H</kbd></dt><dd>Hint</dd></div>
            <div><dt><kbd>Space</kbd></dt><dd>Next line</dd></div>
          </dl>
        </section>
      </div>
      <footer className="ps-foot">
        <button className="btn ghost" onClick={() => { resetVoices(); st.set({ pauseOpen: false, screen: 'title', walk: false, walkDone: false, view: undefined, local: undefined, panel: undefined }); if (mode === 'coop') location.reload(); }}>Quit to title</button>
        <button className="btn primary" onClick={close}>Resume</button>
      </footer>
    </Sheet>
  );
}

function MuteToggle() {
  const [m, setM] = useState(() => localStorage.getItem('signal-room:muted') === '1');
  return <label className="check"><input type="checkbox" checked={m} onChange={(e) => { setM(e.target.checked); setMuted(e.target.checked); localStorage.setItem('signal-room:muted', e.target.checked ? '1' : '0'); }} /><span>Mute sound</span></label>;
}

/** Intro cards, the 16:42 handover, and the Risk Walk brief. The clock waits while they are up. */
function StoryLayer() {
  const story = useGame((s) => s.story);
  const mode = useGame((s) => s.mode);
  const stage = useGame((s) => s.view?.stage);
  const hands = useGame((s) => s.view?.tutorial.steps === 'hands');
  const prev = useRef(stage);
  useEffect(() => {
    if (prev.current === 'stage1' && stage === 'stage2') { if (useGame.getState().view?.stage1.reported) markLesson(1); if (mode !== 'coop') useGame.getState().set({ story: 'handover' }); }
    prev.current = stage;
  }, [stage, mode]);
  const done = () => useGame.getState().set({ story: undefined });
  if (!story) return null;
  const S = STORIES[mode === 'solo' ? 'solo' : 'coop'];
  // hands-on lessons open with Marcus on the phone, laying out the shift before anything else
  if (story === 'intro' && mode === 'solo' && hands) return <MarcusBriefing onDone={done} />;
  if (story === 'intro') return <StoryCards cards={S.intro} onDone={done} />;
  if (story === 'handover') return <StoryCards cards={[S.handover]} onDone={done} />;
  const w = RISK_WALK_INTRO;
  return (
    <StoryCards
      cards={[
        { kicker: `${w.time} · ${w.place}`, title: w.title, body: `${w.lines[0]} ${w.lines[1]}` },
        { kicker: `From ${w.from}`, title: 'How the notebook works', body: `${w.lines[2]} ${w.lines[3]}` },
        { kicker: 'How to play', title: 'Pick a view, look, examine', body: `Switch views with the buttons at the bottom or keys 1 to 5. Click anything that catches your eye to examine it. N opens your notebook. Stuck? Press H and the next thing to check glows. ${w.signoff}` },
      ]}
      onDone={done}
    />
  );
}

function Keys() {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const st = useGame.getState();
      if (st.story) return;
      const modal = !!st.panel || st.caseOpen || st.journalOpen || st.controlsOpen || st.pauseOpen;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (document.pointerLockElement) document.exitPointerLock();
        st.set({ controlsOpen: !st.controlsOpen });
        return;
      }
      if (e.code === 'Escape') {
        if (st.controlsOpen) return st.set({ controlsOpen: false });
        if (st.caseOpen) return st.set({ caseOpen: false });
        if (st.journalOpen) return st.set({ journalOpen: false });
        if (!st.panel && !document.pointerLockElement) st.set({ pauseOpen: !st.pauseOpen });
        return;
      }
      if (e.code === 'KeyJ' && st.screen === 'game' && st.view) { if (document.pointerLockElement) document.exitPointerLock(); return st.set({ journalOpen: !st.journalOpen }); }
      if (modal && e.code !== 'KeyC') return;
      if (e.code === 'KeyC' && !st.walk && !st.panel) { if (document.pointerLockElement) document.exitPointerLock(); st.set({ caseOpen: !st.caseOpen }); }
      if (e.code === 'KeyG') st.openPanel('', 'guide', 'policy');
      if (e.code === 'KeyN') st.openPanel('', 'binder', 'notebook');
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return null;
}
