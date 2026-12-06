// "You learned something": a paper slip with the fact appears, then flies into the Case file
// button (or the open notes list), which bumps once with a count. A soft chime plays.
// Call learned(text) from anywhere: Uncovered story steps, interview facts, found clues.
import './learned.css';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Rich } from './common';
import { chime } from '../audio';

type Item = { id: number; text: string; label: string };
let seq = 0;
const subs = new Set<(i: Item) => void>();

export function learned(text: string, label = 'Added to your notes') {
  const it = { id: ++seq, text, label };
  subs.forEach((f) => f(it));
}

const reduced = () => document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function LearnedFx() {
  const [queue, setQueue] = useState<Item[]>([]);
  const [cur, setCur] = useState<Item>();
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = (i: Item) => setQueue((q) => [...q.slice(-3), i]); subs.add(f); return () => { subs.delete(f); }; }, []);
  useEffect(() => { if (!cur && queue.length) { setCur(queue[0]); setQueue((q) => q.slice(1)); } }, [cur, queue]);

  useEffect(() => {
    if (!cur || !el.current) return;
    chime();
    const node = el.current;
    const hold = reduced() ? 2200 : 1700;
    const t = setTimeout(() => {
      const target = document.querySelector('.iv-notes, .cam-case') as HTMLElement | null;
      const done = () => {
        if (target) { target.classList.remove('learn-bump'); void target.offsetWidth; target.classList.add('learn-bump'); }
        setCur(undefined);
      };
      if (!target || reduced()) { node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = done; return; }
      const bx = node.classList.contains('side') ? '0px' : '-50%';
      const a = node.getBoundingClientRect(), b = target.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      node.animate(
        [
          { transform: `translate(${bx}, 0) scale(1) rotate(0deg)`, opacity: 1 },
          { transform: `translate(calc(${bx} + ${dx * 0.55}px), ${dy * 0.35 - 40}px) scale(.55) rotate(-4deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(${bx} + ${dx}px), ${dy}px) scale(.12) rotate(-8deg)`, opacity: 0.2 },
        ],
        { duration: 620, easing: 'cubic-bezier(.55,0,.35,1)', fill: 'forwards' },
      ).onfinish = done;
    }, hold);
    return () => clearTimeout(t);
  }, [cur]);

  if (!cur) return null;
  // A pop-up is open and there is room beside it: dock the slip in the corner so it never covers the pop-up's title or instruction.
  const side = window.innerWidth >= 1180 && !!document.querySelector('.scrim > .sheet.narrow');
  // Portal to <body>: the HUD is its own low layer, and the slip must sit above open cards.
  return createPortal(
    <div className={`learned${side ? ' side' : ''}`} key={cur.id} ref={el} role="status" aria-live="polite">
      <span className="learned-lbl"><i aria-hidden className="learned-pin" />{cur.label}</span>
      <p><Rich text={cur.text} /></p>
    </div>,
    document.body,
  );
}
