import { icosahedron } from './icosahedron.ts';
import type { Face, Vec3 } from '../types.ts';

function pointOnFace(A: Vec3, B: Vec3, C: Vec3, i: number, j: number, n: number): Vec3 {
  const w0 = (n - i - j) / n;
  const w1 = i / n;
  const w2 = j / n;
  return [
    A[0] * w0 + B[0] * w1 + C[0] * w2,
    A[1] * w0 + B[1] * w1 + C[1] * w2,
    A[2] * w0 + B[2] * w1 + C[2] * w2,
  ];
}

function normalizeTo(v: Vec3, radius: number): Vec3 {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  return [(v[0] / len) * radius, (v[1] / len) * radius, (v[2] / len) * radius];
}

function keyFor(v: Vec3) {
  return `${v[0].toFixed(6)}|${v[1].toFixed(6)}|${v[2].toFixed(6)}`;
}

/**
 * Class-I geodesic subdivision of an icosahedron, projected onto a sphere
 * of the given radius. Returns { vertices: [[x,y,z],...], faces: [[i,j,k],...] }.
 */
export function subdivideIcosahedron(frequency: number, radius: number) {
  const { vertices: baseVerts, faces: baseFaces } = icosahedron();
  const vertexMap = new Map<string, number>();
  const vertices: Vec3[] = [];
  const faces: Face[] = [];

  function getVertexIndex(pos: Vec3) {
    const normalized = normalizeTo(pos, radius);
    const key = keyFor(normalized);
    const existing = vertexMap.get(key);
    if (existing !== undefined) return existing;
    const idx = vertices.length;
    vertices.push(normalized);
    vertexMap.set(key, idx);
    return idx;
  }

  for (const [ia, ib, ic] of baseFaces) {
    const A = baseVerts[ia];
    const B = baseVerts[ib];
    const C = baseVerts[ic];
    const n = frequency;
    const grid: number[][] = [];
    for (let i = 0; i <= n; i++) {
      grid.push(new Array<number>(n - i + 1));
      for (let j = 0; j <= n - i; j++) {
        grid[i][j] = getVertexIndex(pointOnFace(A, B, C, i, j, n));
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i; j++) {
        const a = grid[i][j];
        const b = grid[i + 1][j];
        const c = grid[i][j + 1];
        faces.push([a, b, c]);
        if (j < n - i - 1) {
          const d = grid[i + 1][j + 1];
          faces.push([b, d, c]);
        }
      }
    }
  }

  return { vertices, faces };
}
