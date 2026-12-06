import { useEffect, useMemo, useState } from 'react';
import type { ClientView } from '@shared/types';
import { fmt } from '@shared/time';
import { useGame } from '../../store';
import { useView } from '../common';

type Kind = 'inbox' | 'opened' | 'ran' | 'blocked' | 'signin' | 'typed' | 'vanished' | 'reported';
interface Frame { time: string; title: string; note: string; kind: Kind; at: string }

const STEP_MS = 1400;

/** Rebuild what happened on the subject's PC, only from records the player has already read. */
export function framesFor(v: ClientView): Frame[] | null {
  const edr = v.evidence.find((e) => e.id === 'E-EDR-01');
  if (!edr) return null;
  const lines = edr.body.lines.map((l) => l.match(/^(\d\d:\d\d:\d\d)\s+(\S+)\s+(.*)$/)).filter((m): m is RegExpMatchArray => !!m).map(([, t, k, x]) => ({ t, k, x }));
  const find = (k: string, re: RegExp) => lines.find((l) => l.k === k && re.test(l.x));
  const subj = v.subjectInfo;
  const out: Frame[] = [];
  const read = (id: string) => v.evidence.some((e) => e.id === id);
  if (read('E-MAIL-01') || read('E-REPORT-01') || (v.subject === 'rin' && v.stage1.lureSeenAt !== undefined)) {
    out.push({ time: '16:31:04', at: '16:31:04', kind: 'inbox', title: 'The scam email arrives', note: 'From merbau-payrol1.example, a lookalike of merbau.example.' });
  }
  const written = find('FILE', /written to Downloads/);
  if (written) out.push({ time: written.t, at: written.t, kind: 'opened', title: `${subj.first} opens the attachment`, note: 'Dec_Payroll_Update.js is saved to Downloads.' });
  const blocked = find('POLICY', /BLOCKED/);
  const ran = find('PROCESS', /RAN/);
  if (blocked) out.push({ time: blocked.t, at: blocked.t, kind: 'blocked', title: 'Blocked before launch', note: 'Endpoint protection stops the script. Nothing runs.' });
  if (ran) out.push({ time: ran.t, at: ran.t, kind: 'ran', title: 'The script runs', note: 'wscript.exe starts it. The policy was set to watch, not block.' });
  const win = find('PROCESS', /msedge.*--app=/);
  if (win) out.push({ time: win.t, at: win.t, kind: 'signin', title: 'A sign-in window appears', note: 'It asks to "re-verify". The address is merbau-sso.payrol1.example.' });
  const typed = (v.subject === 'rin' && v.stage1.typedPassword) || v.evidence.some((e) => e.body.lines.some((l) => /typed (my|their|her|his) password/i.test(l)));
  if (typed) out.push({ time: win ? `~${win.t}` : '~16:39', at: win ? `after ${win.t}` : 'after 16:39', kind: 'typed', title: 'The password is typed in', note: `From ${subj.first}'s own account of it, not the agent.` });
  const gone = find('QUARANTINE', /.*/) ?? find('FILE', /deleted/);
  if (gone) out.push({ time: gone.t, at: gone.t, kind: 'vanished', title: 'The file vanishes', note: gone.k === 'QUARANTINE' ? 'Moved to quarantine. That is why it "disappeared".' : 'The script deletes itself to cover its tracks.' });
  const reportedAt = v.subject === 'rin' && v.stage1.reported ? v.stage1.reportedAt : v.events.find((e) => e.triggerId === 'EV-SUBJECT-REPORT')?.at;
  if (reportedAt !== undefined) out.push({ time: fmt(reportedAt), at: fmt(reportedAt), kind: 'reported', title: `${subj.first} reports it`, note: v.subject === 'rin' && v.stage1.reported ? 'Reported through Mail.' : 'Walks over to the security desk.' });
  return out.slice(0, 7);
}

function Mini({ f, v }: { f: Frame; v: ClientView }) {
  const u = v.subjectInfo.user;
  switch (f.kind) {
    case 'inbox':
      return (
        <div className="rp-win">
          <div className="rp-bar">Mail · {u}</div>
          <div className="rp-row hot"><b>Payroll Office</b><span>Updated December payroll schedule: action needed</span><span className="mono">payroll-notice@merbau-payrol1.example</span></div>
          <div className="rp-row"><b>Tan Hui Min (HR)</b><span>Claims form for December?</span></div>
        </div>
      );
    case 'opened':
      return (
        <div className="rp-win">
          <div className="rp-bar">Downloads</div>
          <div className="rp-file"><span className="rp-ext mono">JS</span><span className="mono">Dec_Payroll_Update.js</span></div>
          <p className="rp-dim">Opened from Dec_Payroll_Update.zip</p>
        </div>
      );
    case 'blocked':
      return (
        <div className="rp-win">
          <div className="rp-bar">Downloads</div>
          <div className="rp-toast calm"><b>Blocked by endpoint protection</b><span className="mono">Dec_Payroll_Update.js</span></div>
        </div>
      );
    case 'ran':
      return (
        <div className="rp-win dark">
          <div className="rp-bar">Windows Script Host</div>
          <pre className="mono">{'wscript.exe Dec_Payroll_Update.js\n> reading browser profile…'}</pre>
        </div>
      );
    case 'signin':
    case 'typed':
      return (
        <div className="rp-win">
          <div className="rp-bar mono">merbau-sso.payrol1.example/verify</div>
          <div className="rp-form">
            <b>Re-verify your Merbau login</b>
            <span className="rp-field mono">{u}@merbau.example</span>
            <span className={`rp-field mono ${f.kind === 'typed' ? 'filled' : ''}`}>{f.kind === 'typed' ? '••••••••••' : 'Password'}</span>
            <span className="rp-btn">Verify</span>
          </div>
        </div>
      );
    case 'vanished':
      return (
        <div className="rp-win">
          <div className="rp-bar">Downloads</div>
          <p className="rp-dim">This folder is empty.</p>
        </div>
      );
    case 'reported':
      return (
        <div className="rp-win">
          <div className="rp-bar">Report to IT</div>
          <div className="rp-toast"><b>Report sent</b><span>"I opened the payroll attachment, and now the file's gone."</span></div>
        </div>
      );
  }
}

/** The replay of what happened on this PC. One frame at a time; with `onNext` it is a stage:
 *  the single primary button plays first, then continues once the last frame has been seen. */
export function Replay({ onNext, nextLabel = 'Continue', onWatched }: { onNext?: () => void; nextLabel?: string; onWatched?: () => void } = {}) {
  const v = useView();
  const frames = useMemo(() => framesFor(v), [v.evidence, v.stage1, v.events, v.subject]); // eslint-disable-line react-hooks/exhaustive-deps
  const reduced = useGame((s) => s.settings.reducedMotion);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seen, setSeen] = useState(false);
  const n = frames?.length ?? 0;
  useEffect(() => {
    if (!playing) return;
    if (i >= n - 1) { setPlaying(false); return; }
    const id = setTimeout(() => setI((x) => x + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [playing, i, n]);
  useEffect(() => { if (n > 0 && i >= n - 1 && !seen) { setSeen(true); onWatched?.(); } }, [i, n, seen, onWatched]);
  if (!frames) return <p className="pp-note wait">Reading what the security software recorded on this PC…</p>;
  if (!frames.length) return onNext ? <div className="pp-foot"><button className="btn primary" onClick={onNext}>{nextLabel}</button></div> : null;
  const cur = frames[Math.min(i, n - 1)];
  const play = () => { if (playing) { setPlaying(false); return; } if (i >= n - 1) setI(0); setPlaying(true); };
  const done = seen && !playing;
  return (
    <div className={`rp ${reduced ? 'rp-still' : ''}`}>
      <div className="rp-stage">
        <div className="rp-screen" key={i}><Mini f={cur} v={v} /></div>
        <div className="rp-cap" aria-live="polite">
          <span className="mono rp-time">{cur.at}</span>
          <b>{cur.title}</b>
          <span className="rp-note">{cur.note}</span>
        </div>
      </div>
      <ol className="rp-ticks" aria-label={`Moment ${Math.min(i, n - 1) + 1} of ${n}`}>
        {frames.map((f, k) => (
          <li key={k}>
            <button className={`rp-tick ${k === i ? 'on' : ''} ${k < i ? 'past' : ''}`} onClick={() => { setPlaying(false); setI(k); }} aria-label={`${f.time} ${f.title}`} aria-current={k === i} />
          </li>
        ))}
      </ol>
      <div className="pp-foot">
        {onNext && done
          ? <button className="btn primary" onClick={onNext}>{nextLabel}</button>
          : <button className="btn primary" onClick={play}>{playing ? 'Pause' : i > 0 && i < n - 1 ? 'Resume' : 'Play'}</button>}
        {onNext && (done
          ? <button className="pp-link" onClick={() => { setI(0); setPlaying(true); }}>Watch again</button>
          : <button className="pp-link" onClick={onNext}>Skip</button>)}
      </div>
    </div>
  );
}
