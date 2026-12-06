import { describe, expect, it } from 'vitest';
import { applyAction, createGame, tick, GUIDED_PACE, viewFor } from './engine';

describe('quick start', () => {
  it('opens on the lure with guidance still on', () => {
    const s = createGame({ mode: 'solo', variant: 'B', guided: true, difficulty: 2, quickStart: true });
    const v = viewFor(s, 'solo');
    expect(v.stage).toBe('stage1');
    expect(v.tutorial.active).toBe(true);
    expect(v.tutorial.current?.id).toBe('lure');
    expect(v.stage1.claimsSent).toBe(true);
  });
});

describe('guided pace', () => {
  it('keeps the shift moving during a guided step, slower than unguided', () => {
    const g = createGame({ mode: 'solo', variant: 'B', guided: true, skipStage1: true, difficulty: 2 });
    const u = createGame({ mode: 'solo', variant: 'B', guided: false, skipStage1: true, difficulty: 2 });
    const g2 = tick(g, 10), u2 = tick(u, 10);
    expect(g2.clock).toBeGreaterThan(g.clock);
    expect(g2.clock - g.clock).toBeCloseTo((u2.clock - u.clock) * GUIDED_PACE, 5);
  });
});

describe('interview and identify', () => {
  it('records interviews and only accepts the right person and source', () => {
    let s = createGame({ mode: 'solo', variant: 'B', guided: true, skipStage1: true, difficulty: 2 });
    for (const p of ['rin', 'daniel']) s = applyAction(s, { type: 'TALK', target: p, role: 'solo', actorId: 'p1', actionId: `t-${p}` }).state;
    expect(s.interviewed).toEqual(['rin', 'daniel']);
    const wrong = applyAction(s, { type: 'IDENTIFY', target: 'daniel', value: 'payroll-email', role: 'solo', actorId: 'p1', actionId: 'id-1' });
    expect(wrong.state.identified).toBeUndefined();
    expect(wrong.state.identifyMisses).toBe(1);
    const right = applyAction(wrong.state, { type: 'IDENTIFY', target: s.subject, value: 'payroll-email', role: 'solo', actorId: 'p1', actionId: 'id-2' });
    expect(right.state.identified?.who).toBe(s.subject);
  });
});
