import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { OUTFITS } from '../world/Characters';

/**
 * Dialogue portraits, rendered from the same Quaternius character GLBs the office uses.
 * One small offscreen WebGL renderer poses the figure (Idle clip), frames head and shoulders
 * from a 3/4 angle with a warm key and a speaker-tinted rim, renders once at 256px and caches
 * the PNG data URL per speaker. The renderer is released shortly after the last render.
 * Every person here is fictional.
 */
type Cast = {
  file: string;
  /** material-name fragment -> colour, matched like the in-world OUTFITS */
  colors: Record<string, string>;
  /** speaker colour for the rim light */
  rim: string;
  /** a call-centre headset (Marcus leaves a voicemail from off site) */
  headset?: boolean;
  /** unknown caller: unlit figure, rim only */
  silhouette?: boolean;
  /** camera yaw in radians (3/4 view), mirrored per person so portraits don't all face the same way */
  yaw?: number;
};

export const CAST: Record<string, Cast> = {
  amina: { file: 'suit-female', colors: OUTFITS.amina, rim: '#e8c48f', yaw: 0.5 },
  daniel: { file: 'casual-male', colors: OUTFITS.daniel, rim: '#8fb4d8', yaw: -0.5 },
  rin: { file: 'casual2-female', colors: OUTFITS.rin, rim: '#e8c48f', yaw: -0.45 },
  arif: { file: 'suit-male', colors: OUTFITS.arif, rim: '#7fd1c7', yaw: 0.45 },
  marcus: { file: 'casual-male', colors: { Shirt: '#2f6f69', Pants: '#33404a', Hair: '#1b1b1b', Skin: '#8a5a3f', Shoes: '#222' }, rim: '#7fd1c7', headset: true, yaw: 0.55 },
  priya: { file: 'casual2-female', colors: { Shirt: '#3f8f88', Pants: '#2e3946', Hair: '#120c0a', Skin: '#a26b4b', Shoes: '#222' }, rim: '#8fe0d6', yaw: -0.45 },
  huimin: { file: 'suit-female', colors: { Black: '#4e3d5c', Shirt: '#f0ecef', Details: '#b58fc9', Hair: '#0f0b0b', Skin: '#e3bc9c', Shoes: '#1a1a1a' }, rim: '#d2b4e6', yaw: 0.5 },
  lim: { file: 'suit-male', colors: { Black: '#262b31', Shirt: '#f2f2f0', Details: '#8e2f29', Hair: '#8a8a88', Skin: '#d6a986', Shoes: '#111' }, rim: '#f08a7f', yaw: -0.4 },
  payroll_office: { file: 'casual2-female', colors: { Shirt: '#7d8b96', Pants: '#2e3946', Hair: '#2a1a14', Skin: '#c4936f', Shoes: '#222' }, rim: '#c9d3db', yaw: 0.45 },
  scammer: { file: 'suit-male', colors: {}, rim: '#f0b24a', silhouette: true, yaw: -0.35 },
};

/** Speakers heard over a phone line get the call frame instead of the in-person card. */
export const ON_THE_LINE = new Set(['marcus', 'payroll_office', 'scammer']);

const SIZE = 256;
const ready = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
const gltfs = new Map<string, Promise<GLTF>>();
let renderer: THREE.WebGLRenderer | null = null;
let release = 0;

const loadGLTF = (file: string) => {
  let p = gltfs.get(file);
  if (!p) { p = new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/characters/${file}.glb`); gltfs.set(file, p); }
  return p;
};

function getRenderer() {
  clearTimeout(release);
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
  }
  // free the extra GL context once portraits stop being requested
  release = window.setTimeout(() => { renderer?.dispose(); renderer?.forceContextLoss(); renderer = null; }, 6000);
  return renderer;
}

/** World-space box of the vertices that the Head bone mostly drives (face, hair, hat). */
export function headBox(model: THREE.Object3D): THREE.Box3 | null {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  let found = false;
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const hi = m.skeleton.bones.findIndex((b) => b.name === 'Head');
    if (hi < 0) return;
    const idx = m.geometry.getAttribute('skinIndex');
    const w = m.geometry.getAttribute('skinWeight');
    for (let i = 0; i < idx.count; i++) {
      let best = 0, bi = -1;
      for (let k = 0; k < 4; k++) { const wk = w.getComponent(i, k); if (wk > best) { best = wk; bi = idx.getComponent(i, k); } }
      if (bi !== hi) continue;
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      box.expandByPoint(v);
      found = true;
    }
  });
  if (!found) return null;
  // long hair is skinned to the head too; cap the box to a head-shaped height from the crown down
  const s = box.getSize(new THREE.Vector3());
  box.min.y = Math.max(box.min.y, box.max.y - Math.max(s.x, s.z) * 0.85);
  return box;
}

function headset(head: THREE.Box3, yaw: number, rim: string) {
  const g = new THREE.Group();
  const size = head.getSize(new THREE.Vector3());
  const c = head.getCenter(new THREE.Vector3());
  const r = Math.max(size.x, size.z) * 0.53;
  const dark = new THREE.MeshStandardMaterial({ color: '#1c2226', roughness: 0.55, metalness: 0.2 });
  const accent = new THREE.MeshStandardMaterial({ color: rim, roughness: 0.5, emissive: rim, emissiveIntensity: 0.15 });
  // band over the crown, ear-to-ear
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.05, 8, 40, Math.PI), dark);
  band.position.set(c.x, c.y + size.y * 0.02, c.z);
  g.add(band);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.16, 24), dark);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(c.x + s * r, c.y + size.y * 0.02, c.z);
    g.add(cup);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, r * 0.03, 24), accent);
    pad.rotation.z = Math.PI / 2;
    pad.position.set(c.x + s * (r + r * 0.09), c.y + size.y * 0.02, c.z);
    g.add(pad);
  }
  // boom mic from the ear on the camera side toward the mouth
  const side = yaw >= 0 ? 1 : -1;
  const ear = new THREE.Vector3(c.x + side * r, c.y - size.y * 0.02, c.z);
  const mouth = new THREE.Vector3(c.x + side * r * 0.35, c.y - size.y * 0.3, c.z + size.z * 0.55);
  const curve = new THREE.QuadraticBezierCurve3(ear, new THREE.Vector3(c.x + side * r * 1.02, c.y - size.y * 0.28, c.z + size.z * 0.3), mouth);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, r * 0.035, 6), dark));
  const mic = new THREE.Mesh(new THREE.SphereGeometry(r * 0.08, 12, 10), dark);
  mic.position.copy(mouth);
  g.add(mic);
  return g;
}

async function render(id: string): Promise<string | null> {
  const cast = CAST[id];
  if (!cast || typeof document === 'undefined') return null;
  const gltf = await loadGLTF(cast.file);
  const model = skeletonClone(gltf.scene) as THREE.Object3D;
  const owned: Array<THREE.Material | THREE.BufferGeometry> = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = mats.map((mat) => {
      const c = (mat as THREE.MeshStandardMaterial).clone();
      owned.push(c);
      if (cast.silhouette) { c.color.set('#0c0f12'); c.roughness = 0.5; c.metalness = 0; return c; }
      const key = Object.keys(cast.colors).find((k) => c.name.toLowerCase().includes(k.toLowerCase()));
      if (key) c.color.set(cast.colors[key]);
      c.roughness = 0.75;
      return c;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });

  // hold the Idle pose (the bind pose is a T-pose)
  const mixer = new THREE.AnimationMixer(model);
  const clip = THREE.AnimationClip.findByName(gltf.animations, 'CharacterArmature|Idle');
  if (clip) { mixer.clipAction(clip).play(); mixer.update(1.1); }
  model.updateMatrixWorld(true);

  const scene = new THREE.Scene();
  scene.add(model);
  const head = headBox(model) ?? new THREE.Box3(new THREE.Vector3(-0.25, 1.15, -0.25), new THREE.Vector3(0.25, 1.7, 0.25));
  const hs = head.getSize(new THREE.Vector3());
  const hc = head.getCenter(new THREE.Vector3());
  const yaw = cast.yaw ?? 0.5;
  if (cast.headset) scene.add(headset(head, yaw, cast.rim));

  // head and shoulders: a little air above the hair, cut just under the collar
  const top = head.max.y + hs.y * 0.1;
  const bottom = head.min.y - hs.y * 0.62;
  const span = top - bottom;
  const fov = 22;
  const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.02;
  const aim = new THREE.Vector3(hc.x, (top + bottom) / 2, hc.z);
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.05, 20);
  cam.position.set(aim.x + Math.sin(yaw) * dist, aim.y + dist * 0.12, aim.z + Math.cos(yaw) * dist);
  cam.lookAt(aim);

  // soft key from the camera side and above, cool fill, speaker-tinted rim from behind
  const side = yaw >= 0 ? 1 : -1;
  scene.add(new THREE.HemisphereLight('#fff1e0', '#1a2228', cast.silhouette ? 0.08 : 0.9));
  const key = new THREE.DirectionalLight('#ffe6c8', cast.silhouette ? 0 : 2.4);
  key.position.set(aim.x + side * 1.4, aim.y + 1.6, aim.z + 2.2);
  const fill = new THREE.DirectionalLight('#9fc3e6', cast.silhouette ? 0 : 0.5);
  fill.position.set(aim.x - side * 2, aim.y + 0.2, aim.z + 1);
  const rim = new THREE.DirectionalLight(cast.rim, cast.silhouette ? 6 : 3.2);
  rim.position.set(aim.x - side * 1.6, aim.y + 1.2, aim.z - 2.4);
  const rim2 = new THREE.DirectionalLight(cast.rim, cast.silhouette ? 3 : 0);
  rim2.position.set(aim.x + side * 1.8, aim.y + 0.6, aim.z - 2);
  for (const l of [key, fill, rim, rim2]) { l.target.position.copy(aim); scene.add(l, l.target); }

  const r = getRenderer();
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');

  mixer.stopAllAction();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !owned.includes(m.geometry) && !(m as THREE.SkinnedMesh).isSkinnedMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });
  for (const o of owned) o.dispose();
  return url;
}

/** Cached data URL if this speaker's portrait is already rendered. */
export const portraitNow = (id: string) => ready.get(id);

export function portrait(id: string): Promise<string | null> {
  const hit = ready.get(id);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(id);
  if (!p) {
    p = render(id).then((u) => { if (u) ready.set(id, u); return u; }).catch(() => null);
    pending.set(id, p);
  }
  return p;
}

/** Warm the whole cast in the background so speaker changes never wait on a render. */
export function warmPortraits() {
  let i = 0;
  const ids = Object.keys(CAST);
  const step = () => { const id = ids[i++]; if (!id) return; void portrait(id).then(() => setTimeout(step, 30)); };
  step();
}

if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__portrait = portrait;
