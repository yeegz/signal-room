// Shared click / camera signals for the world layer. Kept on globalThis so a hot reload of one module
// does not leave another module writing to a stale copy (that is what froze camera switching after HMR).
import type { Station } from './layout';

type Bus = {
  /** A requested viewpoint, consumed by Player's frame loop. */
  req: Station | null;
  /** When the camera last came to rest on a station (drives the "here is what you can use" reveal). */
  settledAt: number;
  settledId: string;
  /** Last press on an interactable: drives dips, flashes and prop wobbles. */
  press: { id: string; at: number };
  /** Cursor in canvas pixels (for the hover label). */
  cursor: { x: number; y: number };
};
const g = globalThis as unknown as { __srBus?: Bus };
export const bus: Bus = (g.__srBus ??= { req: null, settledAt: 0, settledId: '', press: { id: '', at: 0 }, cursor: { x: 0, y: 0 } });

export const reducedMotion = (pref: boolean) =>
  pref || document.documentElement.classList.contains('reduced') || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** A one-shot jade ring where you clicked. Entrance only: it grows, fades and removes itself. */
export function pressRing(clientX: number, clientY: number, ok: boolean) {
  const el = document.createElement('div');
  el.className = `w-ring${ok ? '' : ' off'}`;
  el.style.left = `${clientX}px`; el.style.top = `${clientY}px`;
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  const done = () => el.remove();
  el.addEventListener('animationend', done);
  window.setTimeout(done, 700);
}
