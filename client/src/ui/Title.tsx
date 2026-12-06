import '../program.css';
import { useEffect, useState } from 'react';
import { STORIES, ROLE_CARDS } from '@shared/scenario/stories';
import { DIFFICULTY } from '@shared/engine';
import type { Difficulty } from '@shared/types';
import { useGame } from '../store';
import { net } from '../net';
import { initAudio } from '../audio';
import { loadRuns, lessonsDone, resetLessons } from '../lib/progress';
import { bestFor } from '../lib/attempts';
import { DAYS, LESSONS, kicker, lessonsOf, startLesson, weekState, type Lesson } from '../lessons';
import { WeekComplete } from './NextUp';
import { Rich } from './common';

/** A judge or kiosk laptop: ?fresh in the URL, or localStorage 'signal-room:table' = '1'. */
const tableMode = () => {
  try { return new URLSearchParams(location.search).has('fresh') || localStorage.getItem('signal-room:table') === '1'; } catch { return false; }
};
// Once per page load, a table laptop starts the week from Lesson 1 for the next person.
let freshApplied = false;
function applyFreshOnce() {
  if (freshApplied) return;
  freshApplied = true;
  if (tableMode()) resetLessons();
}

const Tick = ({ s = 16 }: { s?: number }) => <svg viewBox="0 0 16 16" width={s} height={s} aria-hidden><path d="m3.4 8.4 3 3 6.2-6.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Arrow = () => <svg className="sr-arrow" viewBox="0 0 24 24" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Each day of the week has its own colour, taken from its theme: marigold phishing mail, jade office,
 *  brick-red account attacks, steel-teal systems. `c` tints surfaces and keys; `btn`/`on` make a readable button. */
const DAY_HUE: Record<number, { c: string; btn: string; on: string }> = {
  1: { c: '#e8a93a', btn: '#e8a93a', on: '#1d2630' },
  2: { c: '#2fa37d', btn: '#1f8a6a', on: '#ffffff' },
  3: { c: '#e06a4e', btn: '#c4503a', on: '#ffffff' },
  4: { c: '#3e9bb0', btn: '#2b7f93', on: '#ffffff' },
};
const hueVars = (day: number) => {
  const h = DAY_HUE[day] ?? DAY_HUE[1];
  return { ['--c' as string]: h.c, ['--c-btn' as string]: h.btn, ['--c-on' as string]: h.on };
};
/** The first clause of "You will practise…": one tight line for the hero. */
const firstClause = (s: string) => s.split(/,\s|;\s/)[0].replace(/\.$/, '');

export function Title() {
  const [diff, setDiff] = useState<Difficulty>(() => (Number(localStorage.getItem('signal-room:diff')) as Difficulty) || 2);
  const [more, setMore] = useState(false);
  const [done, setDone] = useState(() => { applyFreshOnce(); return lessonsDone(); });
  const w = weekState(done);
  const st = useGame.getState();
  const runs = loadRuns();
  const pick = (d: Difficulty) => { setDiff(d); localStorage.setItem('signal-room:diff', String(d)); };
  const variantFor = () => (diff >= 5 ? (Math.random() < 0.5 ? 'A' : 'B') : runs.length % 2 === 0 ? 'B' : 'A');
  const minLeft = LESSONS.filter((l) => !done.includes(l.n)).reduce((a, l) => a + l.min, 0);
  return (
    <div className="title program-screen wk-desk">
      <div className="title-inner program week">
        <header className="wk-top">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="44" height="44" alt="" aria-hidden />
            <div><h1>Signal Room</h1><p className="sub">On-call security training for IT trainees at Merbau University</p></div>
          </div>
          <div className="wk-progress" role="img" aria-label={w.complete ? `Week complete: ${w.total} of ${w.total} lessons done` : `Day ${w.day} of ${DAYS.length}: ${w.doneCount} of ${w.total} lessons done, about ${minLeft} minutes left`}>
            <div className="wk-prog-text">
              <b>{w.complete ? 'Week complete' : <>Day {w.day} <span>of {DAYS.length}</span></>}</b>
              <span>{w.doneCount} of {w.total} lessons{w.complete ? '' : ` · about ${minLeft} min left`}</span>
            </div>
            <div className="wk-bar" aria-hidden>
              {DAYS.map((d) => (
                <span key={d.n} className="wk-bar-day" style={hueVars(d.n)}>
                  {lessonsOf(d.n).map((l) => <i key={l.n} style={{ ['--i' as string]: l.n }} className={done.includes(l.n) ? 'done' : l.n === w.next?.n ? 'next' : ''} />)}
                </span>
              ))}
            </div>
          </div>
        </header>

        <div className="wk-layout">
          <div className="wk-lead">
            {w.next ? <UpNext l={w.next} fresh={w.doneCount === 0} /> : <WeekComplete />}
            {w.doneCount > 0 && <button className="wk-soft wk-again" onClick={() => { resetLessons(); setDone([]); }}>Start the week again</button>}
          </div>

          <ol className="wk-path" aria-label="The training week">
            {DAYS.map((d) => {
              const ls = lessonsOf(d.n);
              const dDone = ls.filter((l) => done.includes(l.n)).length;
              const today = !w.complete && d.n === w.day;
              const all = dDone === ls.length;
              const ahead = !all && !today && dDone === 0;
              return (
                <li key={d.n} className={`wk-ch ${today ? 'today' : ''} ${all ? 'done' : ''} ${ahead ? 'ahead' : ''}`} style={{ ...hueVars(d.n), ['--i' as string]: d.n }} aria-label={`Day ${d.n}, ${d.theme}`}>
                  <div className="wk-ch-head">
                    <span className="wk-tab">{all ? <Tick s={13} /> : null}Day {d.n}</span>
                    <h2>{d.theme}</h2>
                    <span className="wk-ch-state">{all ? 'Done' : today ? 'Today' : `${ls.reduce((a, l) => a + l.min, 0)} min`}</span>
                  </div>
                  <ol className="wk-nodes">
                    {ls.map((l) => {
                      const isDone = done.includes(l.n);
                      const isNext = l.n === w.next?.n;
                      const best = isDone ? bestFor(l.n) : undefined;
                      const state = isDone ? 'done' : isNext ? 'next' : 'later';
                      return (
                        <li key={l.n} style={{ ['--n' as string]: l.n }}>
                          <button className={`wk-node ${state}`} onClick={() => startLesson(l.n)} aria-label={`${kicker(l)}: ${l.title}${isDone ? `, done${best !== undefined ? `, best score ${best}` : ''}` : isNext ? ', up next' : ''}`}>
                            <span className="wk-disc" aria-hidden><span className="wk-disc-face">{isDone ? <Tick s={20} /> : l.n}</span></span>
                            <span className="wk-node-body">
                              <span className="wk-t">{l.title}</span>
                              <span className="wk-meta">{l.role} · {l.min} min</span>
                            </span>
                            <span className="wk-state" aria-hidden>
                              {isNext ? <span className="wk-next-chip">Up next</span> : best !== undefined ? <span className="wk-best"><small>Best</small> <b>{best}</b></span> : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </li>
              );
            })}
          </ol>
        </div>

        <footer className="wk-foot">
          <div className="wk-foot-actions">
            <button className="wk-soft" onClick={() => { initAudio(); st.set({ screen: 'lab', labLesson: undefined }); }}>Risk Lab sandbox: build your own scenario</button>
            <button className="wk-soft" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fewer options' : 'Difficulty, and notes for trainers'}</button>
          </div>
          <p className="wk-foot-note">Swipe or drag to look · click anything to use it · <kbd>H</kbd> for a hint at any time</p>
        </footer>

        {more && (
          <div className="grid2 wk-more">
            <div className="card">
              <b>Difficulty</b>
              <div className="diff">
                {([1, 2, 3, 4, 5] as Difficulty[]).map((d) => (
                  <button key={d} className={diff === d ? 'on' : ''} aria-pressed={diff === d} onClick={() => pick(d)}><b>{d} · {DIFFICULTY[d].name}</b><span>{DIFFICULTY[d].blurb}</span></button>
                ))}
              </div>
            </div>
            <div className="card">
              <b>For trainers and IT teams</b>
              <ul className="small" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
                <li>Built for onboarding IT trainees: you play the person on call, find out what staff did from the evidence, respond by hand, and write the incident ticket.</li>
                <li>Seven kinds of risk across four days: phishing, office and physical risks, MFA push-bombing, helpdesk phone scams, fake downloads and an unpatched VPN.</li>
                <li>Every lesson is backed by public guidance (CISA, NIST SP 800-63B, NCSC, MyCERT); see the field guide in-game.</li>
                <li>Any lesson can be opened at any time; the order is a recommendation, not a lock.</li>
                <li>A training record can be downloaded after each lesson. Completing a lesson is not a certification.</li>
              </ul>
            </div>
          </div>
        )}
        <p className="small muted wk-fiction">All fictional: Merbau University, its people and its systems do not exist. Synthetic logs only; nothing touches a real system.</p>
      </div>
    </div>
  );
}

/** The one lesson the trainee should do next: a sheet of paper on the desk in its day's colour, one Start button. */
function UpNext({ l, fresh }: { l: Lesson; fresh: boolean }) {
  const d = DAYS.find((x) => x.n === l.day)!;
  return (
    <section className="wk-hero sr-paper" style={hueVars(l.day)} aria-label={fresh ? 'Start here' : 'Up next'} onClick={() => startLesson(l.n)}>
      <p className="wk-hero-k"><span className="wk-hero-chip">{fresh ? 'Start here' : 'Up next'}</span><span>{kicker(l)} · {d.theme}</span></p>
      <h2 className="wk-hero-t">{l.title}</h2>
      <p className="wk-slip">{l.threat}</p>
      <p className="wk-hero-learn">You will practise {firstClause(l.practise)}.</p>
      <div className="wk-hero-foot">
        <span className="wk-hero-meta"><span>{l.role}</span><span>{l.min} min</span></span>
        <button className="sr-press wk-go" onClick={(e) => { e.stopPropagation(); startLesson(l.n); }} autoFocus>{fresh ? 'Start the week' : 'Start lesson'}<Arrow /></button>
      </div>
    </section>
  );
}


export function Lobby() {
  const lobby = useGame((s) => s.lobby);
  const me = useGame((s) => s.me);
  const [guided, setGuided] = useState(true);
  if (!lobby) return <div className="title"><div className="title-inner"><p>Connecting…</p></div></div>;
  const host = lobby.players.find((p) => p.name === me?.name)?.host;
  const active = lobby.players.filter((p) => !p.spectator);
  return (
    <div className="title">
      <div className="title-inner" style={{ maxWidth: 900 }}>
        <span className="teal" style={{ fontWeight: 700 }}>{STORIES.coop.title} · room</span>
        <h1 style={{ fontSize: '3em', fontFamily: 'var(--mono)', letterSpacing: '.12em' }}>{lobby.code}</h1>
        <p className="lede">Share this code with your partner. Sit where you can talk, but not see each other's screen.</p>
        <div className="grid2">
          {(['employee', 'trainee'] as const).map((r) => {
            const p = active.find((x) => x.role === r);
            return (
              <div className="card" key={r}>
                <b>{ROLE_CARDS[r].title}</b>
                <p className={p ? (p.connected ? 'good' : 'amber') : 'muted'}>{p ? `${p.name}${p.name === me?.name ? ' (you)' : ''}${p.connected ? '' : ' · reconnecting'}` : 'Waiting for a player…'}</p>
                <p className="small muted">Can</p><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{ROLE_CARDS[r].can.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="small muted">Cannot</p><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{ROLE_CARDS[r].cannot.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            );
          })}
        </div>
        <div className="card coach"><b>The contract</b><p>Neither of you can solve this alone. Say what you see. Ask before you act. Agree on what the evidence supports.</p></div>
        {host ? (
          <div className="row">
            <label className="check" style={{ width: 'auto' }}><input type="checkbox" checked={guided} onChange={(e) => setGuided(e.target.checked)} /><span>Guided first round</span></label>
            <button className="btn" onClick={() => net.swap()}>Swap roles</button>
            <button className="btn primary" disabled={active.length < 2} onClick={() => net.start(guided)}>Start the shift</button>
          </div>
        ) : <p className="muted">Waiting for the host to start.</p>}
        <button className="btn ghost" onClick={() => { location.reload(); }}>Leave</button>
      </div>
    </div>
  );
}

/** Story cards before a mode begins and at the handover. */
export function StoryCards({ cards, onDone }: { cards: Array<{ kicker: string; title: string; body: string }>; onDone: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && (e.target as HTMLElement)?.closest?.('.sc-skip')) return; // let a focused Skip do its own job
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); i + 1 < cards.length ? setI(i + 1) : onDone(); }
      if (e.code === 'Escape') { e.stopPropagation(); onDone(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [i, cards.length, onDone]);
  const c = cards[i];
  const next = () => (i + 1 < cards.length ? setI(i + 1) : onDone());
  const many = cards.length > 1;
  return (
    <div className="story sr-story" onClick={next}>
      <article className="storycard sr-paper" key={i} role="dialog" aria-modal="true" aria-label={c.title}>
        {many && (
          <div className="sc-top">
            <div className="sc-bar" aria-hidden>{cards.map((_, j) => <i key={j} className={j < i ? 'done' : j === i ? 'now' : ''} />)}</div>
            <span className="sc-count">{i + 1} of {cards.length}</span>
          </div>
        )}
        <div className="sc-stage">
          <p className="sc-kicker">{c.kicker}</p>
          <h2>{c.title}</h2>
          <p className="sc-body"><Rich text={c.body} /></p>
        </div>
        <footer className="sc-foot">
          {many ? <button className="sc-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>Skip intro</button> : <span />}
          <button className="sr-press" autoFocus onClick={(e) => { e.stopPropagation(); next(); }}>{i + 1 < cards.length ? 'Next' : 'Begin'} <kbd>Space</kbd></button>
        </footer>
      </article>
    </div>
  );
}
