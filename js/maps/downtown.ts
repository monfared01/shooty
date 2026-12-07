import { border, lowWall } from './geometry';
import type { MapDefinition, Wall, SlabDef, RampDef, PitDef, WindowDef, PropDef } from './types';

// ---------- parametric buildings (walls, windows, floors, roofs, basements) ----------

type Side = 'north' | 'south' | 'east' | 'west';

interface DoorSpec {
  side: Side;
  center: number; // local coordinate along the facade, measured from x0 / z0
  width: number;
  floor?: number; // 0 = ground floor (default)
}

interface BuildingSpec {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  storeys: number;
  floorHeight: number;
  thickness: number;
  doors: DoorSpec[];
  windows: boolean;
  windowWidth?: number;
  windowGap?: number;
  basement?: { depth: number; stair: RampDef };
}

interface BuildingParts {
  walls: Wall[];
  slabs: SlabDef[];
  ramps: RampDef[];
  pits: PitDef[];
  windows: WindowDef[];
}

interface Opening {
  start: number;
  end: number;
}

function segmentsBetween(a: number, b: number, openings: Opening[]): [number, number][] {
  const sorted = openings
    .map((o) => ({ start: Math.max(a, o.start), end: Math.min(b, o.end) }))
    .filter((o) => o.end > o.start)
    .sort((x, y) => x.start - y.start);
  const out: [number, number][] = [];
  let cursor = a;
  for (const o of sorted) {
    if (o.start > cursor) out.push([cursor, o.start]);
    cursor = Math.max(cursor, o.end);
  }
  if (cursor < b) out.push([cursor, b]);
  return out;
}

function windowRanges(len: number, w = 1.8, gap = 6): Opening[] {
  const count = Math.max(1, Math.round((len - 2) / (w + gap)));
  const total = count * w + (count - 1) * gap;
  const start = (len - total) / 2;
  return Array.from({ length: count }, (_, i) => {
    const a = start + i * (w + gap);
    return { start: a, end: a + w };
  });
}

function makeBuilding(spec: BuildingSpec): BuildingParts {
  const { x0, x1, z0, z1, storeys, floorHeight: H, thickness: t, doors, windows } = spec;
  const parts: BuildingParts = { walls: [], slabs: [], ramps: [], pits: [], windows: [] };
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const spanX = x1 - x0;
  const spanZ = z1 - z0;
  const sides: Side[] = ['north', 'south', 'east', 'west'];

  const sideSpan = (side: Side): [number, number] =>
    side === 'north' || side === 'south' ? [x0, x1] : [z0, z1];

  const wallAlong = (side: Side, a: number, b: number, y0: number, y1: number): Wall | null => {
    const len = b - a;
    if (len <= 0.001 || y1 <= y0) return null;
    const c = (a + b) / 2;
    if (side === 'north' || side === 'south') {
      return [c, side === 'north' ? z0 : z1, len, t, y0, y1];
    }
    return [side === 'west' ? x0 : x1, c, t, len, y0, y1];
  };

  const pushWall = (side: Side, a: number, b: number, y0: number, y1: number): void => {
    const w = wallAlong(side, a, b, y0, y1);
    if (w) parts.walls.push(w);
  };

  // Intermediate floors and the roof are solid slabs that double as ceilings.
  for (let f = 1; f <= storeys; f++) {
    const top = f * H;
    parts.slabs.push({
      x: cx,
      z: cz,
      width: spanX + t,
      depth: spanZ + t,
      base: top - 0.2,
      top,
    });
  }

  // Facades: solid lintel, sill and window-band strips with real openings.
  for (let f = 0; f < storeys; f++) {
    const base = f * H;
    const sillTop = base + 0.9;
    const winTop = base + 2.1;
    const lintelTop = base + H;

    for (const side of sides) {
      const [a, b] = sideSpan(side);
      const len = b - a;
      const floorDoors = doors
        .filter((d) => (d.floor ?? 0) === f && d.side === side)
        .map((d) => ({
          start: a + d.center - d.width / 2,
          end: a + d.center + d.width / 2,
        }));

      // Door openings cut the sill and window band; the lintel above stays.
      for (const [s, e] of segmentsBetween(a, b, floorDoors)) {
        pushWall(side, s, e, base, sillTop);
      }

      let winOpenings: Opening[] = [];
      if (windows) {
        winOpenings = windowRanges(len, spec.windowWidth, spec.windowGap)
          .map((w) => ({ start: a + w.start, end: a + w.end }))
          .filter((w) => !floorDoors.some((d) => w.start < d.end && w.end > d.start));
        for (const w of winOpenings) {
          parts.windows.push({
            x:
              side === 'north' || side === 'south'
                ? (w.start + w.end) / 2
                : side === 'west'
                  ? x0
                  : x1,
            z:
              side === 'north' || side === 'south'
                ? side === 'north'
                  ? z0
                  : z1
                : (w.start + w.end) / 2,
            length: w.end - w.start,
            height: winTop - sillTop,
            y: (sillTop + winTop) / 2,
            axis: side === 'north' || side === 'south' ? 'x' : 'z',
          });
        }
      }

      const bandOpenings = [...floorDoors, ...winOpenings];
      for (const [s, e] of segmentsBetween(a, b, bandOpenings)) {
        pushWall(side, s, e, sillTop, winTop);
      }
      pushWall(side, a, b, winTop, lintelTop);
    }
  }

  // Basement: sealed room under the footprint, reached by a stair through a hole.
  if (spec.basement) {
    const d = spec.basement.depth;
    parts.slabs.push({
      x: cx,
      z: cz,
      width: spanX + t,
      depth: spanZ + t,
      base: -d - 0.6,
      top: -d,
    });
    for (const side of sides) {
      const [a, b] = sideSpan(side);
      pushWall(side, a, b, -d - 0.3, 0);
    }
    const st = spec.basement.stair;
    parts.ramps.push({ ...st, steps: true });
    parts.pits.push({ minX: st.minX, maxX: st.maxX, minZ: st.minZ, maxZ: st.maxZ, floorY: -d });
  }

  return parts;
}

// A large city block with four different buildings and street cover between them.
const BUILDING_A = makeBuilding({
  x0: -36,
  x1: -22,
  z0: -30,
  z1: -16,
  storeys: 2,
  floorHeight: 3.2,
  thickness: 0.6,
  doors: [
    { side: 'south', center: 7, width: 3 },
    { side: 'east', center: 7, width: 3 },
    { side: 'north', center: 5, width: 5, floor: 1 }, // exterior stairs to floor 1
  ],
  windows: true,
  basement: {
    depth: 3,
    stair: { minX: -33, maxX: -29, minZ: -27, maxZ: -21, axis: 'z', yMin: -3, yMax: 0 },
  },
});

const BUILDING_B = makeBuilding({
  x0: 14,
  x1: 34,
  z0: -32,
  z1: -12,
  storeys: 3,
  floorHeight: 3.2,
  thickness: 0.6,
  doors: [
    { side: 'north', center: 10, width: 4 },
    { side: 'south', center: 10, width: 3 },
    { side: 'west', center: 10, width: 5, floor: 1 }, // exterior stairs to floor 1
  ],
  windows: true,
  basement: {
    depth: 3,
    stair: { minX: 18, maxX: 22, minZ: -26, maxZ: -20, axis: 'z', yMin: -3, yMax: 0 },
  },
});

// A wide single-storey warehouse with roll-up doors and no windows.
const BUILDING_C = makeBuilding({
  x0: -18,
  x1: 10,
  z0: 16,
  z1: 34,
  storeys: 1,
  floorHeight: 3.6,
  thickness: 0.6,
  doors: [
    { side: 'south', center: 14, width: 6 },
    { side: 'north', center: 14, width: 6 },
  ],
  windows: false,
});

// A small suburban house.
const BUILDING_D = makeBuilding({
  x0: 20,
  x1: 32,
  z0: 14,
  z1: 26,
  storeys: 1,
  floorHeight: 3.2,
  thickness: 0.6,
  doors: [
    { side: 'south', center: 6, width: 2.5 },
    { side: 'north', center: 6, width: 2.5 },
  ],
  windows: true,
});

const BUILDINGS = [BUILDING_A, BUILDING_B, BUILDING_C, BUILDING_D];

const DOWNTOWN_WALLS: Wall[] = [
  ...border(80),
  ...BUILDINGS.flatMap((b) => b.walls),
  // street cover / planters
  lowWall(-2, -6, 4, 1),
  lowWall(6, 4, 4, 1),
  lowWall(-8, 8, 1, 4),
  lowWall(8, 8, 1, 4),
  lowWall(-12, 0, 1, 5),
  lowWall(10, -2, 1, 5),
  lowWall(-6, -20, 5, 1),
  lowWall(2, -24, 5, 1),
];

const DOWNTOWN_SLABS: SlabDef[] = [
  ...BUILDINGS.flatMap((b) => b.slabs),
  // landing platforms at the top of the exterior staircases
  { x: -31, z: -30.8, width: 5, depth: 1, base: 3.0, top: 3.2 },
  { x: 13.7, z: -22, width: 1.2, depth: 5, base: 3.0, top: 3.2 },
];
const DOWNTOWN_RAMPS: RampDef[] = [
  ...BUILDINGS.flatMap((b) => b.ramps),
  // exterior staircases end at the landing platforms
  { minX: -33.5, maxX: -28.5, minZ: -37, maxZ: -31.3, axis: 'z', yMin: 0, yMax: 3.2, steps: true },
  { minX: 7, maxX: 13.1, minZ: -24.5, maxZ: -19.5, axis: 'x', yMin: 0, yMax: 3.2, steps: true },
];
const DOWNTOWN_PITS: PitDef[] = BUILDINGS.flatMap((b) => b.pits);
const DOWNTOWN_WINDOWS: WindowDef[] = BUILDINGS.flatMap((b) => b.windows);

const DOWNTOWN_PROPS: PropDef[] = [
  // street furniture
  { kind: 'streetlight', x: -20, z: -8 },
  { kind: 'streetlight', x: 0, z: -4 },
  { kind: 'streetlight', x: 10, z: 4 },
  { kind: 'streetlight', x: -10, z: 10 },
  { kind: 'streetlight', x: 2, z: -30 },
  { kind: 'barrier', x: -4, z: -8, rot: 0 },
  { kind: 'barrier', x: 6, z: 2, rot: 0.4 },
  { kind: 'barrier', x: -10, z: 6, rot: -0.3 },
  { kind: 'crate', x: 12, z: 8 },
  { kind: 'crate', x: 13, z: 8.8, scale: 0.8 },
  { kind: 'crate', x: -20, z: 14 },
  { kind: 'crate', x: -21, z: 15, scale: 0.9 },
  { kind: 'crate', x: 12, z: -14 },
  { kind: 'crate', x: -22, z: 0, scale: 0.9 },
  // upper-floor accents
  { kind: 'crate', x: -30, z: -24, y: 3.2, scale: 0.9 },
  { kind: 'barrier', x: -25, z: -19, y: 3.2, rot: 0.2, scale: 0.8 },
  { kind: 'crate', x: 24, z: -20, y: 3.2, scale: 0.9 },
  { kind: 'barrier', x: 30, z: -25, y: 3.2, rot: -0.4, scale: 0.8 },
  { kind: 'crate', x: 18, z: -15, y: 6.4, scale: 0.9 },
  // basement clutter (under the buildings)
  { kind: 'crate', x: -35, z: -18, y: -3, scale: 0.9 },
  { kind: 'crate', x: -24, z: -28, y: -3, scale: 0.8 },
  { kind: 'barrier', x: -24, z: -20, y: -3, rot: 0.5, scale: 0.9 },
  { kind: 'crate', x: 16, z: -29, y: -3 },
  { kind: 'crate', x: 32, z: -14, y: -3, scale: 0.8 },
  { kind: 'barrier', x: 30, z: -30, y: -3, rot: -0.4, scale: 0.9 },
];

export const DOWNTOWN: MapDefinition = {
  id: 'downtown',
  name: 'DOWNTOWN',
  desc: 'Two real two-storey buildings with staircases and basements',
  style: 'city',
  size: 80,
  teamSpawns: [
    [
      { x: -35, z: 34, yaw: 0 },
      { x: -27, z: 36, yaw: 0 },
      { x: -37, z: 25, yaw: 0 },
      { x: -30, z: 30, yaw: 0 },
    ],
    [
      { x: 35, z: -35, yaw: Math.PI },
      { x: 27, z: -37, yaw: Math.PI },
      { x: 37, z: -26, yaw: Math.PI },
      { x: 30, z: -37, yaw: Math.PI },
    ],
  ],
  walls: DOWNTOWN_WALLS,
  slabs: DOWNTOWN_SLABS,
  ramps: DOWNTOWN_RAMPS,
  pits: DOWNTOWN_PITS,
  windows: DOWNTOWN_WINDOWS,
  props: DOWNTOWN_PROPS,
  theme: {
    floor: 0x8c8f93,
    wall: 0x6e7480,
    accent: 0xffc24a,
    fog: 0x7c818b,
    skyHorizon: 0xb9a58f,
    skyTop: 0x26364f,
  },
};
