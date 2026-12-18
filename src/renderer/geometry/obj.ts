// Reads a Wavefront OBJ file into corners and faces, ready to print.
import { cross, dot, length, normalize, sub } from './vec3.ts';
import type { Face, Vec3 } from '../types.ts';

export interface ParsedModel {
  vertices: Vec3[];
  faces: Face[];
  /** The name of each part, from the file's `o` and `g` lines. */
  parts: string[];
  /** Which part each face belongs to. */
  partOf: number[];
}

/** More than this is too many pieces to cut and glue. */
export const MAX_FACES = 4000;

/**
 * The corners and faces of a model. Corners at the same place are joined, so the
 * faces share edges. Faces that aren't flat and convex are split into triangles, and
 * a closed part that is inside out is turned the right way round.
 */
export function parseObj(text: string): ParsedModel {
  const raw: Vec3[] = [];
  const parts: string[] = [];
  const found: { corners: number[]; part: number }[] = [];
  let part = -1;
  const startPart = (name: string) => {
    parts.push(name || `Part ${parts.length + 1}`);
    part = parts.length - 1;
  };

  for (const line of text.split(/\r?\n/)) {
    const [word, ...rest] = line.trim().split(/\s+/);
    if (word === 'v') {
      const point = rest.slice(0, 3).map(Number);
      if (point.length < 3 || !point.every(Number.isFinite))
        throw new Error('The model has a corner with bad numbers.');
      raw.push(point as Vec3);
    } else if (word === 'o' || word === 'g') {
      startPart(rest.join(' '));
    } else if (word === 'f') {
      const corners = rest.map((token) => {
        const given = Number.parseInt(token.split('/')[0], 10);
        // Negative numbers count back from the latest corner.
        const index = given < 0 ? raw.length + given : given - 1;
        if (!Number.isInteger(index) || index < 0 || index >= raw.length) {
          throw new Error('The model has a face that uses a corner that does not exist.');
        }
        return index;
      });
      if (corners.length < 3) continue;
      if (part < 0) startPart('Model');
      found.push({ corners, part });
    }
  }
  if (raw.length === 0 || found.length === 0) throw new Error('No faces were found. Is this an OBJ model?');

  // Join corners at the same place, so that neighbouring faces share them.
  const extent = Math.max(
    ...[0, 1, 2].map((i) => Math.max(...raw.map((v) => v[i])) - Math.min(...raw.map((v) => v[i]))),
  );
  if (!(extent > 0)) throw new Error('The model has no size.');
  const grid = extent * 1e-5;
  const slot = new Map<string, number>();
  const vertices: Vec3[] = [];
  const welded = raw.map((v) => {
    const key = v.map((n) => Math.round(n / grid)).join();
    if (!slot.has(key)) {
      slot.set(key, vertices.length);
      vertices.push(v);
    }
    return slot.get(key)!;
  });

  const faces: Face[] = [];
  const partOf: number[] = [];
  const flat = extent * 1e-3;
  for (const { corners, part } of found) {
    const ring = corners
      .map((i) => welded[i])
      .filter((v, i, all) => v !== all[(i + all.length - 1) % all.length]);
    if (ring.length > 1 && ring[0] === ring[ring.length - 1]) ring.pop();
    if (new Set(ring).size < 3) continue;
    const pieces = isFlatAndConvex(
      ring.map((i) => vertices[i]),
      flat,
    )
      ? [ring]
      : ring.slice(1, -1).map((v, i): Face => [ring[0], v, ring[i + 2]]);
    for (const piece of pieces) {
      // A sliver with no area can't be printed.
      const [a, b, c] = piece.map((i) => vertices[i]);
      if (length(cross(sub(b, a), sub(c, a))) < extent * extent * 1e-12) continue;
      faces.push(piece);
      partOf.push(part);
    }
  }
  if (faces.length === 0) throw new Error('No faces were found. Is this an OBJ model?');
  if (faces.length > MAX_FACES) {
    throw new Error(
      `The model has ${faces.length} faces, more than the ${MAX_FACES} this app can print. Simplify it first.`,
    );
  }

  turnClosedPartsOutwards(vertices, faces);
  return { vertices, faces, parts, partOf };
}

function isFlatAndConvex(points: Vec3[], tolerance: number) {
  if (points.length === 3) return true;
  // Newell's method gives the plane's normal even for a slightly bent face.
  const normal: Vec3 = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    normal[0] += (p[1] - q[1]) * (p[2] + q[2]);
    normal[1] += (p[2] - q[2]) * (p[0] + q[0]);
    normal[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  if (length(normal) === 0) return false;
  const n = normalize(normal);
  if (points.some((p) => Math.abs(dot(n, sub(p, points[0]))) > tolerance)) return false;
  const turns = points.map((p, i) => {
    const a = points[(i + 1) % points.length];
    const b = points[(i + 2) % points.length];
    return dot(n, cross(sub(a, p), sub(b, a)));
  });
  return turns.every((t) => t >= 0) || turns.every((t) => t <= 0);
}

/** A closed part with negative volume has its faces listed clockwise from outside. */
function turnClosedPartsOutwards(vertices: Vec3[], faces: Face[]) {
  // Faces that touch share a part of the surface.
  const group = faces.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i])));
  const owner = new Map<number, number>();
  faces.forEach((face, f) =>
    face.forEach((v) => {
      if (owner.has(v)) group[root(f)] = root(owner.get(v)!);
      else owner.set(v, f);
    }),
  );

  const surfaces = new Map<number, number[]>();
  faces.forEach((_, f) => surfaces.set(root(f), [...(surfaces.get(root(f)) ?? []), f]));
  for (const members of surfaces.values()) {
    const uses = new Map<string, number>();
    let volume = 0;
    for (const f of members) {
      const face = faces[f];
      face.forEach((a, i) => {
        const key = [a, face[(i + 1) % face.length]].sort((x, y) => x - y).join('-');
        uses.set(key, (uses.get(key) ?? 0) + 1);
      });
      for (let i = 1; i + 1 < face.length; i++) {
        volume += dot(vertices[face[0]], cross(vertices[face[i]], vertices[face[i + 1]])) / 6;
      }
    }
    const closed = [...uses.values()].every((n) => n === 2);
    if (closed && volume < 0) for (const f of members) faces[f] = [...faces[f]].reverse();
  }
}
