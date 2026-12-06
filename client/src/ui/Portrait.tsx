import { useEffect, useState } from 'react';
import { ON_THE_LINE, portrait, portraitNow } from './portraits';

/** Handset glyph for the call frame. */
const Handset = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="handset">
    <path d="M6.6 3.2c.5-.3 1.1-.2 1.5.2l2.2 2.6c.4.5.4 1.2 0 1.7l-1.2 1.4c.9 1.9 2.5 3.6 4.4 4.6l1.4-1.2c.5-.4 1.2-.4 1.7 0l2.6 2.2c.4.4.5 1 .2 1.5l-1 1.8c-.5.8-1.4 1.2-2.3 1C9.9 17.9 6.1 14.1 5 8.9c-.2-.9.2-1.8 1-2.3z" fill="currentColor" />
  </svg>
);

/** Narrator mark: a signal trace inside a ring, not a face. */
export const NarratorMark = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="narr-mark">
    <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
    <path d="M9 24h7l3-7 5 15 4-11 2.5 3H39" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Three bars that move only while the line is being spoken, then rest flat. */
const Level = ({ on }: { on: boolean }) => <span className={`level ${on ? 'on' : ''}`} aria-hidden="true"><i /><i /><i /></span>;

/**
 * Speaker portrait for the dialogue box: a 3D render of the character (see portraits.ts).
 * In-person speakers get a lit card; voices on a phone line get a small call-screen frame.
 */
export function Portrait({ id, speaking, label }: { id: string; speaking: boolean; label: string }) {
  const [url, setUrl] = useState(() => portraitNow(id));
  useEffect(() => {
    let live = true;
    setUrl(portraitNow(id));
    void portrait(id).then((u) => { if (live && u) setUrl(u); });
    return () => { live = false; };
  }, [id]);
  const call = ON_THE_LINE.has(id);
  const img = url ? <img src={url} alt={label} draggable={false} /> : <span className="ph" aria-hidden="true" />;
  if (call) {
    return (
      <div className="portrait call" key={id}>
        <span className="slit" aria-hidden="true" />
        <div className="face">{img}</div>
        <div className="line"><Handset /><Level on={speaking} /></div>
      </div>
    );
  }
  return (
    <div className="portrait person" key={id}>
      {img}
      <Level on={speaking} />
    </div>
  );
}
