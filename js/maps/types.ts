// Arena definitions. Pure data: world/map.ts turns these into geometry and collision.
// Every map is a square arena with an outer border.

export type MapKey = 'foundry' | 'courtyard' | 'bunker' | 'jungle' | 'downtown';
export type MapStyle = 'factory' | 'jungle' | 'city';

// [x, z, width, depth, baseY?, topY?] footprint of a collision wall (world units).
// base/top default to the ground and the normal arena wall height.
export type Wall = [number, number, number, number, number?, number?];

// A solid, walkable slab. `top` is the walking surface; `base` is its underside.
export interface SlabDef {
  x: number;
  z: number;
  width: number;
  depth: number;
  base: number;
  top: number;
}

// A straight ramp. `yMin`/`yMax` are the surface heights at the low/high end of
// `axis` (min coordinate / max coordinate). `steps` renders a stepped staircase
// (collision still follows the smooth ramp).
export interface RampDef {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  yMin: number;
  yMax: number;
  steps?: boolean;
}

// A glass pane filling a window opening (decor only, bullets pass through).
export interface WindowDef {
  x: number;
  z: number;
  length: number;
  height: number;
  y: number;
  axis: 'x' | 'z';
}

// An opening in the ground plane. Its floor is a walkable slab at `floorY`.
export interface PitDef {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export type PropKind = 'tree' | 'rock' | 'bush' | 'crate' | 'barrier' | 'streetlight';

export interface PropDef {
  kind: PropKind;
  x: number;
  z: number;
  y?: number;
  rot?: number;
  scale?: number;
}

export interface MapTheme {
  floor: number;
  wall: number;
  accent: number;
  fog: number;
  skyHorizon: number;
  skyTop: number;
}

export interface SpawnPointDef {
  x: number;
  z: number;
  yaw: number;
}

export interface MapDefinition {
  id: MapKey;
  name: string;
  desc: string;
  style: MapStyle;
  size: number; // arena is size x size metres
  teamSpawns?: [SpawnPointDef[], SpawnPointDef[]];
  walls: Wall[]; // includes the outer border
  slabs: SlabDef[];
  ramps: RampDef[];
  pits: PitDef[];
  windows: WindowDef[];
  props: PropDef[];
  theme: MapTheme;
}

