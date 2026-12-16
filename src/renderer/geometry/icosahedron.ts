import { normalize, cross, dot, length, scale } from './vec3.ts';
import type { Face, Vec3 } from '../types.ts';

function rawIcosahedron() {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];
  const vertices = raw.map(normalize);
  const faces: Face[] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  return { vertices, faces };
}

// Rodrigues' rotation: rotate v by the rotation that takes unit vector
// `from` onto +Y, so the dome has a vertex (not an edge or face) as its
// apex — the standard orientation for pentagon-capped domes.
function rotateToAlignUp(v: Vec3, from: Vec3): Vec3 {
  const to: Vec3 = [0, 1, 0];
  const axis = cross(from, to);
  const axisLen = length(axis);
  const d = Math.max(-1, Math.min(1, dot(from, to)));
  const angle = Math.acos(d);
  let normAxis: Vec3;
  if (axisLen < 1e-9) {
    if (d > 0) return [...v];
    const arbitrary: Vec3 = Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    normAxis = normalize(cross(from, arbitrary));
  } else {
    normAxis = scale(axis, 1 / axisLen);
  }
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const kxv = cross(normAxis, v);
  const kdotv = dot(normAxis, v);
  return [
    v[0] * cosA + kxv[0] * sinA + normAxis[0] * kdotv * (1 - cosA),
    v[1] * cosA + kxv[1] * sinA + normAxis[1] * kdotv * (1 - cosA),
    v[2] * cosA + kxv[2] * sinA + normAxis[2] * kdotv * (1 - cosA),
  ];
}

/** Icosahedron with vertex 0 rotated to point straight up (+Y). */
export function icosahedron() {
  const { vertices: raw, faces } = rawIcosahedron();
  const from = raw[0];
  const vertices = raw.map((v) => rotateToAlignUp(v, from));
  return { vertices, faces };
}
