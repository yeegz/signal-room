// End-screen hand-offs for the training week: one "Next" button, one way back, and the week-complete card.
import '../program.css';
import { LESSONS, kicker, lessonAfter, startLesson, toProgram, weekState, TOTAL_MIN } from '../lessons';
import { lessonsDone } from '../lib/progress';

const Tick = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="m3.4 8.4 3 3 6.2-6.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The primary hand-off after lesson `after`: the next lesson in the week, or the first unfinished one after the last. */
export function NextLessonButton({ after }: { after: number }) {
  const next = lessonAfter(after) ?? weekState().next;
  if (!next) return null;
  return (
    <button className="btn primary nextup-go" onClick={() => startLesson(next.n)} autoFocus>
      Next: {kicker(next)} — {next.title}
      <span className="sub">{next.role} · about {next.min} min</span>
    </button>
  );
}

export function BackToProgram({ label = 'Back to the program', primary }: { label?: string; primary?: boolean }) {
  return <button className={`btn ${primary ? 'primary' : 'ghost'}`} onClick={toProgram} autoFocus={primary}>{label}</button>;
}

/** Shown after the last lesson (and on the title once all seven are done). */
export function WeekComplete({ compact }: { compact?: boolean }) {
  const done = lessonsDone();
  const w = weekState(done);
  return (
    <section className={`wk-complete ${compact ? 'compact' : ''}`} aria-label="Training week">
      <div className="wk-c-head">
        <h2>{w.complete ? 'Training week complete' : `${w.doneCount} of ${w.total} lessons done`}</h2>
        <p className="muted">{w.complete
          ? `Seven lessons over four days, about ${TOTAL_MIN} minutes. Phishing, the office, account attacks and malware: each practised once from start to finish.`
          : `You reached the last lesson. ${w.total - w.doneCount} still to do; they are listed below.`}</p>
      </div>
      <ol className="wk-c-list">
        {LESSONS.map((l) => {
          const ok = done.includes(l.n);
          return (
            <li key={l.n} className={ok ? 'done' : ''}>
              <span className="wk-c-mark" aria-label={ok ? 'Done' : 'Not done yet'}>{ok ? <Tick /> : l.n}</span>
              <span className="wk-c-k">{kicker(l)}</span>
              <span className="wk-c-t">{l.title}</span>
            </li>
          );
        })}
      </ol>
      <p className="small muted" style={{ margin: 0 }}>Completing the week shows you finished the exercises, not a certification. Your records stay in this browser.</p>
    </section>
  );
}
