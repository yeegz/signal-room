import '../record.css';
import { useState, type ReactNode } from 'react';
import type { Debrief as D, ScoreLine } from '@shared/types';
import { STORIES } from '@shared/scenario/stories';
import { fmt } from '@shared/time';
import { useView } from './common';
import { useGame } from '../store';
import { net } from '../net';
import { RiskRegisterSection } from './RiskNotebook';
import { NextLessonButton, BackToProgram } from './NextUp';
import { ResultsFlow, type Check, type Fix } from './results/ResultsFlow';
import { decisionsOf } from './results/decisions';
import { endingOf } from './results/endings';
import { buildReport, reportPages } from './results/IncidentReport';
import { learnedRules } from './lessonRules';

/** The guided desk's checks, in plain words, with the fact that answers each one. */
const CHECKS: Record<string, { label: string; fact: string }> = {
  'spot.report': { label: 'A report is a lead to check, not proof', fact: 'A report is what a person saw. Treat it as **a lead to check**; only the PC\'s own security record can say whether a file ran.' },
  'spot.legit': { label: 'The genuine payroll reminder was not a scam', fact: '**Not every payroll email is a scam.** Real address, no attachment or link, sender check passed.' },
  'trace.vpn': { label: "Daniel's Singapore sign-in was the company VPN", fact: '**An alert is a question, not an answer.** The location was the company VPN exit, on his own devices.' },
  'spot.mail': { label: 'Delivered is not the same as opened', fact: '**Delivered only means it arrived.** Opening it is a separate step, and the file running is another.' },
  'identify.who': { label: 'Who opened the scam email', fact: 'The person whose **file vanished after they opened it**. Hear from everyone before you name anyone.' },
  'identify.where': { label: 'Where the problem came from', fact: 'The lookalike **payroll email with the ZIP file**. Stick to what people told you.' },
  'trace.tag': { label: 'Matching the PC to its ID sticker', fact: 'Tags on one floor **look alike**. Check the digits one by one before you look one up.' },
  'pin.chain': { label: 'The two records that show how it started', fact: 'The **mail delivery record** (it arrived) and **the PC\'s security record** (what happened on the PC).' },
  'respond.blocked': { label: 'A blocked file needs no cut-off', fact: 'Nothing ran, so **there is nothing to cut off**. Record it and let the person keep working.' },
  'respond.ran': { label: 'Evidence first, then the smallest cut', fact: '**Save the PC\'s evidence, then cut only its port.** A restart wipes what is in memory.' },
  'acct.callback': { label: 'Checking a sign-in with a trusted number', fact: 'Call **a number you already trust**, like the staff directory. Never one from the message.' },
  'acct.lockout': { label: 'Locking the attacker out', fact: '**Sign out every session, remove their phone, reset the password.** One step alone is not enough.' },
  'mail.purge': { label: 'Removing the email from every inbox', fact: 'It is **still one click away** for everyone else. Remove it from all the inboxes.' },
  'close.what': { label: 'Saying what really happened', fact: 'Read the PC record: did the file **run or get blocked**? Even a blocked file is a real incident to record.' },
};

type Rating = { score: number; grade: string };

/** One line on why a rating landed where it did, read from the score lines. */
function why(lines: ScoreLine[], kind: 'checks' | 'costs'): string {
  const lost = lines.filter((l) => l.points < 0).sort((a, b) => a.points - b.points);
  if (kind === 'costs') {
    if (!lost.length) return 'The office kept working: no avoidable disruption.';
    return `Cost to the office: ${lost[0].label}${lost.length > 1 ? `, plus ${lost.length - 1} more` : ''}.`;
  }
  const checks = lines.filter((l) => l.max > 0);
  const met = checks.filter((l) => l.points >= l.max).length;
  const missed = checks.filter((l) => l.points < l.max).sort((a, b) => a.points / a.max - b.points / b.max);
  if (lost.length) return `${met} of ${checks.length} checks met. Lost marks: ${lost[0].label}.`;
  if (!missed.length) return `All ${checks.length} checks met.`;
  return `${met} of ${checks.length} checks met. Missed: ${missed[0].label}.`;
}

const tone = (g: string) => (g === 'Strong' ? 'strong' : g === 'Sound' ? 'sound' : g === 'Partial' ? 'partial' : 'weak');

function SkillRow({ name, plain, r, line, i, off }: { name: string; plain: string; r: Rating; line: string; i: number; off?: boolean }) {
  return (
    <li className={`rec-skill ${off ? 'off' : tone(r.grade)}`} style={{ ['--i' as string]: i, ['--v' as string]: off ? 0 : r.score / 100 }}>
      <div className="rec-skill-name"><b>{name}</b><span>{plain}</span></div>
      <div className="rec-skill-mark">
        <span className="rec-word">{off ? 'Not rated' : r.grade}</span>
        <span className="rec-bar" aria-hidden><i /><em style={{ left: '40%' }} /><em style={{ left: '65%' }} /><em style={{ left: '85%' }} /></span>
        {!off && <span className="rec-num">{r.score}<small>/100</small></span>}
      </div>
      <p className="rec-why">{line}</p>
    </li>
  );
}

function Lines({ lines }: { lines: ScoreLine[] }) {
  return (
    <div className="lines">
      {lines.map((l, i) => (
        <div className="l" key={i}>
          <span>{l.label}</span>
          <span className={l.points < 0 ? 'amber' : l.max && l.points === l.max ? 'good' : ''}>{l.points > 0 && l.max === 0 ? '+' : ''}{l.points}{l.max ? ` / ${l.max}` : ''}</span>
          {l.note && <span className="note">{l.note}</span>}
        </div>
      ))}
    </div>
  );
}

function Fold({ title, meta, children }: { title: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <details className="rec-fold">
      <summary><span>{title}</span>{meta !== undefined && <span className="rec-fold-meta">{meta}</span>}</summary>
      <div className="rec-fold-body">{children}</div>
    </details>
  );
}

/** A short, stable ID for this run's record, built from what happened in it. */
function recordId(d: D, difficulty: number, clock: number): string {
  const src = [d.variant, difficulty, clock, d.employee.score, d.response.investigation.score, d.response.containment.score, d.response.continuity.score, d.timeline.length].join('|');
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `SR-${d.variant}${difficulty}-${(h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7)}`;
}

export function Debrief() {
  const v = useView();
  const d = v.debrief as D;
  const st = useGame.getState();
  const mode = useGame((s) => s.mode);
  const lobby = useGame((s) => s.lobby);
  const me = useGame((s) => s.me);
  const story = STORIES[v.mode];
  const good = d.response.containment.score >= 65 && d.response.continuity.score >= 65 && d.response.investigation.score >= 55;
  const exportRecord = () => {
    const rec = {
      tool: 'Signal Room', exercise: 'Payroll Friday', story: story.title, mode: v.mode, variant: d.variant, difficulty: v.difficulty, completedAt: new Date().toISOString(),
      scores: { employeeReporting: d.employee.score, investigation: d.response.investigation.score, containment: d.response.containment.score, continuity: d.response.continuity.score },
      didWell: d.didWell, improvement: d.improvement,
      note: 'Records completion of a fictional exercise. It is not a certification or a measure of real-world performance.',
    };
    const blob = new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `signal-room-record-${d.variant}.json`; a.click();
  };

  const [date] = useState(() => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }));
  const skipped = d.employee.lines.length === 1 && d.employee.lines[0].label === 'First-day stage skipped';
  const coop = v.mode === 'coop';
  const learner = coop ? (v.role === 'employee' ? 'New staff member, with an IT partner' : 'IT security trainee, with a staff partner') : skipped ? 'IT security trainee' : 'New staff member, then IT security trainee';
  const lesson = coop ? `${story.title}: report and respond as a pair` : skipped ? `Lesson ${st.lessonN === 1 ? 1 : 2} · ${st.lessonN === 1 ? 'Who opened the scam email?' : 'Respond to the incident'}` : 'Lessons 1 and 2 · Report a scam email, then respond';
  const outcome = d.truthTitle.replace(/^Variant [AB]:\s*/, '');
  const found = d.clues.filter((c) => c.foundAt !== undefined).length;
  const strengths = d.didWell.length
    ? d.didWell
    : [d.employee.lines, d.response.investigation.lines, d.response.containment.lines].flat().filter((l) => l.max > 0 && l.points >= l.max).slice(0, 3).map((l) => `${l.label}.`);
  const timeline = d.timeline;
  const runId = recordId(d, v.difficulty, v.clock);

  const record = (
    <div className="rec-folds">
          <Fold title="What really happened"><ul className="rec-ul">{d.truth.map((x) => <li key={x}>{x}</li>)}</ul><p className="small muted">Still uncertain, even now: {d.uncertain.join(' ')}</p></Fold>
          <Fold title="The clues that mattered" meta={`${found} of ${d.clues.length} found`}>
            <ul className="rec-rows">
              {d.clues.map((c) => (
                <li key={c.id}>
                  <span><b>{c.title}</b><span className="muted small">{c.why}</span></span>
                  {c.foundAt !== undefined ? <span className="badge sup">Found <span className="mono">{fmt(c.foundAt, false)}</span>{c.pinned ? ', pinned' : ''}</span> : <span className="badge uns">Missed</span>}
                </li>
              ))}
            </ul>
          </Fold>
          <Fold title="What you concluded, checked against the records" meta={`${d.established.filter((e) => e.status === 'supported').length} backed by a record`}>
            <ul className="rec-rows">
              {d.established.map((e, i) => (
                <li key={i}>
                  <span><b>{e.claim}</b><span className="muted small">{e.basis}</span></span>
                  <span className={`badge ${e.status === 'supported' ? 'sup' : e.status === 'unsupported' ? 'uns' : ''}`}>{e.status === 'supported' ? 'Backed by a record' : e.status === 'unsupported' ? 'No record shows this' : 'Not settled'}</span>
                </li>
              ))}
            </ul>
          </Fold>
          <Fold title="How your ratings were worked out">
            <p className="small muted">Reporting and response are rated separately on purpose: a careful employee and a careful responder are different skills.</p>
            <div className="rec-breakdown">
              <div><h4>Reporting</h4><Lines lines={d.employee.lines} /></div>
              <div><h4>Investigation</h4><Lines lines={d.response.investigation.lines} /></div>
              <div><h4>Containment</h4><Lines lines={d.response.containment.lines} /></div>
              <div><h4>Business continuity</h4><Lines lines={d.response.continuity.lines} /><p className="small muted">{d.resumed}</p></div>
            </div>
          </Fold>
          <Fold title="Case timeline" meta={`${timeline.length} entries`}>
            <div className="timeline" style={{ maxHeight: 320, overflow: 'auto' }}>
              {timeline.map((h) => <div key={h.seq} className={`e ${h.disruption ? 'dis' : ''}`}><span className="s">{fmt(h.at, false)}</span><span>{h.stamp && <span className="badge est" style={{ marginRight: 6 }}>{h.stamp}</span>}{h.text}</span></div>)}
            </div>
          </Fold>
          <Fold title="Around the office"><RiskRegisterSection /></Fold>
      <Fold title="Download"><p className="small muted">A JSON copy of this run for your own records. It shows completion of a fictional exercise, not a certification.</p><button className="btn" onClick={exportRecord}>Download training record</button></Fold>
    </div>
  );

  if (!coop) {
    const checks: Check[] = (v.answers ?? []).filter((a) => CHECKS[a.id]).map((a) => ({ id: a.id, label: CHECKS[a.id].label, ok: a.ok }));
    const fixes: Fix[] = (v.answers ?? []).filter((a) => !a.ok && !a.solved && CHECKS[a.id]).map((a) => ({ title: CHECKS[a.id].label, text: CHECKS[a.id].fact }));
    const missedClues = d.clues.filter((c) => c.foundAt === undefined).slice(0, 3).map((c) => ({ title: `Missed clue: ${c.title}`, text: c.why }));
    return (
      <ResultsFlow
        lesson={st.lessonN === 1 ? 1 : 2} runId={runId} kicker={`${lesson} · closed at ${fmt(v.clock, false)}`}
        ending={endingOf(v)}
        decisions={decisionsOf(v)}
        endingActions={<>
          {st.checkpoints.some((c) => c.step === 'respond' || c.step === 'h-bag') && <button className="rs-rewind" onClick={() => { if (!st.rewind('h-bag')) st.rewind('respond'); }}><svg viewBox="0 0 20 20" aria-hidden><path d="M4 10a6 6 0 1 0 1.8-4.3M4 3.6v3.2h3.2" /></svg>Rewind to before you responded<span>Keep what you found, choose the response again</span></button>}
          {st.checkpoints.some((c) => c.step === 'spot' || c.step === 'h-meet') && <button className="rs-rewind ghost" onClick={() => { if (!st.rewind('h-meet')) st.rewind('spot'); }}>Start the case again<span>Same email, same people</span></button>}
        </>}
        outcome={story.ending[d.variant][good ? 'good' : 'mixed'].replace(/\{who\}/g, v.subjectInfo.first)} outcomeSub={d.variant === 'B' ? `What really happened: the file ran on ${v.subjectInfo.first}'s PC and an attacker used their account.` : `What really happened: the file was blocked before it could run.`}
        parts={[
          ...(skipped ? [] : [{ label: 'Reporting', plain: 'Spotting and reporting the email', score: d.employee.score, share: 1, theme: 'Spot', why: why(d.employee.lines, 'checks') }]),
          { label: 'Investigation', plain: 'Reading the evidence', score: d.response.investigation.score, share: 1, theme: 'Understand', why: why(d.response.investigation.lines, 'checks') },
          { label: 'Containment', plain: 'Stopping the attack', score: d.response.containment.score, share: 1, theme: 'Respond', why: why(d.response.containment.lines, 'checks') },
          { label: 'Keeping work going', plain: 'Keeping the office working', score: d.response.continuity.score, share: 1, theme: 'Respond', why: why(d.response.continuity.lines, 'costs') },
        ]}
        checks={checks} learned={learnedRules(v.answers ?? [])}
        well={strengths} change={d.improvement} fixes={[...fixes, ...missedClues]}
        actions={<>
          <NextLessonButton after={st.lessonN === 1 ? 1 : 2} />
          <button className="btn" onClick={() => st.replayOther()}>Try again<span className="sub">Same opening, the other outcome</span></button>
          <BackToProgram />
        </>}
        report={reportPages(buildReport(v, d, date), v, d.variant)}
        record={record}
      />
    );
  }

  return (
    <div className="rec-screen">
      <article className="rec" aria-label="Training record">
        <header className="rec-head">
          <svg className="rec-seal" viewBox="0 0 64 64" aria-hidden>
            <path className="ring" d="M32 4l6 4.2 7.2-.6 3.4 6.4 6.6 3-.4 7.2L59 30l-3.2 6.5 1.4 7.1-6 4-1.6 7-7.2 1-4.8 5.4L32 58l-6.6 3-4.8-5.4-7.2-1-1.6-7-6-4 1.4-7.1L4 30l4.2-5.8-.4-7.2 6.6-3 3.4-6.4 7.2.6z" />
            <path className="wave" pathLength={1} d="M14 33h9l4-9 6 17 4-12 3 4h10" />
          </svg>
          <div className="rec-head-main">
            <span className="rec-kind">Signal Room · Training record</span>
            <dl className="rec-meta">
              <div><dt>Learner</dt><dd>{learner}</dd></div>
              <div><dt>Lesson</dt><dd>{lesson}</dd></div>
              <div><dt>Date</dt><dd>{date}</dd></div>
              <div><dt>Record</dt><dd className="mono">{recordId(d, v.difficulty, v.clock)}</dd></div>
            </dl>
          </div>
        </header>

        <section className="rec-outcome">
          <p className="rec-case">Case closed at <span className="mono">{fmt(v.clock, false)}</span> · {outcome}</p>
          <h1>{story.ending[d.variant][good ? 'good' : 'mixed'].replace(/\{who\}/g, v.subjectInfo.first)}</h1>
        </section>

        <ol className="rec-skills" aria-label="Skills">
          <SkillRow i={0} name="Reporting" plain="Spotting and reporting the email" r={d.employee} off={skipped}
            line={skipped ? 'You played the IT trainee. What the staff did was part of the case.' : `${d.employee.summary} ${why(d.employee.lines, 'checks')}`} />
          <SkillRow i={1} name="Investigation" plain="Reading the evidence" r={d.response.investigation} line={why(d.response.investigation.lines, 'checks')} />
          <SkillRow i={2} name="Containment" plain="Stopping the attack" r={d.response.containment} line={why(d.response.containment.lines, 'checks')} />
          <SkillRow i={3} name="Business continuity" plain="Keeping the office working" r={d.response.continuity} line={why(d.response.continuity.lines, 'costs')} />
        </ol>

        <div className="rec-lessons">
          <section className="rec-well">
            <h2>What you did well</h2>
            {strengths.length ? <ul>{strengths.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted">Nothing stood out this time. A replay will give you more to build on.</p>}
          </section>
          <section className="rec-change">
            <h2>One thing to do differently at work</h2>
            <ul><li>{d.improvement}</li></ul>
          </section>
        </div>

        {record}

        <footer className="rec-foot">
          <p className="rec-note">This record shows completion of a training exercise, not a certification. The office, people and logs are fictional, and the ratings describe this run only.</p>
          <div className="row">
            {mode !== 'coop' && <NextLessonButton after={2} />}
            {mode !== 'coop' && <button className="btn" onClick={() => st.replayOther()}>Replay with different evidence<span className="sub">Same opening, the other outcome</span></button>}
            {mode === 'coop' && lobby && me && lobby.players.find((p) => p.name === me.name)?.host && (
              <>
                <button className="btn primary" onClick={() => net.start(false)}>Next round<span className="sub">The evidence changes</span></button>
                <button className="btn" onClick={() => net.swap()}>Swap roles</button>
              </>
            )}
            <BackToProgram />
          </div>
        </footer>
      </article>
    </div>
  );
}
