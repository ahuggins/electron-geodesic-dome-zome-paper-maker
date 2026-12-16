import type { Face, Vec3 } from '../types.ts';

/**
 * Keep only whole rings of faces at or above the ring closest to the
 * requested dome fraction (e.g. 5/8), rather than slicing through
 * triangles — this matches how real dome kits/calculators truncate.
 */
export function truncateDome(vertices: Vec3[], faces: Face[], fraction: number) {
  if (fraction >= 1) return { vertices, faces };

  const radius = Math.sqrt(vertices[0][0] ** 2 + vertices[0][1] ** 2 + vertices[0][2] ** 2);
  const yBaseTarget = radius * (1 - 2 * fraction);

  const ringYs = Array.from(new Set(vertices.map((v) => Math.round(v[1] * 1e6) / 1e6))).sort((a, b) => b - a);

  let bestY = ringYs[0];
  let bestDiff = Infinity;
  for (const y of ringYs) {
    const diff = Math.abs(y - yBaseTarget);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestY = y;
    }
  }
  const cutoff = bestY - 1e-5;

  const keptFaces = faces.filter(
    ([a, b, c]) => vertices[a][1] >= cutoff && vertices[b][1] >= cutoff && vertices[c][1] >= cutoff,
  );

  const usedIndices = new Set<number>();
  keptFaces.forEach(([a, b, c]) => {
    usedIndices.add(a);
    usedIndices.add(b);
    usedIndices.add(c);
  });

  const remap = new Map<number, number>();
  const newVertices: Vec3[] = [];
  Array.from(usedIndices)
    .sort((a, b) => a - b)
    .forEach((idx) => {
      remap.set(idx, newVertices.length);
      newVertices.push(vertices[idx]);
    });

  const newFaces = keptFaces.map(([a, b, c]) => [remap.get(a)!, remap.get(b)!, remap.get(c)!]);

  return { vertices: newVertices, faces: newFaces };
}
