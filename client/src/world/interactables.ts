// Everything the player can point at and use. Built from the role-filtered view each frame,
// so the 3D world, the Tab list and the prompts all agree on what is possible.
import type { ClientView } from '@shared/types';
import { useGame, type PanelId } from '../store';
import { DESKS, DESK_PARTS, SECDESK, STATIONS, SWITCH_POS, SPOTS, deskWorld, type V3 } from './layout';
import { sfx } from '../audio';
import { liveOf } from './live';
import { deskProps } from './DeskProps';

export interface Interactable {
  id: string;
  label: string;
  verb: string;
  center: V3;
  half: V3;
  /** Seconds to hold E (deliberate, consequential actions). */
  hold?: number;
  enabled: boolean;
  reason?: string;
  /** Draws attention: ringing phone, waiting colleague, next tutorial target. */
  attention?: boolean;
  use: () => void;
}

export type Seat = 'employee' | 'trainee';
export const seatOf = (v: ClientView): Seat =>
  v.role === 'employee' ? 'employee' : v.role === 'trainee' ? 'trainee' : v.stage === 'stage1' ? 'employee' : 'trainee';

/** Where each person is right now (for NPC rendering and talk targets). */
export function personSpot(v: ClientView, id: string): { pos: V3; rotY: number; seated: boolean } {
  const e = v.employees[id];
  const desk = { ...SPOTS[`${id}.desk`], seated: true };
  let spot: { pos: V3; rotY: number; seated: boolean } = desk;
  // During the Risk Walk Amina is at her own desk: standing by the welcome spot she blocks the desk camera.
  if (id === 'amina' && v.stage === 'stage1' && e?.location === 'approach' && !useGame.getState().walk) spot = { ...SPOTS['amina.welcome'], seated: false };
  else if (e?.location === 'secdesk') spot = { pos: id === 'rin' ? [3.6, 0, -2.2] : [3.1, 0, -2.6], rotY: 2.3, seated: false };
  else if (e?.location === 'spare') spot = { ...SPOTS['spare.desk'], seated: true };
  // Nobody stands within a metre of a camera station.
  if (!spot.seated && STATIONS.some((st) => Math.hypot(st.pos[0] - spot.pos[0], st.pos[2] - spot.pos[2]) < 1)) return desk;
  return spot;
}

/** The big "look at their screen" panel is built elsewhere; until its file exists the monitors answer with a toast. */

const open = (focus: string, panel: PanelId, arg?: string) => useGame.getState().openPanel(focus, panel, arg);
const act = (...a: Parameters<ReturnType<typeof useGame.getState>['dispatch']>) => useGame.getState().dispatch(...a);

export function buildInteractables(v: ClientView): Interactable[] {
  const seat = seatOf(v);
  const coop = v.mode === 'coop';
  const s1 = v.stage === 'stage1';
  const list: Interactable[] = [];
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const subject = v.subject;
  const playerIsRin = seat === 'employee';
  const live = liveOf(v);

  // ── desks: monitors, phones, towers
  for (const d of DESKS) {
    const tower = deskWorld(d, DESK_PARTS.tower);
    const isSubjectPc = d.asset === v.subjectInfo.asset && !s1;
    list.push({
      id: `tower-${d.id}`,
      label: d.id === 'spare' ? 'Spare PC · UA-1190' : `${d.label.replace("'s desk", "'s")} PC`,
      verb: seat === 'trainee' ? 'Inspect' : 'Read tag',
      center: [tower[0], 0.24, tower[2]],
      half: [0.16, 0.26, 0.26],
      enabled: !s1 || seat === 'trainee',
      reason: s1 ? 'Nothing to check on the PCs yet.' : undefined,
      // live screens: the subject's PC while it is being misused, Daniel's when the forwarded lure lands
      attention: ((step === 'understand' || step === 'link') && isSubjectPc) || (isSubjectPc && live.suspicious.subject) || (d.id === 'daniel' && live.suspicious.daniel),
      use: () => {
        if (d.id === 'spare') return open(`tower-${d.id}`, 'spare');
        open(`tower-${d.id}`, 'endpoint', d.id);
        if (isSubjectPc) act('INSPECT', seat === 'trainee' ? 'subject.pc' : 'subject.tag');
        if (isSubjectPc && seat === 'trainee') act('INSPECT', 'subject.tag');
        if (d.id === 'daniel') act('INSPECT', 'daniel.pc');
      },
    });
    if (d.id === 'rin') {
      const mon = deskWorld(d, DESK_PARTS.monitor);
      list.push({
        id: 'monitor-rin', label: "Rin's monitor", verb: 'Use Mail',
        center: [mon[0], 1.05, mon[2]], half: [0.32, 0.22, 0.12],
        enabled: seat === 'employee',
        reason: 'That is Rin\'s mailbox. IT reads delivery records at the security desk.',
        attention: s1 && ['practice', 'work', 'lure'].includes(step ?? ''),
        use: () => open('monitor-rin', 'mail'),
      });
      const ph = deskWorld(d, DESK_PARTS.phone);
      const ringing = v.phone.ringing !== 'none' && v.phone.ringing !== 'helpdesk';
      list.push({
        id: 'phone-rin', label: 'Desk phone · ext. 4431', verb: ringing ? 'Answer' : 'Use phone',
        center: [ph[0], 0.83, ph[2]], half: [0.13, 0.08, 0.12],
        enabled: seat === 'employee',
        reason: 'That is Rin\'s desk phone.',
        attention: seat === 'employee' && ringing,
        use: () => { if (ringing && !v.phone.offHook) act('PHONE_PICKUP'); open('phone-rin', 'phone', 'rin'); },
      });
    } else if (d.id !== 'spare') {
      const mon = deskWorld(d, DESK_PARTS.monitor);
      list.push({
        id: `monitor-${d.id}`, label: `${d.label.replace("'s desk", "'s")} monitor`, verb: 'Look at screen',
        center: [mon[0], 1.05, mon[2]], half: [0.32, 0.22, 0.12], enabled: true,
        use: () => open(`monitor-${d.id}`, 'desktop', d.id),
      });
    }
  }

  // ── people
  for (const id of ['amina', 'daniel', 'rin']) {
    if (id === 'rin' && (playerIsRin || coop)) continue; // Rin is the player (or the partner) here
    const sp = personSpot(v, id);
    const name = id === 'amina' ? 'Amina Rahman' : id === 'daniel' ? 'Daniel Wong' : 'Rin Hassan';
    const isSubject = id === subject && !s1;
    const welcomeWait = s1 && id === 'amina' && !v.stage1.welcomed;
    list.push({
      id: `npc-${id}`, label: name, verb: 'Talk',
      // the whole figure, head to shoes, so a click anywhere on the person works
      center: [sp.pos[0], sp.seated ? 0.86 : 0.98, sp.pos[2]], half: [0.32, sp.seated ? 0.6 : 0.96, 0.32],
      enabled: true,
      attention: welcomeWait || (step === 'meet' && isSubject && seat === 'employee'),
      use: () => {
        if (s1 && id === 'amina') { act('TALK', 'amina'); open(`npc-${id}`, 'talk', id); return; }
        open(`npc-${id}`, 'talk', id);
        if (isSubject) act('TALK', id);
        else if (id === 'daniel' && !s1) act('TALK', 'daniel');
      },
    });
  }

  list.push(...deskProps(v));

  // ── security desk
  const sd = SECDESK.pos;
  list.push({
    id: 'secdesk', label: 'Security desk · three monitors', verb: 'Sit and use',
    center: [sd[0], 1.12, sd[1] - 0.25], half: [0.95, 0.3, 0.25],
    enabled: seat === 'trainee',
    reason: 'That needs IT security access. Your role is to report and verify, not administer systems.',
    attention: seat === 'trainee' && (step === 'spot' || step === 'meet' || step === 'practice' || (s1 && v.stage1.reported)),
    use: () => open('secdesk', 'console'),
  });
  list.push({
    id: 'phone-sec', label: 'Security desk phone · ext. 4400', verb: v.phone.ringing === 'helpdesk' && seat === 'trainee' ? 'Answer' : 'Use phone',
    center: [sd[0] + 0.85, 0.83, sd[1] + 0.05], half: [0.13, 0.08, 0.12],
    enabled: seat === 'trainee',
    reason: 'The security desk phone is IT\'s line.',
    attention: seat === 'trainee' && (v.phone.ringing === 'helpdesk' || step === 'welcome-call'),
    use: () => { if (v.phone.ringing === 'helpdesk' && !v.phone.offHook) act('PHONE_PICKUP'); open('phone-sec', 'phone', 'sec'); },
  });
  list.push({
    id: 'handover', label: 'Shift handover note', verb: 'Read',
    center: [sd[0] - 0.75, 0.79, sd[1] + 0.12], half: [0.16, 0.05, 0.12],
    enabled: true,
    attention: coop && seat === 'trainee' && !v.stage1.handoverRead,
    use: () => { open('handover', 'guide', 'handover'); if (coop && seat === 'trainee' && s1) act('READ_HANDOVER'); },
  });

  // ── wall display, poster, field guide board, closet, coffee
  list.push({
    id: 'wall', label: 'Operations display', verb: 'Read',
    center: [2.2, 1.75, -4.92], half: [0.95, 0.55, 0.08], enabled: true,
    use: () => { open('wall', 'wall'); if (!s1) act('INSPECT', 'wall.alerts'); },
  });
  list.push({
    id: 'poster', label: 'Reporting policy poster', verb: 'Read',
    center: [-1.3, 1.6, -4.93], half: [0.35, 0.45, 0.08], enabled: true,
    use: () => open('poster', 'guide', 'policy'),
  });
  list.push({
    id: 'board', label: 'Threat field guide board', verb: 'Study',
    center: [6.93, 1.55, -1.6], half: [0.08, 0.55, 0.9], enabled: true,
    use: () => open('board', 'guide', 'threats'),
  });
  list.push({
    id: 'switch', label: 'Floor 3 access switch', verb: 'Open panel',
    center: SWITCH_POS, half: [0.15, 0.35, 0.5],
    enabled: seat === 'trainee' && !s1,
    reason: s1 ? 'Nothing to change on the network.' : 'Only authorised IT staff can change the network.',
    attention: step === 'respond',
    use: () => { open('switch', 'closet'); act('INSPECT', 'closet.panel'); },
  });
  list.push({
    id: 'coffee', label: 'Coffee machine', verb: 'Make coffee',
    center: [0.1, 1.05, 4.62], half: [0.2, 0.2, 0.2], enabled: true,
    use: () => { sfx('typing-burst', { volume: 0.25, pos: [0.1, 1, 4.6], rate: 0.6 }); useGame.getState().toast('Kopi, no sugar. Payroll Friday needs it.'); },
  });

  // Hands-on lessons: exactly one thing in the room is marked, the one the current step needs.
  const ht = handsTargetId(v);
  if (ht) for (const x of list) x.attention = x.id === ht;
  return list;
}

/** Ray vs axis-aligned box (slab test). Returns distance or -1. */
export function rayBox(o: V3, d: V3, c: V3, h: V3): number {
  let tmin = -Infinity, tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    const lo = c[i] - h[i], hi = c[i] + h[i];
    if (Math.abs(d[i]) < 1e-8) { if (o[i] < lo || o[i] > hi) return -1; continue; }
    let t1 = (lo - o[i]) / d[i], t2 = (hi - o[i]) / d[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmax < 0 ? -1 : Math.max(tmin, 0);
}

/** Hands-on lesson path: the single object the current step is about. */
export function handsTargetId(v: ClientView): string | undefined {
  if (v.tutorial.steps !== 'hands' || v.stage !== 'stage2') return undefined;
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const tower = `tower-${v.subject}`;
  switch (step) {
    case 'h-account': case 'h-audit': case 'h-purge': return 'secdesk';
    case 'h-meet': return `npc-${v.subject}`;
    case 'h-witness': return `npc-${v.subject === 'rin' ? 'amina' : 'rin'}`;
    case 'h-daniel': return 'npc-daniel';
    case 'h-scene': case 'h-bag': return tower;
    case 'h-cut': return 'switch';
    case 'h-recover': return 'tower-spare';
    default: return v.employees[v.subject]?.canWork ? 'secdesk' : 'tower-spare';
  }
}
