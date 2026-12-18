import { generateDome } from '../geometry/dome.ts';
import { generateHexDome } from '../geometry/hexDome.ts';
import { FRACTIONS, HEX_FRACTIONS, pickFraction, type Option } from '../geometry/presets.ts';
import { labelOf, type Control, type Params, type ShapeDef } from './types.ts';

const RING_FIRST = 'Join the bottom row into a ring, then work upwards and finish at the top.';

const frequencies = (table: Record<string, Option[]>): Option[] =>
  Object.keys(table).map((v) => [v, `${v}V`]);

/** A new frequency keeps the cut with the same name, or the closest one it has. */
const keepCut =
  (table: Record<string, Option[]>) =>
  (next: Params, previous: Params): Params => ({
    ...next,
    cut: pickFraction(table[next.frequency], labelOf(table[previous.frequency], previous.cut))[0],
  });

const controls = (table: Record<string, Option[]>): Control[] => [
  {
    key: 'frequency',
    label: 'Frequency',
    options: () => frequencies(table),
    onChange: keepCut(table),
  },
  { key: 'cut', label: 'Dome fraction', options: (p) => table[p.frequency] },
];

export const dome: ShapeDef = {
  id: 'dome',
  label: 'Geodesic',
  coverName: 'Geodesic dome',
  defaults: { frequency: '3', cut: '0.625' },
  controls: controls(FRACTIONS),
  generate: (p, radius) => generateDome({ frequency: Number(p.frequency), radius, fraction: Number(p.cut) }),
  describe: (p) => `${p.frequency}V ${labelOf(FRACTIONS[p.frequency], p.cut)}`,
  order: () => RING_FIRST,
};

export const hexDome: ShapeDef = {
  id: 'hex-dome',
  label: 'Hex dome',
  defaults: { frequency: '3', cut: '-0.25' },
  controls: controls(HEX_FRACTIONS),
  generate: (p, radius) => generateHexDome({ frequency: Number(p.frequency), radius, cut: Number(p.cut) }),
  describe: (p) => `${p.frequency}V ${labelOf(HEX_FRACTIONS[p.frequency], p.cut)}`,
  order: () => RING_FIRST,
};
