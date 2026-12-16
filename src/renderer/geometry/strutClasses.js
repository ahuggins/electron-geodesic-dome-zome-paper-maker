import { distance } from './vec3.js';

/**
 * Groups every unique edge by length (rounded to 0.001 of the radius
 * unit) and assigns ascending letter labels A, B, C... — the standard
 * "strut A / strut B" classification used by dome kits and calculators.
 */
export function computeStrutClasses(vertices, faces) {
  const edgeMap = new Map();

  function addEdge(i, j) {
    const key = i < j ? `${i}_${j}` : `${j}_${i}`;
    if (!edgeMap.has(key)) {
      edgeMap.set(key, { a: i, b: j, length: distance(vertices[i], vertices[j]) });
    }
  }

  for (const face of faces) {
    face.forEach((a, i) => addEdge(a, face[(i + 1) % face.length]));
  }

  const edges = Array.from(edgeMap.values());
  const lengthKey = (len) => Math.round(len * 1000);

  const uniqueLengths = Array.from(new Set(edges.map((e) => lengthKey(e.length)))).sort(
    (a, b) => a - b
  );
  const classLabelFor = new Map();
  uniqueLengths.forEach((lk, idx) => classLabelFor.set(lk, String.fromCharCode(65 + idx)));

  edges.forEach((e) => {
    e.classLabel = classLabelFor.get(lengthKey(e.length));
  });

  const strutClasses = uniqueLengths.map((lk) => ({
    label: classLabelFor.get(lk),
    length: lk / 1000,
    count: edges.filter((e) => lengthKey(e.length) === lk).length,
  }));

  return { edges, strutClasses };
}

export function makeEdgeClassLookup(edges) {
  const map = new Map();
  edges.forEach((e) => {
    const key = e.a < e.b ? `${e.a}_${e.b}` : `${e.b}_${e.a}`;
    map.set(key, e.classLabel);
  });
  return (i, j) => map.get(i < j ? `${i}_${j}` : `${j}_${i}`);
}
