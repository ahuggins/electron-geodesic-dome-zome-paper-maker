import { subdivideIcosahedron } from './subdivide.ts';
import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.ts';
import { buildPanelInstances, groupPanelTypes } from './panelClasses.ts';
import { cross, dot, normalize, scale, sub } from './vec3.ts';
import type { Face, Solid, Vec3 } from '../types.ts';

export interface HexDomeOptions {
  frequency: number;
  radius: number;
  /** Height of the level cut, on a sphere of radius 1. -1 or lower keeps the whole ball. */
  cut: number;
}

/** The point where the planes touching the unit sphere at a, b and c meet. */
function corner(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const normal = cross(sub(b, a), sub(c, a));
  return scale(normal, 1 / dot(normal, a));
}

/** Keeps the part of a flat polygon that is at or above height `y`. */
function clipAbove(polygon: Vec3[], y: number) {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const kept: Vec3[] = p[1] >= y ? [p] : [];
    if (p[1] >= y !== q[1] >= y) {
      // Interpolate from the upper end, so both panels on an edge get the same point.
      const [high, low] = p[1] >= y ? [p, q] : [q, p];
      const t = (high[1] - y) / (high[1] - low[1]);
      kept.push([high[0] + t * (low[0] - high[0]), y, high[2] + t * (low[2] - high[2])]);
    }
    return kept;
  });
}

/**
 * Goldberg-style dome: the dual of a geodesic sphere. Each geodesic vertex
 * becomes a panel lying flat against the sphere there (12 pentagons, the rest
 * hexagons), and the bottom is trimmed level.
 */
export function generateHexDome({ frequency, radius, cut }: HexDomeOptions): Solid {
  const sphere = subdivideIcosahedron(frequency, 1);
  const corners = sphere.faces.map(([a, b, c]) =>
    corner(sphere.vertices[a], sphere.vertices[b], sphere.vertices[c]),
  );

  const polygons = sphere.vertices.map((centre, v) => {
    const u = normalize(cross(centre, [0.3, 0.5, 0.8]));
    const w = cross(centre, u);
    const around = sphere.faces
      .flatMap((face, f) => (face.includes(v) ? [corners[f]] : []))
      // Counterclockwise seen from outside, like every other shape's faces.
      .sort((p, q) => Math.atan2(dot(p, w), dot(p, u)) - Math.atan2(dot(q, w), dot(q, u)));
    return clipAbove(around, cut);
  });

  // Share vertices between neighbouring panels.
  const vertices: Vec3[] = [];
  const indexOf = new Map<string, number>();
  const faces: Face[] = polygons
    .filter((polygon) => polygon.length > 2)
    .map((polygon) =>
      polygon.map((p) => {
        const key = p.map((n) => n.toFixed(6)).join();
        if (!indexOf.has(key)) {
          indexOf.set(key, vertices.length);
          vertices.push(p);
        }
        return indexOf.get(key)!;
      }),
    );

  const size = radius / Math.max(...vertices.map(([x, , z]) => Math.hypot(x, z)));
  const scaled = vertices.map((p) => scale(p, size));

  const { edges, strutClasses } = computeStrutClasses(scaled, faces);
  const panelInstances = buildPanelInstances(scaled, faces, makeEdgeClassLookup(edges));
  const panelTypes = groupPanelTypes(panelInstances);

  return { vertices: scaled, faces, edges, strutClasses, panelInstances, panelTypes };
}
