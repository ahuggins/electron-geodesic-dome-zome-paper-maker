import { convexSolid } from './polyhedron.ts';
import type { Solid, Vec3 } from '../types.ts';

export interface PyramidOptions {
  sides: number;
  /** Height as a share of the width of the base across its corners. */
  height: number;
  /** Distance from the middle to the farthest corner. */
  radius: number;
}

/** A base with a triangle on each side, meeting at a point. */
export function generatePyramid({ sides, height, radius }: PyramidOptions): Solid {
  const base = Array.from({ length: sides }, (_, i): Vec3 => {
    // Half a step round, so that a flat side faces the front.
    const turn = (2 * Math.PI * (i + 0.5)) / sides;
    return [Math.cos(turn), 0, Math.sin(turn)];
  });
  // The base comes first, so it is the face the solid stands on.
  return convexSolid([...base, [0, 2 * height, 0]], radius);
}
