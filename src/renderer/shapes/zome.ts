import { generateZome } from '../geometry/zome.ts';
import type { ShapeDef } from './types.ts';

const levelOptions = (sides: string) =>
  Array.from({ length: Number(sides) - 1 }, (_, i): [string, string] => {
    const levels = i + 2;
    return [String(levels), levels === Number(sides) ? 'Full' : String(levels)];
  });

export const zome: ShapeDef = {
  id: 'zome',
  label: 'Zome',
  defaults: { sides: '10', slope: '54.7', levels: '6' },
  controls: [
    {
      key: 'sides',
      label: 'Sides',
      columns: 6,
      options: () => ['8', '10', '12', '14', '16', '20'].map((n): [string, string] => [n, n]),
      // Half the sides is a sensible height for any number of them.
      onChange: (next) => ({ ...next, levels: String(Number(next.sides) / 2 + 1) }),
    },
    {
      key: 'slope',
      label: 'Slope',
      options: () => [
        ['45', '45°'],
        ['54.7', '55°'],
        ['63.4', '63°'],
      ],
    },
    { key: 'levels', label: 'Height (levels)', columns: 6, options: (p) => levelOptions(p.sides) },
  ],
  generate: (p, radius) =>
    generateZome({ sides: Number(p.sides), slope: Number(p.slope), levels: Number(p.levels), radius }),
  describe: (p) => `${p.sides} sides, ${p.levels} levels`,
  order: ({ topDot }) =>
    `Start with Row 1 around the top point and work down.${topDot ? ' Point the corner with the dot upwards.' : ''}`,
  topDown: true,
  topDot: true,
};
