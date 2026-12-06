// One floor of Merbau University Finance, Level 3. Metres. x: west(-) → east(+), z: north(-) → south(+).
export type V3 = [number, number, number];

export const ROOM = { minX: -7, maxX: 7, minZ: -5, maxZ: 5, h: 2.8 };
export const EYE = 1.62;

export interface DeskDef { id: string; owner: string; asset: string; pos: [number, number]; rotY: number; label: string }

/** rotY 0: the seated user is on the +z side, facing -z (toward the monitor). */
export const DESKS: DeskDef[] = [
  { id: 'rin', owner: 'rin', asset: 'UA-1147', pos: [-1.3, 0.4], rotY: 0, label: "Rin's desk" },
  { id: 'amina', owner: 'amina', asset: 'UA-1417', pos: [-3.6, 0.4], rotY: 0, label: "Amina's desk" },
  { id: 'daniel', owner: 'daniel', asset: 'UA-1174', pos: [1.6, 0.4], rotY: 0, label: "Daniel's desk" },
  { id: 'spare', owner: '', asset: 'UA-1190', pos: [-4.9, 3.5], rotY: Math.PI / 2, label: 'Spare workstation' },
];

export const SECDESK = { pos: [4.6, -3.7] as [number, number], rotY: 0 };
export const CLOSET = { minX: 4.6, maxX: 7, minZ: 1.6, maxZ: 5, doorZ: [2.4, 3.4] as [number, number] };
export const SWITCH_POS: V3 = [6.88, 1.25, 3.3];

/** Local offsets on a desk (desk frame: +z toward the sitter). */
export const DESK_PARTS = {
  monitor: [0, 0.77, -0.18] as V3,
  phone: [0.52, 0.77, -0.05] as V3,
  // on the floor beside the desk (not hidden under it), so the camera views can show it
  tower: [-0.92, 0, -0.05] as V3,
  chair: [0, 0, 0.62] as V3,
  stand: [0, 0, 1.05] as V3,
};

export function deskWorld(d: { pos: [number, number]; rotY: number }, local: V3): V3 {
  const c = Math.cos(d.rotY), s = Math.sin(d.rotY);
  return [d.pos[0] + local[0] * c + local[2] * s, local[1], d.pos[1] - local[0] * s + local[2] * c];
}

export const deskOf = (id: string) => DESKS.find((d) => d.id === id)!;

/** Where people stand or sit. */
export const SPOTS: Record<string, { pos: V3; rotY: number }> = {
  'rin.desk': { pos: deskWorld(deskOf('rin'), [0, 0, 0.62]), rotY: Math.PI },
  'amina.desk': { pos: deskWorld(deskOf('amina'), [0, 0, 0.62]), rotY: Math.PI },
  'daniel.desk': { pos: deskWorld(deskOf('daniel'), [0, 0, 0.62]), rotY: Math.PI },
  'spare.desk': { pos: deskWorld(deskOf('spare'), [0, 0, 0.62]), rotY: -Math.PI / 2 },
  'amina.welcome': { pos: [0.15, 0, -0.55], rotY: -0.59 },
  secdesk: { pos: [3.4, 0, -2.6], rotY: 2.4 },
};

/** Collision boxes (xz rectangles) the player cannot walk through. */
export const COLLIDERS: Array<[number, number, number, number]> = (() => {
  const boxes: Array<[number, number, number, number]> = [];
  for (const d of DESKS) {
    const w = 0.78, dd = 0.45;
    if (Math.abs(Math.sin(d.rotY)) > 0.5) boxes.push([d.pos[0] - dd, d.pos[1] - w, d.pos[0] + dd, d.pos[1] + w]);
    else boxes.push([d.pos[0] - w, d.pos[1] - dd, d.pos[0] + w, d.pos[1] + dd]);
  }
  boxes.push([3.4, -4.95, 5.9, -3.25]); // security desk
  // closet walls (west wall with a door gap, north wall)
  boxes.push([CLOSET.minX - 0.06, CLOSET.minZ, CLOSET.minX + 0.06, CLOSET.doorZ[0]]);
  boxes.push([CLOSET.minX - 0.06, CLOSET.doorZ[1], CLOSET.minX + 0.06, CLOSET.maxZ]);
  boxes.push([CLOSET.minX, CLOSET.minZ - 0.06, CLOSET.maxX, CLOSET.minZ + 0.06]);
  boxes.push([6.4, 2.6, 7, 4.1]); // rack
  boxes.push([-1.0, 4.25, 1.2, 5]); // coffee counter
  boxes.push([-7, -5, -6.6, -3.4]); // filing cabinets
  boxes.push([-6.9, 1.6, -5.9, 2.4]); // plants
  return boxes;
})();

export const PLAYER_START = {
  stage1: { pos: [-1.3, EYE, 1.55] as V3, yaw: 0, pitch: -0.12 },
  secdesk: { pos: [4.4, EYE, -2.4] as V3, yaw: 0, pitch: -0.12 },
};

/** FNAF-style fixed viewpoints: pick a camera, then click what you see. Walking stays optional. */
export interface Station {
  id: string; label: string; pos: V3; yaw: number; pitch: number; for: Array<'employee' | 'trainee'>;
  /** Distance (m) to the thing this view is for, and how far a narrow screen may step back (m). */
  dist?: number; back?: number;
  /** Height gained per metre stepped back (looks over desks instead of into them). */
  lift?: number;
}
export const STATIONS: Station[] = [
  { id: 'desk', label: 'My desk', pos: [-1.3, 1.3, 1.05], yaw: 0, pitch: -0.29, for: ['employee'] },
  { id: 'amina', label: 'Amina', pos: [-1.9, 1.45, 1.35], yaw: 1.38, pitch: -0.15, for: ['employee'] },
  { id: 'daniel', label: 'Daniel', pos: [0.2, 1.5, 1.5], yaw: -1.24, pitch: -0.2, for: ['employee'] },
  { id: 'secdesk', label: 'Security desk', pos: [4.6, 1.42, -2.55], yaw: 0, pitch: -0.24, for: ['trainee'], dist: 1.45, back: 1.1 },
  // the reporter's monitor and the tower beside the desk, both in frame (x is shifted per desk in Player)
  { id: 'subject', label: 'Reporter\'s PC', pos: [-4.3, 1.62, 2.0], yaw: -0.1, pitch: -0.6, for: ['trainee'], dist: 1.6, back: 0.9, lift: 0.2 },
  { id: 'closet', label: 'Network closet', pos: [4.95, 1.45, 3.3], yaw: -Math.PI / 2, pitch: -0.1, for: ['trainee'], dist: 1.6, back: 0.2 },
  { id: 'spare', label: 'Spare PC', pos: [-3.55, 1.62, 4.6], yaw: 1.136, pitch: -0.58, for: ['trainee'], dist: 1.75, back: 0.9, lift: 0.2 },
  { id: 'office', label: 'Whole office', pos: [-6.3, 2.3, 4.4], yaw: -0.91, pitch: -0.3, for: ['employee', 'trainee'], dist: 6, back: 0 },
];
