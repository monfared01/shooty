// Keyframe tracks for weapon animations. Each track is a list of [time, value]
// pairs with time in 0..1 (0..1 spans the weapon's reloadTime). Values are
// eased between neighbouring keys.
import * as THREE from 'three';

// Left-hand grip point relative to the mag centre (model space).
export const MAG_GRIP = new THREE.Vector3(-0.04, 0.05, 0.02);
// Where the hand pulls the old mag to before letting go (relative to the seat).
const PULL_OFF = new THREE.Vector3(0, -0.1, 0.04);
// Magazine pouch, below and left of the mag well (out of view).
const POUCH_OFF = new THREE.Vector3(-0.14, -0.42, 0.12);
// Small tap of the hand on the mag after seating.
const TAP_OFF = new THREE.Vector3(0, -0.012, 0.01);

// Reload timeline (fractions of reloadTime):
//   0.00-0.22  gun tilts in, left hand reaches the mag and grabs it
//   0.22-0.36  hand pulls the old mag out of the well
//   0.36-0.50  old mag is released and drops away (fades out, then hidden)
//   0.46-0.54  hand fetches a new mag from the pouch
//   0.54-0.70  hand carries the new mag up to the well
//   0.70-0.80  new mag is pushed up into the well, seat bump, then the rest mag is shown
//   0.80-0.86  hand seats the magazine
//   0.86-0.94  hand racks the charging handle / bolt
const T_GRAB = 0.16;
const T_RELEASE = 0.27;
const T_GONE = 0.38;
const T_SEAT = 0.6;

export type MagState = 'seat' | 'held' | 'drop' | 'gone';
export type HandPoint = 'rest' | 'grip' | 'pull' | 'pouch' | 'tap' | 'bolt';
type Track = ReadonlyArray<readonly [number, number]>;
type NameTrack = ReadonlyArray<readonly [number, HandPoint]>;

export interface ReloadPose {
  tilt: number;
  slide: number;
  hand: { a: HandPoint; b: HandPoint; u: number };
  boltHand: 'left' | 'right';
  insert: number;
  bump: number;
  mag: MagState; // old mag: 'seat' | 'held' | 'drop' | 'gone'
  dropT: number; // 0..1 while dropping
  newMag: boolean; // new mag is in the hand / being inserted
}

// Weapon model userData read by applyReloadPose (set when the model is built)
interface WeaponUserData {
  magBasePos: THREE.Vector3;
  leftHandBasePos: THREE.Vector3;
  rightHandBasePos?: THREE.Vector3;
  slideBasePos: THREE.Vector3;
  leftHand?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  mag?: THREE.Object3D;
  newMag?: THREE.Object3D;
  slide?: THREE.Object3D;
  slideTravel?: number;
  boltPoint?: THREE.Vector3;
  reloadHandOffset?: THREE.Vector3;
  boltHand?: 'left' | 'right';
}

function ease(a: number, b: number, u: number): number {
  const s = u * u * (3 - 2 * u);
  return a + (b - a) * s;
}

function sampleTrack(keys: Track, t: number): number {
  if (t <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]!;
    if (t <= t1) {
      const [t0, v0] = keys[i - 1]!;
      return ease(v0, v1, (t - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1]![1];
}

// Named-point track: returns the two surrounding key names and the eased blend.
function sampleNames(keys: NameTrack, t: number): { a: HandPoint; b: HandPoint; u: number } {
  if (t <= keys[0]![0]) return { a: keys[0]![1], b: keys[0]![1], u: 0 };
  for (let i = 1; i < keys.length; i++) {
    const [t1, n1] = keys[i]!;
    if (t <= t1) {
      const [t0, n0] = keys[i - 1]!;
      const u = (t - t0) / (t1 - t0);
      return { a: n0, b: n1, u: u * u * (3 - 2 * u) };
    }
  }
  const last = keys[keys.length - 1]![1];
  return { a: last, b: last, u: 0 };
}

const TRACKS: { tilt: Track; slide: Track; insert: Track; bump: Track } = {
  // gun tilts toward the player during the reload
  tilt: [
    [0, 0],
    [0.12, 1],
    [0.56, 1],
    [0.66, 0],
    [1, 0],
  ],
  // slide / charging handle racks back and returns
  slide: [
    [0, 0],
    [0.64, 0],
    [0.76, 1],
    [0.9, 1],
    [0.95, 0],
    [1, 0],
  ],
  // new mag dips while carried, then rises into the well
  insert: [
    [0, 0],
    [0.4, -0.12],
    [0.52, -0.12],
    [0.58, 0],
    [1, 0],
  ],
  // small seat bump, back to zero exactly at the swap so there is no pop
  bump: [
    [0, 0],
    [0.58, 0],
    [0.59, -0.012],
    [0.6, 0],
    [1, 0],
  ],
};

// Hand path. Names resolve to points in applyReloadPose.
const HAND: NameTrack = [
  [0, 'rest'],
  [0.1, 'grip'],
  [0.16, 'grip'],
  [0.23, 'pull'],
  [0.27, 'pull'],
  [0.35, 'pouch'],
  [0.4, 'pouch'],
  [0.52, 'grip'],
  [0.6, 'grip'],
  [0.65, 'grip'],
  [0.72, 'bolt'],
  [0.9, 'bolt'],
  [0.98, 'rest'],
  [0.99, 'rest'],
  [1, 'rest'],
];

const HAND_NO_BOLT: NameTrack = [
  ...HAND.filter(([time]) => time <= 0.65),
  [0.98, 'rest'],
  [1, 'rest'],
];

export function sampleReloadPose(
  t: number,
  boltHand: 'left' | 'right' = 'left',
  cycleBolt = true,
): ReloadPose {
  const u = Math.min(1, Math.max(0, t));
  let mag: MagState = 'seat';
  let dropT = 0;
  if (u >= T_GRAB && u < T_RELEASE) {
    mag = 'held';
  } else if (u >= T_RELEASE && u < T_GONE) {
    mag = 'drop';
    dropT = (u - T_RELEASE) / (T_GONE - T_RELEASE);
  } else if (u >= T_GONE && u < T_SEAT) {
    mag = 'gone';
  }
  return {
    tilt: sampleTrack(TRACKS.tilt, u),
    slide: cycleBolt ? sampleTrack(TRACKS.slide, u) : 0,
    hand: sampleNames(cycleBolt ? HAND : HAND_NO_BOLT, u),
    boltHand,
    insert: sampleTrack(TRACKS.insert, u),
    bump: sampleTrack(TRACKS.bump, u),
    mag,
    dropT,
    newMag: u >= T_GONE && u < T_SEAT,
  };
}

// Rest pose: everything back in place. Applied every frame while not reloading,
// so an interrupted reload resets cleanly.
export const REST_POSE: ReloadPose = sampleReloadPose(0);

export function sampleBoltPose(t: number, boltHand: 'left' | 'right' = 'left'): ReloadPose {
  const u = Math.min(1, Math.max(0, t));
  return {
    ...REST_POSE,
    hand: sampleNames(
      [
        [0, 'rest'],
        [0.2, 'bolt'],
        [0.68, 'bolt'],
        [1, 'rest'],
      ],
      u,
    ),
    boltHand,
    slide: sampleTrack(
      [
        [0, 0],
        [0.24, 0],
        [0.46, 1],
        [0.62, 1],
        [0.86, 0],
        [1, 0],
      ],
      u,
    ),
  };
}

const _grip = new THREE.Vector3();
const _pull = new THREE.Vector3();
const _pouch = new THREE.Vector3();
const _tap = new THREE.Vector3();
const _hand = new THREE.Vector3();

function setAlpha(obj: THREE.Object3D, a: number): void {
  obj.traverse((o: THREE.Object3D): void => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.material) {
      const mat = m.material as THREE.Material;
      mat.opacity = a;
      mat.transparent = a < 1;
    }
  });
}

// Drives the mags, the left hand, and the slide/bolt of a weapon model for one
// frame. Reads userData.mag, newMag, leftHand, slide, magBasePos,
// leftHandBasePos, slideBasePos and slideTravel.
export function applyReloadPose(model: THREE.Object3D, pose: ReloadPose, reloading: boolean): void {
  const ud = model.userData as WeaponUserData;
  const mb = ud.magBasePos;
  const hb = ud.leftHandBasePos;

  // hand target points, all relative to the rest mag seat
  const grip = _grip.copy(mb).add(MAG_GRIP);
  const handRest =
    pose.boltHand === 'right' && (pose.hand.a === 'bolt' || pose.hand.b === 'bolt')
      ? (ud.rightHandBasePos ?? hb)
      : hb;
  const pts: Record<HandPoint, THREE.Vector3> = {
    rest: handRest,
    grip,
    pull: _pull.copy(grip).add(PULL_OFF),
    pouch: _pouch.copy(mb).add(POUCH_OFF),
    tap: _tap.copy(grip).add(TAP_OFF),
    bolt: ud.boltPoint ?? hb,
  };
  const hand = _hand.copy(pts[pose.hand.a]).lerp(pts[pose.hand.b], pose.hand.u);
  // Bring the animated hand and the magazine it carries out from behind the
  // pistol, toward the camera, so the reload reads clearly in first person.
  if (reloading && (pose.hand.a !== 'rest' || pose.hand.b !== 'rest') && ud.reloadHandOffset)
    hand.add(ud.reloadHandOffset);
  const touchingBolt = pose.hand.a === 'bolt' || pose.hand.b === 'bolt';
  const reloadHand = pose.boltHand === 'right' && touchingBolt ? ud.rightHand : ud.leftHand;
  if (reloadHand) reloadHand.position.copy(hand);
  if (pose.boltHand === 'right' && !touchingBolt && ud.rightHandBasePos && ud.rightHand)
    ud.rightHand.position.copy(ud.rightHandBasePos);
  if (pose.boltHand === 'right' && touchingBolt && ud.leftHand && ud.leftHandBasePos)
    ud.leftHand.position.copy(ud.leftHandBasePos);

  // old mag
  const mag = ud.mag;
  if (mag) {
    mag.visible = pose.mag !== 'gone';
    if (pose.mag === 'seat') {
      mag.position.copy(mb);
    } else if (pose.mag === 'held') {
      mag.position.copy(hand).sub(MAG_GRIP);
    } else if (pose.mag === 'drop') {
      const d = pose.dropT;
      mag.position.copy(mb).add(PULL_OFF);
      mag.position.y -= 0.9 * d * d; // falls under gravity
      mag.position.z += 0.05 * d; // drifts toward the player
    }
    mag.rotation.z = pose.mag === 'drop' ? 0.5 * pose.dropT : 0;
    setAlpha(mag, pose.mag === 'drop' ? 1 - pose.dropT : 1);
  }

  // new mag: in the hand, then pushed up into the well
  const nm = ud.newMag;
  if (nm) {
    nm.visible = pose.newMag;
    if (pose.newMag) {
      nm.position.copy(hand).sub(MAG_GRIP);
      nm.position.y += pose.insert + pose.bump;
      nm.rotation.z = 0;
    }
  }

  // slide / charging handle
  const sl = ud.slide;
  if (sl) {
    sl.position.copy(ud.slideBasePos);
    sl.position.z += pose.slide * (ud.slideTravel ?? 0.04);
    sl.rotation.y = pose.slide * (ud.boltHand === 'right' ? -0.75 : 0);
  }
}
