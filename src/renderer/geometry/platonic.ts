import { convexSolid } from './polyhedron.ts';
import type { Solid, Vec3 } from '../types.ts';

export type PlatonicSolid = 'tetrahedron' | 'cube' | 'octahedron' | 'dodecahedron' | 'icosahedron';

const PHI = (1 + Math.sqrt(5)) / 2;

/** Every combination of plus and minus on the non-zero entries. */
function signed([x, y, z]: Vec3): Vec3[] {
  const flip = (n: number) => (n === 0 ? [0] : [n, -n]);
  return flip(x).flatMap((a) => flip(y).flatMap((b) => flip(z).map((c): Vec3 => [a, b, c])));
}

export const PLATONIC_CORNERS: Record<PlatonicSolid, Vec3[]> = {
  tetrahedron: [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ],
  cube: signed([1, 1, 1]),
  octahedron: [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  dodecahedron: [
    ...signed([1, 1, 1]),
    ...signed([0, 1 / PHI, PHI]),
    ...signed([1 / PHI, PHI, 0]),
    ...signed([PHI, 0, 1 / PHI]),
  ],
  icosahedron: [...signed([0, 1, PHI]), ...signed([1, PHI, 0]), ...signed([PHI, 0, 1])],
};

export interface PlatonicOptions {
  solid: PlatonicSolid;
  /** Distance from the middle to each corner. */
  radius: number;
}

export function generatePlatonic({ solid, radius }: PlatonicOptions): Solid {
  return convexSolid(PLATONIC_CORNERS[solid], radius);
}
