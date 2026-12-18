import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.ts';
import { buildPanelInstances, groupPanelTypes } from './panelClasses.ts';
import { add, cross, dot, length, normalize, scale, sub } from './vec3.ts';
import type { Face, Solid, Vec3 } from '../types.ts';

/**
 * The faces of the convex shape with these corners, found from the corners alone.
 * Corners that lie in one plane make one face, so a cube has six squares, not twelve
 * triangles. Each face lists its corners anticlockwise seen from outside.
 */
export function convexFaces(vertices: Vec3[]): Face[] {
  const size = Math.max(...vertices.flatMap((v) => v.map(Math.abs)));
  const tolerance = 1e-7 * size;
  const middle = scale(
    vertices.reduce((sum, v) => add(sum, v), [0, 0, 0] as Vec3),
    1 / vertices.length,
  );

  const found = new Map<string, Face>();
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        let normal = cross(sub(vertices[j], vertices[i]), sub(vertices[k], vertices[i]));
        if (length(normal) < tolerance * tolerance) continue;
        normal = normalize(normal);
        if (dot(normal, sub(vertices[i], middle)) < 0) normal = scale(normal, -1);
        const offsets = vertices.map((v) => dot(normal, sub(v, vertices[i])));
        // A face has every other corner on or behind its plane.
        if (offsets.some((o) => o > tolerance)) continue;
        const onPlane = offsets.flatMap((o, v) => (Math.abs(o) <= tolerance ? [v] : []));
        const key = onPlane.join();
        if (found.has(key)) continue;

        const centre = scale(
          onPlane.reduce((sum, v) => add(sum, vertices[v]), [0, 0, 0] as Vec3),
          1 / onPlane.length,
        );
        const u = normalize(sub(vertices[onPlane[0]], centre));
        const w = cross(normal, u);
        const angle = (v: number) => {
          const from = sub(vertices[v], centre);
          return Math.atan2(dot(from, w), dot(from, u));
        };
        found.set(
          key,
          [...onPlane].sort((a, b) => angle(a) - angle(b)),
        );
      }
    }
  }
  return [...found.values()];
}

/** The corners turned so the first face lies flat on the ground, then centred and sized. */
export function restOnFirstFace(vertices: Vec3[], faces: Face[], radius: number): Vec3[] {
  const [a, b, c] = faces[0].map((i) => vertices[i]);
  const normal = normalize(cross(sub(b, a), sub(c, a)));
  const down: Vec3 = [0, -1, 0];
  const axis = cross(normal, down);
  const sine = length(axis);
  const cosine = dot(normal, down);

  const turn = (v: Vec3): Vec3 => {
    if (sine < 1e-9) return cosine > 0 ? v : [v[0], -v[1], -v[2]];
    // Rodrigues' rotation about the axis, taking the face's normal onto "down".
    const k = scale(axis, 1 / sine);
    return add(add(scale(v, cosine), scale(cross(k, v), sine)), scale(k, dot(k, v) * (1 - cosine)));
  };
  const turned = vertices.map(turn);

  const mins = [0, 1, 2].map((i) => Math.min(...turned.map((v) => v[i])));
  const maxs = [0, 1, 2].map((i) => Math.max(...turned.map((v) => v[i])));
  const middle: Vec3 = [0, 1, 2].map((i) => (mins[i] + maxs[i]) / 2) as Vec3;
  const centred = turned.map((v) => sub(v, middle));
  const reach = Math.max(...centred.map(length));
  return centred.map((v) => scale(v, radius / reach));
}

/** Everything the app needs to print a solid, from its corners and faces. */
export function buildSolid(vertices: Vec3[], faces: Face[]): Solid {
  const { edges, strutClasses } = computeStrutClasses(vertices, faces);
  const panelInstances = buildPanelInstances(vertices, faces, makeEdgeClassLookup(edges));
  const panelTypes = groupPanelTypes(panelInstances);
  return { vertices, faces, edges, strutClasses, panelInstances, panelTypes };
}

/** A convex solid from its corners, resting on a face and scaled to fit `radius`. */
export function convexSolid(corners: Vec3[], radius: number): Solid {
  const faces = convexFaces(corners);
  return buildSolid(restOnFirstFace(corners, faces, radius), faces);
}
