import type { MapKey, MapDefinition } from './types';
import { DOWNTOWN } from './downtown';
import { FOUNDRY } from './foundry';
import { COURTYARD } from './courtyard';
import { BUNKER } from './bunker';
import { JUNGLE } from './jungle';
export * from './types';

export const MAPS: Record<MapKey, MapDefinition> = {
  downtown: DOWNTOWN,
  foundry: FOUNDRY,
  courtyard: COURTYARD,
  bunker: BUNKER,
  jungle: JUNGLE,
};
export const MAP_KEYS = Object.keys(MAPS) as MapKey[];
export const DEFAULT_MAP: MapKey = 'downtown';
export function isMapKey(v: unknown): v is MapKey {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(MAPS, v);
}
