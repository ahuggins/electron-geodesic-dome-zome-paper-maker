import { distance } from './vec3.js';
import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.js';
import { buildPanelInstances } from './panelClasses.js';

/**
 * Polar zome: a rhombic zonohedron built from `sides` equal edge vectors
 * spiralling down from the apex, each `slope` degrees from vertical.
 * `levels` sets the height; below `sides` (a closed zome) the last row is
 * cut in half into triangles, which gives a level base.
 */
export function generateZome({ sides, slope, levels, radius }) {
  const tilt = (slope * Math.PI) / 180;
  const ringRadius = (level) => Math.sin((Math.PI * level) / sides) / Math.sin(Math.PI / sides);
  const widest = Math.max(...Array.from({ length: levels + 1 }, (_, i) => ringRadius(i)));
  const edge = radius / (Math.sin(tilt) * widest);
  const half = (levels * edge * Math.cos(tilt)) / 2;

  const vertices = [];
  const indexOf = new Map();

  // The vertex reached from the apex by `level` consecutive edge vectors.
  function vertex(level, start) {
    const key = level === 0 ? 'apex' : level === sides ? 'foot' : `${level}:${start % sides}`;
    if (!indexOf.has(key)) {
      const point = [0, half, 0];
      for (let k = start; k < start + level; k++) {
        const turn = (2 * Math.PI * k) / sides;
        point[0] += edge * Math.sin(tilt) * Math.cos(turn);
        point[1] -= edge * Math.cos(tilt);
        point[2] += edge * Math.sin(tilt) * Math.sin(turn);
      }
      indexOf.set(key, vertices.length);
      vertices.push(point);
    }
    return indexOf.get(key);
  }

  const faces = [];
  const rows = [];
  for (let row = 1; row <= Math.min(levels, sides - 1); row++) {
    for (let j = 0; j < sides; j++) {
      const top = vertex(row - 1, j + 1);
      const left = vertex(row, j);
      const right = vertex(row, j + 1);
      if (row < levels) {
        faces.push([top, left, vertex(row + 1, j), right]);
        rows.push(`Row ${row}`);
      } else {
        faces.push([top, left, right]);
        rows.push('Base');
      }
    }
  }

  const { edges, strutClasses } = computeStrutClasses(vertices, faces);
  const panelInstances = buildPanelInstances(vertices, faces, makeEdgeClassLookup(edges));

  const types = new Map();
  panelInstances.forEach((panel, i) => {
    panel.typeName = rows[i];
    panel.markTop = true; // every face lists its uppermost corner first
    if (!types.has(rows[i])) {
      const [a, b, c, d] = panel.vertices3d;
      const size = d
        ? `${distance(b, d).toFixed(1)} × ${distance(a, c).toFixed(1)} cm`
        : `${distance(b, c).toFixed(1)} cm base`;
      types.set(rows[i], { name: rows[i], size, count: 0 });
    }
    types.get(rows[i]).count += 1;
  });

  return { vertices, faces, edges, strutClasses, panelInstances, panelTypes: [...types.values()] };
}
