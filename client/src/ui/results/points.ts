// The points system for every results screen, in one place.
// Each lesson is out of 100 points. The points are split across its parts (Spot, Understand, Respond, ...),
// and each part earns its share in proportion to how well it went. You compete with your own last try only.

export type Grade = 'Strong' | 'Sound' | 'Partial' | 'Needs work';

export const gradeOf = (n: number): Grade => (n >= 85 ? 'Strong' : n >= 65 ? 'Sound' : n >= 40 ? 'Partial' : 'Needs work');
export const toneOf = (g: string) => (g === 'Strong' ? 'strong' : g === 'Sound' ? 'sound' : g === 'Partial' ? 'partial' : 'weak');

export interface PartIn {
  label: string;
  /** What this part means, in plain words. */
  plain: string;
  /** 0..100 for this part. */
  score: number;
  /** Share of the lesson's 100 points. Shares are rescaled to add up to 100. */
  share: number;
  /** One line on why it landed there. */
  why: string;
  /** Which part of the lesson's theme (Spot, Understand, Respond) this part trains, when its name differs. */
  theme?: string;
}

export interface Part extends PartIn { max: number; earned: number }

export interface Points { parts: Part[]; total: number; grade: Grade }

/** Split 100 points across the parts (whole numbers that add up to exactly 100), then award each its share. */
export function pointsFor(parts: PartIn[]): Points {
  const sum = parts.reduce((t, p) => t + p.share, 0) || 1;
  const raw = parts.map((p) => (p.share / sum) * 100);
  const max = raw.map(Math.floor);
  let left = 100 - max.reduce((t, n) => t + n, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { max[i]++; left--; } });
  const out = parts.map((p, i) => ({ ...p, max: max[i], earned: Math.round((Math.max(0, Math.min(100, p.score)) / 100) * max[i]) }));
  const total = out.reduce((t, p) => t + p.earned, 0);
  return { parts: out, total, grade: gradeOf(total) };
}

/** The one plain sentence that explains the points on screen. */
export const POINTS_RULE = 'Each lesson is worth 100 points, split across its parts. Beat your own last try.';
