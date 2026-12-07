import { MAPS, MAP_KEYS } from '../maps/definitions';
import { getSelectedMapKey, setSelectedMap } from '../maps/selection';
import { applyMap } from '../world/map';
import { buildDialogPicker } from './dialog-picker';

export function buildMapPicker(): HTMLElement {
  const options = MAP_KEYS.map((key) => ({
    key,
    name: MAPS[key].name,
    description: MAPS[key].desc,
  }));
  return buildDialogPicker({
    label: 'CHOOSE YOUR MAP',
    options,
    getSelected: getSelectedMapKey,
    onSelect: (key) => {
      setSelectedMap(key);
      applyMap(key);
    },
  });
}
