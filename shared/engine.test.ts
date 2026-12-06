import { describe, expect, it } from 'vitest';
import { applyAction, createGame, tick, viewFor } from './engine';
import type { Action, Actor, GameState, VariantId } from './types';

let n = 0;
const act = (s: GameState, role: Actor, type: Action['type'], target?: string, value?: string, values?: string[]) => {
  const r = applyAction(s, { actionId: `a${++n}`, actorId: role, role, type, target, value, values });
  return r.state;
};
const run = (s: GameState, realSeconds: number) => {
  for (let i = 0; i < realSeconds * 4; i++) s = tick(s, 0.25);
  return s;
};

/** Stage 1 as a careful employee: verify, report, never open. */
function carefulStage1(s: GameState, role: Actor = 'solo') {
  s = act(s, role, 'TALK', 'amina');
  s = act(s, role, 'PHONE_PICKUP');
  s = act(s, role, 'PHONE_HANGUP');
  s = act(s, role, 'SUBMIT_REPORT', 'practice');
  s = act(s, role, 'SEND_CLAIMS');
  s = act(s, role, 'OPEN_MAIL', 'lure');
  s = act(s, role, 'VIEW_SENDER');
  s = act(s, role, 'CALL_DIRECTORY', 'payroll-office');
  s = act(s, role, 'SUBMIT_REPORT', 'lure', undefined, ['lookalike', 'not-opened']);
  s = act(s, role, 'BEGIN_STAGE2');
  return s;
}

function clickStage1(s: GameState, typed: boolean) {
  s = act(s, 'solo', 'TALK', 'amina');
  s = act(s, 'solo', 'PHONE_PICKUP');
  s = act(s, 'solo', 'PHONE_HANGUP');
  s = act(s, 'solo', 'SUBMIT_REPORT', 'practice');
  s = act(s, 'solo', 'SEND_CLAIMS');
  s = act(s, 'solo', 'OPEN_MAIL', 'lure');
  s = act(s, 'solo', 'OPEN_ATTACHMENT');
  if (s.stage1.reverifyShown) s = act(s, 'solo', typed ? 'REVERIFY_SUBMIT' : 'REVERIFY_CLOSE');
  s = act(s, 'solo', 'SUBMIT_REPORT', 'lure', undefined, ['opened', 'vanished', 'lookalike', ...(s.stage1.reverifyShown ? ['reverify'] : []), ...(typed ? ['typed'] : [])]);
  s = act(s, 'solo', 'BEGIN_STAGE2');
  return s;
}

const solo = (variant: VariantId, guided = false) => createGame({ mode: 'solo', variant, guided });

describe('Stage 1: employee first day', () => {
  it('tutorial steps complete in order and the lure decision is recorded', () => {
    let s = solo('B', true);
    expect(s.tutorial.steps).toBe('stage1');
    s = carefulStage1(s);
    expect(s.stage).toBe('stage2');
    expect(s.subject).toBe('amina');
    expect(s.stage1.calledDirectory).toBe(true);
  });

  it('a mistaken click followed by a prompt report earns recovery credit and makes Rin the subject', () => {
    let s = clickStage1(solo('B'), true);
    expect(s.subject).toBe('rin');
    s = act(s, 'solo', 'CLOSE_CASE');
    const d = viewFor(s, 'solo').debrief!;
    const recovery = d.employee.lines.find((l) => l.label.startsWith('Reported promptly'));
    expect(recovery?.points).toBe(15);
    expect(d.employee.summary).toBe('Clicked, then reported.');
  });

  it('a careful report scores higher than a click', () => {
    const careful = act(carefulStage1(solo('A')), 'solo', 'CLOSE_CASE');
    const clicked = act(clickStage1(solo('A'), false), 'solo', 'CLOSE_CASE');
    expect(viewFor(careful, 'solo').debrief!.employee.score).toBeGreaterThan(viewFor(clicked, 'solo').debrief!.employee.score);
  });
});

describe('Same opening, different evidence', () => {
  it('opening report and alerts are identical across variants', () => {
    const a = run(carefulStage1(solo('A')), 20);
    const b = run(carefulStage1(solo('B')), 20);
    const titles = (s: GameState) => s.events.filter((e) => ['EV-SUBJECT-REPORT', 'EV-SIGNIN-ALERT', 'EV-BACKUP'].includes(e.id)).map((e) => e.title + e.detail);
    expect(titles(a)).toEqual(titles(b));
  });

  it('variant B: correct response contains risk and keeps service', () => {
    let s = carefulStage1(solo('B'));
    const T = 'solo';
    for (const src of ['sec.queue', 'sec.mail', 'subject.pc', 'subject.tag', 'sec.identity']) s = act(s, T, 'INSPECT', src);
    s = act(s, T, 'CORRELATE_DEVICE', undefined, 'UA-1417');
    s = act(s, T, 'ISOLATE_PORT', 'UA-1417');
    s = act(s, T, 'REVOKE_SESSIONS');
    s = run(s, 120); // to ~16:46
    s = act(s, T, 'INSPECT', 'sec.identity');
    s = act(s, T, 'REMOVE_AUTH_METHOD');
    s = act(s, T, 'RESET_PASSWORD');
    s = act(s, T, 'PURGE_LURE');
    s = act(s, T, 'VERIFY_SPARE');
    s = act(s, T, 'MOVE_TO_SPARE', 'amina');
    s = act(s, T, 'RESPOND_REQUEST', undefined, 'deferred');
    s = run(s, 60);
    for (const src of ['sec.audit', 'sec.trace']) s = act(s, T, 'INSPECT', src);
    s = act(s, T, 'ASSESS', 'endpoint', 'executed');
    s = act(s, T, 'ASSESS', 'account', 'compromised');
    s = act(s, T, 'ASSESS', 'outbound', 'attacker');
    expect(s.fired).not.toContain('EV-SECOND-WAVE');
    expect(s.fired).not.toContain('EV-ATTACKER-RETURNS');
    expect(s.employees.amina.canWork).toBe(true);
    s = run(s, 330);
    expect(s.payroll).toBe('submitted');
    s = act(s, T, 'CLOSE_CASE');
    const d = viewFor(s, T).debrief!;
    expect(d.response.containment.score).toBeGreaterThanOrEqual(90);
    expect(d.response.continuity.score).toBeGreaterThanOrEqual(85);
    expect(s.backup.status === 'running' || s.backup.status === 'complete').toBe(true);
  });

  it('variant A: isolating the PC is unnecessary disruption; purge + callback is supported', () => {
    let good = carefulStage1(solo('A'));
    for (const src of ['sec.queue', 'sec.mail', 'subject.pc', 'sec.identity']) good = act(good, 'solo', 'INSPECT', src);
    good = act(good, 'solo', 'CALLBACK');
    good = act(good, 'solo', 'PURGE_LURE');
    good = run(good, 20);
    good = act(good, 'solo', 'INSPECT', 'sec.trace');
    good = act(good, 'solo', 'CLOSE_CASE');
    let bad = carefulStage1(solo('A'));
    bad = act(bad, 'solo', 'INSPECT', 'subject.pc');
    bad = act(bad, 'solo', 'ISOLATE_PORT', 'UA-1417');
    bad = run(bad, 120);
    bad = act(bad, 'solo', 'CLOSE_CASE');
    const g = viewFor(good, 'solo').debrief!, b = viewFor(bad, 'solo').debrief!;
    expect(g.response.continuity.score).toBeGreaterThan(b.response.continuity.score);
    expect(g.response.containment.score).toBeGreaterThan(b.response.containment.score);
    expect(b.improvement).toMatch(/blocked before launch/);
  });

  it('variant B: unrevoked session fires the second wave; revoke without removing the method lets the attacker return', () => {
    let s = carefulStage1(solo('B'));
    s = run(s, 250);
    expect(s.fired).toContain('EV-SECOND-WAVE');
    let r = carefulStage1(solo('B'));
    r = act(r, 'solo', 'INSPECT', 'sec.identity');
    r = act(r, 'solo', 'REVOKE_SESSIONS');
    r = run(r, 200);
    expect(r.fired).toContain('EV-ATTACKER-RETURNS');
  });

  it('a delayed audit record is pending until it is ingested', () => {
    let s = carefulStage1(solo('B'));
    s = act(s, 'solo', 'INSPECT', 'sec.audit');
    expect(viewFor(s, 'solo').pending.map((p) => p.id)).toContain('E-AUDIT-01');
    s = run(s, 175);
    s = act(s, 'solo', 'INSPECT', 'sec.audit');
    expect(viewFor(s, 'solo').evidence.map((e) => e.id)).toContain('E-AUDIT-01');
  });
});

describe('Mistakes are recoverable', () => {
  it('wrong-port isolation is corrected and recorded', () => {
    let s = carefulStage1(solo('B'));
    s = act(s, 'solo', 'ISOLATE_PORT', 'UA-1174');
    s = run(s, 20);
    expect(s.fired).toContain('EV-DANIEL-OFFLINE');
    s = act(s, 'solo', 'INSPECT', 'subject.tag');
    s = act(s, 'solo', 'RECONNECT_PORT', 'UA-1174');
    s = act(s, 'solo', 'ISOLATE_PORT', 'UA-1417');
    s = act(s, 'solo', 'CLOSE_CASE');
    const d = viewFor(s, 'solo').debrief!;
    expect(s.corrections).toContain('UA-1174');
    expect(d.didWell.join(' ')).toMatch(/reversed a mistake/);
    expect(d.response.continuity.lines.some((l) => l.label.includes('UA-1174') && l.note?.includes('Corrected'))).toBe(true);
  });

  it('moving to an unverified spare is refused', () => {
    let s = carefulStage1(solo('B'));
    const r = applyAction(s, { actionId: 'x-spare', actorId: 'solo', role: 'solo', type: 'MOVE_TO_SPARE', target: 'amina' });
    expect(r.ok).toBe(false);
  });

  it('the floor uplink pauses the backup and the debrief says so', () => {
    let s = carefulStage1(solo('B'));
    s = run(s, 70);
    s = act(s, 'solo', 'ISOLATE_SEGMENT');
    s = run(s, 5);
    expect(s.backup.status).toBe('paused');
    s = act(s, 'solo', 'CLOSE_CASE');
    expect(viewFor(s, 'solo').debrief!.improvement).toMatch(/FLOOR-3/);
  });
});

describe('Co-op roles and transport rules', () => {
  const coop = () => {
    let s = createGame({ mode: 'coop', variant: 'B', guided: true });
    s = act(s, 'trainee', 'READ_HANDOVER');
    s = act(s, 'employee', 'TALK', 'amina');
    s = act(s, 'trainee', 'WELCOME_CALL');
    s = act(s, 'employee', 'PHONE_PICKUP');
    s = act(s, 'employee', 'PHONE_HANGUP');
    s = act(s, 'employee', 'SUBMIT_REPORT', 'practice');
    s = act(s, 'trainee', 'ACK_PRACTICE');
    s = act(s, 'employee', 'SEND_CLAIMS');
    s = act(s, 'employee', 'OPEN_MAIL', 'lure');
    s = act(s, 'employee', 'VIEW_SENDER');
    s = act(s, 'employee', 'CALL_DIRECTORY', 'payroll-office');
    s = act(s, 'employee', 'SUBMIT_REPORT', 'lure', undefined, ['lookalike', 'not-opened']);
    expect(s.tutorial.active).toBe(false);
    s = act(s, 'trainee', 'BEGIN_STAGE2');
    expect(s.stage).toBe('stage2');
    return s;
  };
  it('co-op has its own first-day story: handover, welcome call, practice acknowledged', () => {
    let s = createGame({ mode: 'coop', variant: 'A', guided: true });
    expect(s.tutorial.steps).toBe('coopStage1');
    s = act(s, 'employee', 'TALK', 'amina');
    expect(s.phone.ringing).toBe('none');
    s = act(s, 'trainee', 'READ_HANDOVER');
    expect(s.tutorial.step).toBe(1);
    expect(applyAction(s, { actionId: 'x1', actorId: 'e', role: 'employee', type: 'WELCOME_CALL' }).ok).toBe(false);
    s = act(s, 'trainee', 'WELCOME_CALL');
    expect(s.phone.ringing).toBe('welcome');
    s = act(s, 'employee', 'PHONE_PICKUP');
    expect(s.phone.transcript?.[0]).toContain('Arif');
    s = act(s, 'employee', 'PHONE_HANGUP');
    expect(applyAction(s, { actionId: 'x2', actorId: 't', role: 'trainee', type: 'ACK_PRACTICE' }).ok).toBe(false);
    s = act(s, 'employee', 'SUBMIT_REPORT', 'practice');
    s = act(s, 'trainee', 'ACK_PRACTICE');
    expect(s.tutorial.step).toBe(3);
    expect(applyAction(s, { actionId: 'x3', actorId: 't', role: 'trainee', type: 'BEGIN_STAGE2' }).ok).toBe(false);
  });

  it('employee cannot administer systems; trainee cannot answer the callback', () => {
    let s = coop();
    const r1 = applyAction(s, { actionId: 'c1', actorId: 'e', role: 'employee', type: 'ISOLATE_PORT', target: 'UA-1417' });
    expect(r1.ok).toBe(false);
    expect(r1.state.ports['UA-1417']).toBe('online');
    const r2 = applyAction(s, { actionId: 'c2', actorId: 'e', role: 'employee', type: 'INSPECT', target: 'sec.identity' });
    expect(r2.ok).toBe(false);
  });

  it('private evidence stays with the role that read it; pins share only the summary', () => {
    let s = coop();
    s = act(s, 'trainee', 'INSPECT', 'sec.identity');
    expect(viewFor(s, 'trainee').evidence.map((e) => e.id)).toContain('E-SIGNIN-01');
    expect(viewFor(s, 'employee').evidence.map((e) => e.id)).not.toContain('E-SIGNIN-01');
    s = act(s, 'trainee', 'PIN', 'E-SIGNIN-01');
    const ev = viewFor(s, 'employee');
    expect(ev.pins[0].summary).toMatch(/S-7Q2/);
    expect(JSON.stringify(ev)).not.toContain('hosting provider');
  });

  it('the first exchange: employee reads the tag, trainee correlates', () => {
    let s = coop();
    s = act(s, 'employee', 'TALK', 'amina');
    s = act(s, 'trainee', 'INSPECT', 'sec.queue');
    expect(s.tutorial.step).toBe(1);
    s = act(s, 'employee', 'INSPECT', 'subject.tag');
    s = act(s, 'trainee', 'CORRELATE_DEVICE', undefined, 'UA-1417');
    expect(s.tutorial.step).toBe(2);
  });

  it('duplicate actionIds execute once', () => {
    let s = coop();
    const a: Action = { actionId: 'dup', actorId: 't', role: 'trainee', type: 'ISOLATE_PORT', target: 'UA-1417' };
    s = applyAction(s, a).state;
    const h = s.history.length;
    const r = applyAction(s, a);
    expect(r.duplicate).toBe(true);
    expect(r.state.history.length).toBe(h);
  });

  it('variant is hidden until debrief', () => {
    const s = coop();
    expect(viewFor(s, 'trainee').variant).toBeUndefined();
    expect(JSON.stringify(viewFor(s, 'employee'))).not.toContain('"variant"');
  });
});

describe('Difficulty and forensic steps', () => {
  it('higher difficulty adds live events and delays logs', () => {
    let easy = carefulStage1(createGame({ mode: 'solo', variant: 'B', guided: false, difficulty: 2 }));
    let hard = carefulStage1(createGame({ mode: 'solo', variant: 'B', guided: false, difficulty: 4 }));
    easy = run(easy, 180); hard = run(hard, 160);
    expect(easy.fired).not.toContain('EV-DIRECTOR-PRESSURE');
    expect(hard.fired).toContain('EV-DIRECTOR-PRESSURE');
    expect(easy.fired).toContain('EV-AUDIT-READY');
    hard = act(hard, 'solo', 'INSPECT', 'sec.audit');
    expect(viewFor(hard, 'solo').pending.some((p) => p.id === 'E-AUDIT-01')).toBe(true);
  });
  it('unguided difficulty refuses hints and skips coaching', () => {
    let s = carefulStage1(createGame({ mode: 'solo', variant: 'A', guided: true, difficulty: 5 }));
    expect(s.tutorial.active).toBe(false);
    const r = applyAction(s, { actionId: 'h1', actorId: 'x', role: 'solo', type: 'HINT' });
    expect(r.ok).toBe(false);
  });
  it('preserving evidence before isolation and removing the hidden rule both score', () => {
    let s = carefulStage1(solo('B'));
    s = act(s, 'solo', 'INSPECT', 'subject.pc');
    s = act(s, 'solo', 'PRESERVE_EVIDENCE', s.subject === 'rin' ? 'UA-1147' : 'UA-1417');
    s = act(s, 'solo', 'ISOLATE_PORT', 'UA-1417');
    expect(applyAction(s, { actionId: 'r0', actorId: 'x', role: 'solo', type: 'REMOVE_INBOX_RULE' }).ok).toBe(false);
    s = run(s, 180);
    s = act(s, 'solo', 'INSPECT', 'sec.audit');
    s = act(s, 'solo', 'REMOVE_INBOX_RULE');
    expect(s.inboxRuleRemoved).toBe(true);
    s = act(s, 'solo', 'CLOSE_CASE');
    const d = viewFor(s, 'solo').debrief!;
    expect(d.response.investigation.lines.find((l) => l.label.startsWith('Preserved'))!.points).toBe(5);
    expect(d.response.containment.lines.find((l) => l.label.startsWith('Hidden inbox'))!.points).toBe(10);
  });
});
