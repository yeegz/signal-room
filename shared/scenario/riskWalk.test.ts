import { describe, expect, it } from 'vitest';
import { THREAT_BY_ID } from '../content/threatLibrary';
import {
  EASY_SET,
  HOTSPOTS,
  HOTSPOT_BY_ID,
  REGISTER_COLUMNS,
  RISK_WALK_IDS,
  dueFor,
  hotspotsFor,
  ratingLabel,
  ratingOf,
  registerToCsv,
  scoreRiskWalk,
  type Hotspot,
  type NotebookEntry,
} from './riskWalk';

const RISK_IDS = ['sticky-password', 'unlocked-screen', 'usb-drop', 'door-propped', 'printer-payslips', 'qr-sticker', 'switch-default', 'spare-updates', 'shared-admin'];
const DECOY_IDS = ['guest-wifi', 'backup-notice', 'locked-cabinet', 'report-poster', 'visitor-log'];

const perfectEntry = (h: Hotspot): NotebookEntry =>
  h.isRisk
    ? { hotspotId: h.id, verdict: 'risk', category: h.category, severity: h.severity, fixId: h.fixes.find((f) => f.correct)!.id, owner: h.owner }
    : { hotspotId: h.id, verdict: 'fine' };

const perfect = (set: Hotspot[] = HOTSPOTS) => set.map(perfectEntry);
const ids = (set: Hotspot[] = HOTSPOTS) => set.map((h) => h.id);

describe('risk walk content', () => {
  it('uses exactly the hotspot ids the 3D client places', () => {
    expect(HOTSPOTS.map((h) => h.id)).toEqual([...RISK_IDS, ...DECOY_IDS]);
    expect([...RISK_WALK_IDS]).toEqual([...RISK_IDS, ...DECOY_IDS]);
    expect(HOTSPOTS.filter((h) => h.isRisk).map((h) => h.id)).toEqual(RISK_IDS);
    expect(HOTSPOTS.filter((h) => !h.isRisk).map((h) => h.id)).toEqual(DECOY_IDS);
  });

  it('every hotspot has exactly 3 fixes, exactly one correct, with unique ids', () => {
    const all = new Set<string>();
    for (const h of HOTSPOTS) {
      expect(h.fixes).toHaveLength(3);
      expect(h.fixes.filter((f) => f.correct)).toHaveLength(1);
      for (const f of h.fixes) {
        expect(all.has(f.id)).toBe(false);
        all.add(f.id);
        expect(f.why.length).toBeGreaterThan(10);
      }
    }
  });

  it('content is complete and consistent', () => {
    for (const h of HOTSPOTS) {
      expect(h.look.length).toBeGreaterThanOrEqual(1);
      expect(h.look.length).toBeLessThanOrEqual(3);
      expect(h.hint, h.id).toBeTruthy();
      const sentences = h.explanation.split(/(?<=[.!?])\s+/).filter(Boolean);
      expect(sentences.length, h.id).toBeGreaterThanOrEqual(2);
      expect(sentences.length, h.id).toBeLessThanOrEqual(3);
      if (h.isRisk) expect(ratingLabel(ratingOf(h)).toLowerCase(), h.id).toBe(h.severity);
      if (h.threatId) expect(THREAT_BY_ID[h.threatId], h.threatId).toBeDefined();
      if (h.realWorld) expect(h.realWorld.url).toMatch(/^https:\/\//);
    }
  });
});

describe('hotspotsFor', () => {
  it('easy: six obvious risks + two decoys, with hints', () => {
    for (const d of [1, 2] as const) {
      const set = hotspotsFor(d);
      expect(set.map((h) => h.id)).toEqual(HOTSPOTS.filter((h) => EASY_SET.includes(h.id)).map((h) => h.id));
      expect(set.filter((h) => h.isRisk)).toHaveLength(6);
      expect(set.filter((h) => !h.isRisk)).toHaveLength(2);
      expect(set.every((h) => !!h.hint)).toBe(true);
    }
  });
  it('3: all with hints; 4–5: all without hints; deterministic', () => {
    expect(hotspotsFor(3)).toHaveLength(14);
    expect(hotspotsFor(3).every((h) => !!h.hint)).toBe(true);
    for (const d of [4, 5] as const) {
      expect(hotspotsFor(d)).toHaveLength(14);
      expect(hotspotsFor(d).every((h) => h.hint === undefined)).toBe(true);
    }
    expect(hotspotsFor(2)).toEqual(hotspotsFor(2));
    expect(HOTSPOTS.every((h) => !!h.hint)).toBe(true); // source data untouched
  });
});

describe('scoreRiskWalk', () => {
  it('perfect notebook: Strong, 100s, full register from the walkthrough', () => {
    const r = scoreRiskWalk(perfect(), ids());
    expect(r.grade).toBe('Strong');
    expect(r.totals).toEqual({ spotAccuracy: 100, judgement: 100, response: 100, overall: 100 });
    expect(r.counts).toMatchObject({ risks: 9, found: 9, decoys: 5, decoysCleared: 5, falseAlarms: 0, missed: 0 });
    expect(r.decoysCleared).toEqual(DECOY_IDS);
    expect(r.register).toHaveLength(9);
    expect(r.register.every((row) => row.source === 'Walkthrough')).toBe(true);
    expect(r.register.map((row) => row.id)).toEqual(Array.from({ length: 9 }, (_, i) => `RR-00${i + 1}`));
    // sorted by rating, highest first
    const ratings = r.register.map((row) => row.rating);
    expect([...ratings].sort((a, b) => b - a)).toEqual(ratings);
    for (const row of r.register) {
      const h = HOTSPOT_BY_ID[row.hotspotId];
      expect(row.rating).toBe(h.likelihood * h.impact);
      expect(row.due).toBe(dueFor(row.rating));
      expect(row.action).toBe(h.fixes.find((f) => f.correct)!.text);
    }
    expect(r.didWell.length).toBeGreaterThan(0);
    expect(r.improvement.length).toBeGreaterThan(0);
  });

  it('marking a decoy as a risk is a false alarm with an explanation', () => {
    const entries = perfect().map((e) => (e.hotspotId === 'guest-wifi' ? { hotspotId: 'guest-wifi', verdict: 'risk' as const, category: 'network' as const, severity: 'high' as const } : e));
    const r = scoreRiskWalk(entries, ids());
    expect(r.falseAlarms).toEqual(['guest-wifi']);
    expect(r.counts.falseAlarms).toBe(1);
    const m = r.marks.find((x) => x.hotspotId === 'guest-wifi')!;
    expect(m.outcome).toBe('false-alarm');
    expect(m.feedback).toContain('False alarm');
    expect(m.feedback).toContain('guest network');
    expect(r.totals.spotAccuracy).toBeLessThan(100);
    expect(r.register.some((row) => row.hotspotId === 'guest-wifi')).toBe(false);
    expect(r.improvement).toContain('Guest Wi-Fi');
  });

  it('unexamined risks are missed and appear in the register as found in review', () => {
    const skip = new Set(['switch-default', 'qr-sticker']);
    const set = HOTSPOTS.filter((h) => !skip.has(h.id));
    const r = scoreRiskWalk(perfect(set), ids(set));
    expect(r.missed).toEqual(['qr-sticker', 'switch-default']);
    expect(r.marks.find((m) => m.hotspotId === 'switch-default')!.outcome).toBe('missed-not-examined');
    expect(r.register).toHaveLength(9);
    const review = r.register.filter((row) => row.source === 'Found in review').map((row) => row.hotspotId).sort();
    expect(review).toEqual(['qr-sticker', 'switch-default']);
    expect(r.totals.overall).toBeLessThan(100);
    expect(r.improvement).toContain('Default login on the network switch');
  });

  it('a risk marked fine is missed, and a decoy left unexamined is neutral', () => {
    const entries = perfect().filter((e) => e.hotspotId !== 'visitor-log')
      .map((e) => (e.hotspotId === 'usb-drop' ? { hotspotId: 'usb-drop', verdict: 'fine' as const } : e));
    const r = scoreRiskWalk(entries, entries.map((e) => e.hotspotId));
    expect(r.marks.find((m) => m.hotspotId === 'usb-drop')!.outcome).toBe('missed-marked-fine');
    expect(r.marks.find((m) => m.hotspotId === 'visitor-log')!.outcome).toBe('decoy-skipped');
    expect(r.decoysCleared).not.toContain('visitor-log');
    expect(r.falseAlarms).toEqual([]);
    expect(r.register.find((row) => row.hotspotId === 'usb-drop')!.source).toBe('Found in review');
    expect(r.improvement).toContain('USB stick');
  });

  it('partial credit for close severity and wrong fix, with explanations', () => {
    const entries = perfect().map((e) =>
      e.hotspotId === 'door-propped' ? { ...e, severity: 'high' as const, fixId: 'door-propped:sign', owner: 'me' as const } : e);
    const r = scoreRiskWalk(entries, ids());
    const m = r.marks.find((x) => x.hotspotId === 'door-propped')!;
    expect(m.severityMark).toBe('close');
    expect(m.fixCorrect).toBe(false);
    expect(m.ownerCorrect).toBe(false);
    expect(m.chosenFixWhy).toContain('sign');
    expect(r.totals.response).toBe(89);
    expect(r.grade).toBe('Strong');
  });

  it('empty notebook: Needs work, every risk in the register from review', () => {
    const r = scoreRiskWalk([], []);
    expect(r.grade).toBe('Needs work');
    expect(r.totals.overall).toBe(0);
    expect(r.register).toHaveLength(9);
    expect(r.register.every((row) => row.source === 'Found in review')).toBe(true);
  });

  it('scores only the difficulty set', () => {
    const easy = hotspotsFor(1);
    const r = scoreRiskWalk(perfect(easy), ids(easy), 1);
    expect(r.marks).toHaveLength(8);
    expect(r.grade).toBe('Strong');
    expect(r.register).toHaveLength(6);
  });
});

describe('registerToCsv', () => {
  it('has a header and one row per register entry, quoting commas and quotes', () => {
    const r = scoreRiskWalk(perfect(), ids());
    const csv = registerToCsv(r.register);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(REGISTER_COLUMNS.join(','));
    expect(lines).toHaveLength(1 + r.register.length);
    expect(lines[1]!.startsWith('RR-001,')).toBe(true);
    expect(csv).toContain('"Daniel\'s desk, near the window"');
    expect(registerToCsv([])).toBe(REGISTER_COLUMNS.join(',') + '\r\n');
  });
});
