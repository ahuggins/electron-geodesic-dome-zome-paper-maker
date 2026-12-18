import { PLATONIC_CORNERS, type PlatonicSolid } from './platonic.ts';
import { convexFaces, convexSolid } from './polyhedron.ts';
import { add, scale, sub } from './vec3.ts';
import type { Solid, Vec3 } from '../types.ts';

export type ArchimedeanSolid =
  | 'truncated-tetrahedron'
  | 'cuboctahedron'
  | 'truncated-cube'
  | 'truncated-octahedron'
  | 'icosidodecahedron'
  | 'truncated-dodecahedron'
  | 'truncated-icosahedron';

/**
 * Each is a Platonic solid with its corners cut off, a share of the way along every edge.
 * The share that leaves every edge equal is 1 / (2 + 2 sin(half the angle at a corner)):
 * a third for triangles and squares meeting, a different one for the cube and the
 * dodecahedron. Cutting halfway leaves only the old edge midpoints.
 */
const CUTS: Record<ArchimedeanSolid, [from: PlatonicSolid, along: number]> = {
  'truncated-tetrahedron': ['tetrahedron', 1 / 3],
  cuboctahedron: ['cube', 1 / 2],
  'truncated-cube': ['cube', 1 / (2 + Math.SQRT2)],
  'truncated-octahedron': ['octahedron', 1 / 3],
  icosidodecahedron: ['dodecahedron', 1 / 2],
  'truncated-dodecahedron': ['dodecahedron', 1 / (2 + (1 + Math.sqrt(5)) / 2)],
  'truncated-icosahedron': ['icosahedron', 1 / 3],
};

export interface ArchimedeanOptions {
  solid: ArchimedeanSolid;
  /** Distance from the middle to each corner. */
  radius: number;
}

export function generateArchimedean({ solid, radius }: ArchimedeanOptions): Solid {
  const [from, along] = CUTS[solid];
  const corners = PLATONIC_CORNERS[from];

  const edges = new Map<string, [number, number]>();
  for (const face of convexFaces(corners)) {
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      edges.set([a, b].sort((x, y) => x - y).join(), [Math.min(a, b), Math.max(a, b)]);
    });
  }

  // Each edge gives a new corner near either end, or one in the middle if they meet.
  const cut = (from: Vec3, to: Vec3): Vec3 => add(from, scale(sub(to, from), along));
  const points = [...edges.values()].flatMap(([a, b]) => {
    const [near, far] = [cut(corners[a], corners[b]), cut(corners[b], corners[a])];
    return along === 1 / 2 ? [near] : [near, far];
  });
  return convexSolid(points, radius);
}
