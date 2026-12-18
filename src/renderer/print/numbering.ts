// Which number each panel and each glued joint gets.
import type { Face, Vec3 } from '../types.ts';

export interface Numbering {
  /** Each face's panel number, by face index. */
  panels: number[];
  /** Each face's joint numbers, side by side. A side with no neighbour has none. */
  joints: (number | undefined)[][];
}

/** Each vertex's angle from straight up, seen from the middle of the shape. */
export function fromTop(vertices: Vec3[]) {
  const heights = vertices.map((v) => v[1]);
  const middle = (Math.min(...heights) + Math.max(...heights)) / 2;
  return vertices.map(([x, y, z]) => Math.atan2(Math.hypot(x, z), y - middle));
}

const mean = (values: number[]) => values.reduce((sum, n) => sum + n, 0) / values.length;

/**
 * Panels are numbered round one row at a time, from the bottom row up, or with
 * `topDown` from the top. Joints are numbered as their first panel comes up.
 */
export function numberModel(
  { vertices, faces, parts }: { vertices: Vec3[]; faces: Face[]; parts?: number[] },
  { topDown = false } = {},
): Numbering {
  const angles = fromTop(vertices);
  const spots = faces.map((face, index) => {
    const [x, z] = [0, 2].map((i) => mean(face.map((v) => vertices[v][i])));
    const angle = mean(face.map((v) => angles[v]));
    // Starting at the front and running left to right. The nudge keeps a panel
    // dead ahead from counting as a whole turn round.
    const around = (Math.atan2(x, z) + 2 * Math.PI + 1e-6) % (2 * Math.PI);
    return { index, down: topDown ? angle : -angle, around };
  });

  // Panels within most of a panel's height of each other make one row.
  const orderOf = (group: typeof spots) => {
    const rowHeight =
      0.6 *
      mean(
        group.map(
          ({ index }) =>
            Math.max(...faces[index].map((v) => angles[v])) - Math.min(...faces[index].map((v) => angles[v])),
        ),
      );
    const rows: (typeof spots)[] = [];
    for (const spot of [...group].sort((a, b) => a.down - b.down)) {
      const row = rows[rows.length - 1];
      if (row && spot.down - row[0].down < rowHeight) row.push(spot);
      else rows.push([spot]);
    }
    return rows.flatMap((row) => row.sort((a, b) => a.around - b.around)).map((spot) => spot.index);
  };
  // A model made of parts is numbered one part after another.
  const groups = new Map<number, typeof spots>();
  for (const spot of spots)
    groups.set(parts?.[spot.index] ?? 0, [...(groups.get(parts?.[spot.index] ?? 0) ?? []), spot]);
  const order = [...groups.entries()].sort(([a], [b]) => a - b).flatMap(([, group]) => orderOf(group));

  const panels: number[] = [];
  order.forEach((face, i) => (panels[face] = i + 1));

  const sideKeys = faces.map((face) =>
    face.map((v, i) => [v, face[(i + 1) % face.length]].sort((a, b) => a - b).join('-')),
  );
  const uses = new Map<string, number>();
  for (const key of sideKeys.flat()) uses.set(key, (uses.get(key) ?? 0) + 1);
  const numbers = new Map<string, number>();
  for (const face of order) {
    for (const key of sideKeys[face]) {
      if (uses.get(key)! > 1 && !numbers.has(key)) numbers.set(key, numbers.size + 1);
    }
  }

  return { panels, joints: sideKeys.map((keys) => keys.map((key) => numbers.get(key))) };
}
