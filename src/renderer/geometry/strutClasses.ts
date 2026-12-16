import { distance } from './vec3.ts';
import type { Edge, Face, Vec3 } from '../types.ts';

/**
 * Groups every unique edge by length (rounded to 0.001 of the radius
 * unit) and assigns ascending letter labels A, B, C... — the standard
 * "strut A / strut B" classification used by dome kits and calculators.
 */
export function computeStrutClasses(vertices: Vec3[], faces: Face[]) {
  const edgeMap = new Map<string, Omit<Edge, 'classLabel'>>();

  function addEdge(i: number, j: number) {
    const key = i < j ? `${i}_${j}` : `${j}_${i}`;
    if (!edgeMap.has(key)) {
      edgeMap.set(key, { a: i, b: j, length: distance(vertices[i], vertices[j]) });
    }
  }

  for (const face of faces) {
    face.forEach((a, i) => addEdge(a, face[(i + 1) % face.length]));
  }

  const unlabelled = Array.from(edgeMap.values());
  const lengthKey = (len: number) => Math.round(len * 1000);

  const uniqueLengths = Array.from(new Set(unlabelled.map((e) => lengthKey(e.length)))).sort((a, b) => a - b);
  const classLabelFor = new Map<number, string>();
  uniqueLengths.forEach((lk, idx) => classLabelFor.set(lk, String.fromCharCode(65 + idx)));

  const edges: Edge[] = unlabelled.map((e) => ({
    ...e,
    classLabel: classLabelFor.get(lengthKey(e.length))!,
  }));

  const strutClasses = uniqueLengths.map((lk) => ({
    label: classLabelFor.get(lk)!,
    length: lk / 1000,
    count: edges.filter((e) => lengthKey(e.length) === lk).length,
  }));

  return { edges, strutClasses };
}

export function makeEdgeClassLookup(edges: Edge[]) {
  const map = new Map<string, string>();
  edges.forEach((e) => {
    const key = e.a < e.b ? `${e.a}_${e.b}` : `${e.b}_${e.a}`;
    map.set(key, e.classLabel);
  });
  return (i: number, j: number) => map.get(i < j ? `${i}_${j}` : `${j}_${i}`)!;
}
