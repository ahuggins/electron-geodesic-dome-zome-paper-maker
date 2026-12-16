import { generateDome } from '../src/renderer/geometry/dome.ts';
import { generateZome } from '../src/renderer/geometry/zome.ts';
import { generateHexDome } from '../src/renderer/geometry/hexDome.ts';
import { generateYurt } from '../src/renderer/geometry/yurt.ts';
import { FRACTIONS, HEX_FRACTIONS } from '../src/renderer/geometry/presets.ts';
import type { Solid } from '../src/renderer/types.ts';

export const domes = Object.entries(FRACTIONS).flatMap(([frequency, options]) =>
  options.map(([fraction]) => ({
    name: `${frequency}V dome, fraction ${fraction}`,
    closed: fraction === '1',
    data: generateDome({ frequency: Number(frequency), radius: 15, fraction: Number(fraction) }),
  })),
);

export const zomes = [8, 10, 12].flatMap((sides) =>
  [45, 54.7, 63.4].flatMap((slope) =>
    Array.from({ length: sides - 1 }, (_, i) => ({
      name: `${sides}-sided zome, ${slope} degrees, ${i + 2} levels`,
      sides,
      closed: i + 2 === sides,
      data: generateZome({ sides, slope, levels: i + 2, radius: 15 }),
    })),
  ),
);

export const hexDomes = Object.entries(HEX_FRACTIONS).flatMap(([frequency, options]) =>
  options.map(([cut, label]) => ({
    name: `${frequency}V hex dome, ${label}`,
    closed: label === 'Full sphere',
    data: generateHexDome({ frequency: Number(frequency), radius: 15, cut: Number(cut) }),
  })),
);

export const yurts = [8, 12, 16].flatMap((sides) =>
  [0.15, 0.25, 0.35].flatMap((wall) =>
    [20, 30, 40].map((pitch) => ({
      name: `${sides}-sided yurt, wall ${wall}, ${pitch} degrees`,
      sides,
      closed: false,
      data: generateYurt({ sides, wall, pitch, radius: 15 }),
    })),
  ),
);

// The shapes used to test flattening and page layout.
export const samples = [
  ...domes,
  ...zomes.filter((z) => z.name.includes('54.7 degrees, 6 levels')),
  ...hexDomes,
  ...yurts.filter((y) => y.name.includes('wall 0.35, 40')),
];

// Vertices on edges that belong to only one face, i.e. the open base.
export function baseVertices({ vertices, faces }: Solid) {
  const uses = new Map<string, number>();
  for (const face of faces) {
    face.forEach((a, i) => {
      const key = [a, face[(i + 1) % face.length]].sort((x, y) => x - y).join('_');
      uses.set(key, (uses.get(key) || 0) + 1);
    });
  }
  const ids = [...uses].filter(([, n]) => n === 1).flatMap(([key]) => key.split('_'));
  return [...new Set(ids)].map((i) => vertices[Number(i)]);
}
