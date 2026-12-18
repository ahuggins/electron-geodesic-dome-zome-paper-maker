import { convexSolid } from './polyhedron.ts';
import type { Solid, Vec3 } from '../types.ts';

export interface PrismOptions {
  sides: number;
  /** Height as a share of the width across the ends. */
  height: number;
  /** Distance from the middle to the farthest corner. */
  radius: number;
}

/** Two matching ends joined by rectangles, standing on one end. */
export function generatePrism({ sides, height, radius }: PrismOptions): Solid {
  const ring = (y: number) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      // Half a step round, so that a flat side faces the front.
      const turn = (2 * Math.PI * (i + 0.5)) / sides;
      return [Math.cos(turn), y, Math.sin(turn)];
    });
  return convexSolid([...ring(-height), ...ring(height)], radius);
}
