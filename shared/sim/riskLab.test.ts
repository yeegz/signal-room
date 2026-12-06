import { describe, expect, it } from 'vitest';
import {
  LAB_CONTROLS,
  LAB_PRESETS,
  LAB_RESPONSES,
  LAB_THREATS,
  defaultConfig,
  runLab,
  scoreResponse,
  type LabConfig,
  type LabControlId,
  type LabRun,
} from './riskLab';

const base = (over: Partial<LabConfig> = {}): LabConfig => ({ ...defaultConfig(), liveEvent: 'none', ...over });
const stage = (run: LabRun, id: string) => run.chain.find((c) => c.stageId === id)!;
const reached = (run: LabRun, id: string) => ['succeeded', 'detected'].includes(stage(run, id)?.outcome ?? '');
const seeds = Array.from({ length: 150 }, (_, i) => i + 1);

describe('Risk Lab content', () => {
  it('has 6–8 threats, ~12+ controls, 12 responses and 5 presets', () => {
    expect(LAB_THREATS.length).toBeGreaterThanOrEqual(6);
    expect(LAB_THREATS.length).toBeLessThanOrEqual(8);
    expect(LAB_CONTROLS.length).toBeGreaterThanOrEqual(12);
    expect(LAB_RESPONSES.length).toBe(12);
    expect(LAB_PRESETS.length).toBe(5);
  });

  it('only uses fictional domains and documentation IP ranges in signal text', () => {
    const text = JSON.stringify(LAB_THREATS);
    for (const m of text.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) ?? []) {
      expect(m).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113|10\.|127\.0\.0\.1)/);
    }
    for (const d of text.match(/[a-z0-9-]+\.(com|net|org|io|my)\b/g) ?? []) throw new Error(`real-looking domain: ${d}`);
  });
});

describe('runLab', () => {
  it('is deterministic for the same seed', () => {
    const cfg = base({ difficulty: 4, liveEvent: 'auto' });
    expect(runLab(cfg)).toEqual(runLab(cfg));
    expect(JSON.stringify(runLab({ ...cfg, seed: 99 }))).not.toEqual(JSON.stringify(runLab(cfg)));
  });

  it('phishing-resistant MFA prevents the AiTM session stage, with a reason naming it', () => {
    let tried = 0;
    let prevented = 0;
    for (const seed of seeds) {
      const without = runLab(base({ seed, threatId: 'aitm-phish', controls: [] }));
      if (!reached(without, 'credentials')) continue;
      expect(reached(without, 'session')).toBe(true);
      tried++;
      const withKey = runLab(base({ seed, threatId: 'aitm-phish', controls: ['mfa-fido2'] }));
      const s = stage(withKey, 'session');
      if (s.outcome === 'prevented') {
        prevented++;
        expect(s.by).toBe('mfa-fido2');
        expect(s.reason).toMatch(/Phishing-resistant MFA \(FIDO2\)/);
        expect(stage(withKey, 'objective').outcome).toBe('not-reached');
      }
    }
    expect(tried).toBeGreaterThan(10);
    expect(prevented / tried).toBeGreaterThanOrEqual(0.9);
  });

  it('number matching does not stop AiTM (the fake page relays it)', () => {
    for (const seed of seeds.slice(0, 40)) {
      const r = runLab(base({ seed, threatId: 'aitm-phish', controls: ['mfa-number-match'] }));
      expect(stage(r, 'session').outcome).not.toBe('prevented');
    }
  });

  it('EDR block mode prevents execution in the attachment scenario; audit mode only detects', () => {
    let tried = 0;
    let blocked = 0;
    let detected = 0;
    for (const seed of seeds) {
      const blockRun = runLab(base({ seed, threatId: 'payroll-attachment', controls: ['edr-block'] }));
      if (!reached(blockRun, 'open')) continue;
      tried++;
      const exB = stage(blockRun, 'execute');
      if (exB.outcome === 'prevented') {
        blocked++;
        expect(exB.by).toBe('edr-block');
        expect(exB.reason).toMatch(/EDR in block mode/);
      }
      const auditRun = runLab(base({ seed, threatId: 'payroll-attachment', controls: ['edr-audit'] }));
      const exA = stage(auditRun, 'execute');
      expect(exA.outcome).not.toBe('prevented');
      if (exA.outcome === 'detected') {
        detected++;
        expect(exA.reason).toMatch(/EDR in audit mode/);
      }
    }
    expect(tried).toBeGreaterThan(10);
    expect(blocked / tried).toBeGreaterThanOrEqual(0.75);
    expect(detected / tried).toBeGreaterThanOrEqual(0.75);
  });

  it('EDR modes are mutually exclusive (last one wins)', () => {
    const r = runLab(base({ controls: ['edr-audit', 'edr-block'] }));
    expect(r.config.controls).toContain('edr-block');
    expect(r.config.controls).not.toContain('edr-audit');
  });

  it('computes what-if deltas for every control, sorted by size of impact', () => {
    const r = runLab(base({ seed: 7, controls: ['mfa-push', 'edr-audit'], people: { role: 'new-starter', awareness: 'new', workload: 'deadline', culture: 'blame' } }));
    expect(r.whatIf).toHaveLength(LAB_CONTROLS.length);
    const mags = r.whatIf.map((w) => Math.abs(w.harmDelta));
    expect(mags).toEqual([...mags].sort((a, b) => b - a));
    expect(r.whatIf.find((w) => w.controlId === 'mfa-push')!.change).toBe('remove');
    expect(r.whatIf.find((w) => w.controlId === 'mfa-fido2')!.change).toBe('add');
    for (const w of r.whatIf) expect(w.summary.length).toBeGreaterThan(10);
  });

  it('what-if: adding attachment sandboxing reduces harm when the attack got through', () => {
    for (const seed of seeds) {
      const r = runLab(base({ seed, controls: [], people: { role: 'new-starter', awareness: 'new', workload: 'deadline', culture: 'blame' } }));
      if (!reached(r, 'objective')) continue;
      const w = r.whatIf.find((x) => x.controlId === 'attachment-sandbox')!;
      if (w.stoppedAt === 'deliver') {
        expect(w.harmDelta).toBeLessThan(0);
        expect(w.summary).toMatch(/Attachment sandboxing/);
        return;
      }
    }
    throw new Error('no seed where sandboxing changed the outcome');
  });

  it('adds more noise at higher difficulty', () => {
    const noise = (d: 1 | 5) => runLab(base({ difficulty: d })).timeline.filter((e) => !e.isSignal).length;
    expect(noise(5)).toBeGreaterThan(noise(1));
  });

  it('drops explicit ALERT wording and delays logs at high difficulty', () => {
    const low = runLab(base({ seed: 3, controls: ['edr-audit'], difficulty: 1 }));
    const high = runLab(base({ seed: 3, controls: ['edr-audit'], difficulty: 5 }));
    expect(high.timeline.filter((e) => e.isSignal).some((e) => /^(ALERT|HIGH|BLOCKED|USER REPORT)/.test(e.line))).toBe(false);
    expect(low.timeline.every((e) => e.visibleAt === e.at)).toBe(true);
    expect(high.timeline.some((e) => e.visibleAt > e.at)).toBe(true);
  });

  it('a live event at difficulty ≥ 4 changes the timeline', () => {
    for (const threatId of LAB_THREATS.map((t) => t.id)) {
      const cfg = base({ seed: 11, threatId, difficulty: 4, controls: [] });
      const withLive = runLab({ ...cfg, liveEvent: 'auto' });
      const without = runLab({ ...cfg, liveEvent: 'none' });
      expect(withLive.liveEvent).toBeDefined();
      expect(withLive.timeline.map((e) => e.id)).not.toEqual(without.timeline.map((e) => e.id));
    }
  });

  it('an attacker pivot adds a stage to the chain and raises harm', () => {
    const cfg = base({ seed: 5, threatId: 'exploited-service', controls: [], difficulty: 4 });
    const pivot = runLab({ ...cfg, liveEvent: 'attacker-pivot' });
    const calm = runLab({ ...cfg, liveEvent: 'none' });
    expect(pivot.chain.length).toBe(calm.chain.length + 1);
    expect(pivot.chain.some((c) => c.live)).toBe(true);
    expect(pivot.impact.harm).toBeGreaterThan(calm.impact.harm);
  });

  it('VIP pressure makes the human step more likely to fail across seeds', () => {
    let calm = 0;
    let rushed = 0;
    for (const seed of seeds) {
      const cfg = base({ seed, threatId: 'vishing-helpdesk', controls: [], people: { role: 'helpdesk', awareness: 'trained', workload: 'normal', culture: 'neutral' } });
      if (reached(runLab({ ...cfg, liveEvent: 'none' }), 'helpdesk-reset')) calm++;
      if (reached(runLab({ ...cfg, liveEvent: 'vip-pressure' }), 'helpdesk-reset')) rushed++;
    }
    expect(rushed).toBeGreaterThan(calm);
  });

  it('every outcome carries a reason', () => {
    for (const p of LAB_PRESETS) for (const c of runLab(p.config).chain) expect(c.reason.length).toBeGreaterThan(5);
  });

  it('runs every preset, every threat and every single control without throwing', () => {
    for (const p of LAB_PRESETS) {
      expect(p.watchFor.length).toBeGreaterThan(10);
      expect(() => runLab(p.config)).not.toThrow();
    }
    for (const t of LAB_THREATS) {
      for (const c of LAB_CONTROLS) {
        for (const d of [1, 3, 5] as const) {
          expect(() => runLab(base({ threatId: t.id, controls: [c.id as LabControlId], difficulty: d, liveEvent: 'auto' }))).not.toThrow();
        }
      }
    }
  });
});

describe('scoreResponse', () => {
  const compromised = (): LabRun => {
    for (const seed of seeds) {
      const r = runLab(base({ seed, controls: [], people: { role: 'new-starter', awareness: 'new', workload: 'deadline', culture: 'blame' } }));
      if (reached(r, 'execute') && reached(r, 'signin')) return r;
    }
    throw new Error('no compromised seed');
  };

  it('gives full spot and understand marks for perfect answers', () => {
    const r = compromised();
    const s = scoreResponse(r, r.truth.trueSignalIds, r.truth.entryStageId, r.neededResponses);
    expect(s.spot.precision).toBe(1);
    expect(s.spot.recall).toBe(1);
    expect(s.understand.correct).toBe(true);
    expect(s.respond.missing).toEqual([]);
    expect(s.respond.score).toBe(100);
  });

  it('penalises picking noise and naming a later stage as the entry point', () => {
    const r = compromised();
    const noise = r.timeline.filter((e) => !e.isSignal).map((e) => e.id);
    const s = scoreResponse(r, [...r.truth.trueSignalIds.slice(0, 2), ...noise], 'execute', []);
    expect(s.spot.precision).toBeLessThan(0.5);
    expect(s.understand.correct).toBe(false);
    expect(s.understand.score).toBeLessThan(100);
    expect(s.improvement).toMatch(/^Main improvement/);
  });

  it('penalises isolating a whole segment when a single endpoint suffices', () => {
    const r = compromised();
    expect(r.neededResponses).toContain('isolate-endpoint');
    const right = scoreResponse(r, [], r.truth.entryStageId, r.neededResponses);
    const tooWide = scoreResponse(r, [], r.truth.entryStageId, [...r.neededResponses, 'isolate-segment']);
    expect(tooWide.respond.score).toBeLessThan(right.respond.score);
    const pen = tooWide.respond.penalties.find((p) => p.id === 'isolate-segment')!;
    expect(pen.reason).toContain(r.person.host);
  });

  it('flags revoking sessions while leaving the attacker MFA method in place', () => {
    for (const seed of seeds) {
      const r = runLab(base({ seed, threatId: 'aitm-phish', controls: [], people: { role: 'new-starter', awareness: 'new', workload: 'deadline', culture: 'blame' } }));
      if (!reached(r, 'register-method')) continue;
      const without = r.neededResponses.filter((x) => x !== 'remove-mfa-method');
      const s = scoreResponse(r, [], 'deliver', without);
      expect(s.respond.orderNotes.join(' ')).toMatch(/MFA method/);
      return;
    }
    throw new Error('no seed reached register-method');
  });

  it('penalises restoring before preserving evidence', () => {
    for (const seed of seeds) {
      const r = runLab(base({ seed, threatId: 'ransomware-precursor', controls: [] }));
      if (!reached(r, 'encrypt')) continue;
      const good = scoreResponse(r, [], 'signin', ['preserve-evidence', ...r.neededResponses.filter((x) => x !== 'preserve-evidence')]);
      const bad = scoreResponse(r, [], 'signin', [...r.neededResponses.filter((x) => x !== 'preserve-evidence'), 'preserve-evidence']);
      expect(bad.respond.score).toBeLessThan(good.respond.score);
      return;
    }
    throw new Error('no seed reached encryption');
  });
});
