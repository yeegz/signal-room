import { useEffect, useState } from 'react';
import { portrait, portraitNow } from './portraits';
import { Rich } from './common';
import { hasVoice, say, stop } from '../voice';

/**
 * Marcus's opening call: the plan for the shift, one line per screen, before the player touches anything.
 * Each line is short enough to read in one breath; a voiced line plays when its file exists.
 */
const LINES: string[] = [
  "Arif, it's **Marcus**. I'm off site, so you're **on call** today. Someone in Finance **opened a scam email**, and payroll closes at **17:00**.",
  "**Talk to people first**, save the evidence, then cut off **only that one PC**. I'll guide you every step. Go.",
];

export function MarcusBriefing({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [face, setFace] = useState(() => portraitNow('marcus'));
  useEffect(() => { let live = true; void portrait('marcus').then((x) => { if (live && x) setFace(x); }); return () => { live = false; }; }, []);
  useEffect(() => { const id = `m.brief.${i + 1}`; if (hasVoice(id)) say(id, undefined, { interrupt: true }); }, [i]);
  useEffect(() => () => stop(), []);
  const last = i + 1 >= LINES.length;
  const next = () => (last ? onDone() : setI(i + 1));
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && (e.target as HTMLElement)?.closest?.('.sc-skip')) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); next(); }
      if (e.code === 'Escape') { e.stopPropagation(); onDone(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });
  return (
    <div className="story sr-story" onClick={next}>
      <article className="storycard sr-paper mb-card" role="dialog" aria-modal="true" aria-label="Marcus, your lead, on the phone">
        <div className="sc-top">
          <div className="sc-bar" aria-hidden>{LINES.map((_, j) => <i key={j} className={j < i ? 'done' : j === i ? 'now' : ''} />)}</div>
          <span className="sc-count">{i + 1} of {LINES.length}</span>
        </div>
        <div className="sc-stage mb-stage" key={i}>
          <div className="mb-who">
            <span className="mb-face">{face ? <img src={face} alt="" /> : null}</span>
            <span><b>Marcus</b><span>Your lead · on the phone</span></span>
          </div>
          <p className="mb-line"><Rich text={LINES[i]} /></p>
        </div>
        <footer className="sc-foot">
          <button className="sc-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>Skip</button>
          <button className="sr-press" autoFocus onClick={(e) => { e.stopPropagation(); next(); }}>{last ? 'Start the shift' : 'Next'} <kbd>Space</kbd></button>
        </footer>
      </article>
    </div>
  );
}
