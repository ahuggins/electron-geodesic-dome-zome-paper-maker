import { generateYurt } from '../geometry/yurt.ts';
import type { ShapeDef } from './types.ts';

export const yurt: ShapeDef = {
  id: 'yurt',
  label: 'Yurt',
  defaults: { sides: '12', wall: '0.25', pitch: '30' },
  controls: [
    {
      key: 'sides',
      label: 'Sides',
      options: () => [
        ['8', '8'],
        ['12', '12'],
        ['16', '16'],
      ],
    },
    {
      key: 'wall',
      label: 'Wall height',
      options: () => [
        ['0.15', 'Low'],
        ['0.25', 'Medium'],
        ['0.35', 'Tall'],
      ],
    },
    {
      key: 'pitch',
      label: 'Roof slope',
      options: () => [
        ['20', '20°'],
        ['30', '30°'],
        ['40', '40°'],
      ],
    },
  ],
  generate: (p, radius) =>
    generateYurt({ sides: Number(p.sides), wall: Number(p.wall), pitch: Number(p.pitch), radius }),
  describe: (p) => `${p.sides} sides`,
  order: () => 'Glue the wall panels into a ring. Make the roof separately, then join it to the walls.',
};
