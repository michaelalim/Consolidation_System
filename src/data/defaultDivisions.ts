import { Division } from '../types/fs';
import { IS_FUNDS_APP } from '../appVariant';

/** Region app: the Regional Office and the Schools Division Offices. */
const REGION_OFFICES: Division[] = [
  { id: 'ro-vi', name: 'Regional Office VI', isDefault: true },
  { id: 'iloilo-div', name: 'Iloilo Division', isDefault: true },
  { id: 'iloilo-city-div', name: 'Iloilo City Division', isDefault: true },
  { id: 'passi-city-div', name: 'Passi City Division', isDefault: true },
  { id: 'guimaras-div', name: 'Guimaras Division', isDefault: true },
  { id: 'antique-div', name: 'Antique Division', isDefault: true },
  { id: 'aklan-div', name: 'Aklan Division', isDefault: true },
  { id: 'capiz-div', name: 'Capiz Division', isDefault: true },
  { id: 'roxas-div', name: 'Roxas Division', isDefault: true },
];

/** Funds app: the Regional Office's funds. More can be added in Settings → Funds. */
const RO_FUNDS: Division[] = [
  { id: 'fund-regular', name: 'Regular Fund', isDefault: true },
  { id: 'fund-provident', name: 'Provident Fund', isDefault: true },
  { id: 'fund-relc', name: 'RELC Fund', isDefault: true },
  { id: 'fund-trust', name: 'Trust Fund', isDefault: true },
];

export const INITIAL_DIVISIONS: Division[] = IS_FUNDS_APP ? RO_FUNDS : REGION_OFFICES;
