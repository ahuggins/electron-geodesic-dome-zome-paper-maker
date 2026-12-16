import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.ts';
import { buildPanelInstances } from './panelClasses.ts';
import { distance } from './vec3.ts';
import type { Face, Solid, Vec3 } from '../types.ts';

export interface YurtOptions {
  sides: number;
  /** Wall height as a share of the diameter. */
  wall: number;
  /** Roof slope in degrees from horizontal. */
  pitch: number;
  radius: number;
}

/** A round wall of rectangles under a pointed roof of triangles, open underneath. */
export function generateYurt({ sides, wall, pitch, radius }: YurtOptions): Solid {
  const height = wall * radius * 2;
  const rise = radius * Math.cos(Math.PI / sides) * Math.tan((pitch * Math.PI) / 180);
  const half = (height + rise) / 2;
  const ring = (y: number) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      const turn = (2 * Math.PI * i) / sides;
      return [radius * Math.cos(turn), y, radius * Math.sin(turn)];
    });

  // Eaves first, then the floor ring, then the roof's point.
  const vertices: Vec3[] = [...ring(height - half), ...ring(-half), [0, half, 0]];
  const apex = vertices.length - 1;
  const next = (i: number) => (i + 1) % sides;
  const roof: Face[] = Array.from({ length: sides }, (_, i) => [apex, next(i), i]);
  const walls: Face[] = Array.from({ length: sides }, (_, i) => [i, next(i), sides + next(i), sides + i]);
  const faces = [...roof, ...walls];

  const { edges, strutClasses } = computeStrutClasses(vertices, faces);
  const panelInstances = buildPanelInstances(vertices, faces, makeEdgeClassLookup(edges));
  panelInstances.forEach((panel, i) => {
    panel.typeName = i < sides ? 'Roof' : 'Wall';
  });

  const [a, b, c] = panelInstances[0].vertices3d;
  const [d, e, f] = panelInstances[sides].vertices3d;
  const panelTypes = [
    {
      name: 'Roof',
      size: `${distance(b, c).toFixed(1)} cm base, ${distance(a, b).toFixed(1)} cm sides`,
      count: sides,
    },
    { name: 'Wall', size: `${distance(d, e).toFixed(1)} × ${distance(e, f).toFixed(1)} cm`, count: sides },
  ];

  return { vertices, faces, edges, strutClasses, panelInstances, panelTypes };
}
