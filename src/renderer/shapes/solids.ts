import { generatePlatonic, type PlatonicSolid } from '../geometry/platonic.ts';
import { generateArchimedean, type ArchimedeanSolid } from '../geometry/archimedean.ts';
import { generatePrism } from '../geometry/prism.ts';
import { generatePyramid } from '../geometry/pyramid.ts';
import { labelOf, type Option, type ShapeDef } from './types.ts';

const SOLIDS: Option[] = [
  ['tetrahedron', 'Tetrahedron'],
  ['cube', 'Cube'],
  ['octahedron', 'Octahedron'],
  ['dodecahedron', 'Dodecahedron'],
  ['icosahedron', 'Icosahedron'],
];

export const platonic: ShapeDef = {
  id: 'platonic',
  label: 'Platonic',
  coverName: 'Platonic solid',
  defaults: { solid: 'dodecahedron' },
  controls: [{ key: 'solid', label: 'Solid', columns: 2, options: () => SOLIDS }],
  generate: (p, radius) => generatePlatonic({ solid: p.solid as PlatonicSolid, radius }),
  describe: (p) => labelOf(SOLIDS, p.solid),
  order: () => 'Join panels edge to edge. Start with the base and work up, keeping a ring closed as you go.',
};

export const prism: ShapeDef = {
  id: 'prism',
  label: 'Prism',
  defaults: { sides: '6', height: '1' },
  controls: [
    {
      key: 'sides',
      label: 'Sides',
      columns: 6,
      options: () => ['3', '4', '5', '6', '8', '10', '12'].map((n): Option => [n, n]),
    },
    {
      key: 'height',
      label: 'Height',
      options: () => [
        ['0.5', 'Short'],
        ['1', 'Medium'],
        ['2', 'Tall'],
      ],
    },
  ],
  generate: (p, radius) => generatePrism({ sides: Number(p.sides), height: Number(p.height), radius }),
  describe: (p) => `${p.sides} sides`,
  order: () => 'Glue the side panels into a ring, then add the bottom, then close the top last.',
};

const ARCHIMEDEAN: Option[] = [
  ['truncated-tetrahedron', 'Truncated tetrahedron'],
  ['cuboctahedron', 'Cuboctahedron'],
  ['truncated-cube', 'Truncated cube'],
  ['truncated-octahedron', 'Truncated octahedron'],
  ['icosidodecahedron', 'Icosidodecahedron'],
  ['truncated-dodecahedron', 'Truncated dodecahedron'],
  ['truncated-icosahedron', 'Truncated icosahedron'],
];

export const archimedean: ShapeDef = {
  id: 'archimedean',
  label: 'Archimedean',
  coverName: 'Archimedean solid',
  defaults: { solid: 'truncated-icosahedron' },
  controls: [{ key: 'solid', label: 'Solid', columns: 2, options: () => ARCHIMEDEAN }],
  generate: (p, radius) => generateArchimedean({ solid: p.solid as ArchimedeanSolid, radius }),
  describe: (p) => labelOf(ARCHIMEDEAN, p.solid),
  order: () => 'Join panels edge to edge. Start with the base and work up, keeping a ring closed as you go.',
};

export const pyramid: ShapeDef = {
  id: 'pyramid',
  label: 'Pyramid',
  defaults: { sides: '4', height: '1' },
  controls: [
    {
      key: 'sides',
      label: 'Sides',
      columns: 6,
      options: () => ['3', '4', '5', '6', '8', '10', '12'].map((n): Option => [n, n]),
    },
    {
      key: 'height',
      label: 'Height',
      options: () => [
        ['0.5', 'Short'],
        ['1', 'Medium'],
        ['1.5', 'Tall'],
      ],
    },
  ],
  generate: (p, radius) => generatePyramid({ sides: Number(p.sides), height: Number(p.height), radius }),
  describe: (p) => `${p.sides} sides`,
  order: () => 'Glue the triangles into a ring around the point first, then add the base last.',
};
