// Tweaks to a model from a file: fewer panels, and bigger flat ones.
import type { ParsedModel } from './obj.ts';
import { cross, dot, length, normalize, sub } from './vec3.ts';
import type { Face, Vec3 } from '../types.ts';

export interface Tweaks {
  /** The share of the triangles to keep in each part, 1 for all of them. */
  keep: number;
  /** How far a merged face may bend, as a share of the model's longest side as it came. 0 for none. */
  merge: number;
}

export function tweakModel(model: ParsedModel, { keep, merge }: Tweaks): ParsedModel {
  let result = model;
  if (keep < 1) result = collapseParts(result, keep);
  // The setting is a share of the model as it came, however much has been collapsed.
  if (merge > 0) result = mergeFlatFaces(result, merge * size(model.vertices));
  return result;
}

const size = (vertices: Vec3[]) =>
  Math.max(
    ...[0, 1, 2].map((i) => Math.max(...vertices.map((v) => v[i])) - Math.min(...vertices.map((v) => v[i]))),
  );

/** The corners of a face taken in order give a normal even when the face is slightly bent. */
function newell(points: Vec3[]): Vec3 {
  const n: Vec3 = [0, 0, 0];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  return n;
}

// ---------------------------------------------------------------------------------------
// Fewer panels: collapse edges, cheapest first, where the cost is how far the new corner is
// from the planes of the faces it replaces (the quadric error metric).
// ---------------------------------------------------------------------------------------

function collapseParts(model: ParsedModel, keep: number): ParsedModel {
  const vertices: Vec3[] = [];
  const faces: Face[] = [];
  const partOf: number[] = [];
  const scale = size(model.vertices);

  model.parts.forEach((_, part) => {
    const triangles: Face[] = [];
    model.faces.forEach((face, f) => {
      if (model.partOf[f] !== part) return;
      for (let i = 1; i + 1 < face.length; i++) triangles.push([face[0], face[i], face[i + 1]]);
    });
    if (triangles.length === 0) return;

    // Work on this part's own corners.
    const used = [...new Set(triangles.flat())];
    const local = new Map(used.map((v, i) => [v, i]));
    const result = collapse(
      used.map((v) => model.vertices[v]),
      triangles.map((t) => t.map((v) => local.get(v)!)),
      Math.max(4, Math.round(keep * triangles.length)),
      scale,
    );
    const offset = vertices.length;
    vertices.push(...result.vertices);
    for (const t of result.triangles) {
      faces.push(t.map((v) => v + offset));
      partOf.push(part);
    }
  });
  return { vertices, faces, parts: model.parts, partOf };
}

type Quadric = number[]; // a², ab, ac, ad, b², bc, bd, c², cd, d² for the plane ax + by + cz + d = 0

function planeQuadric(n: Vec3, d: number, weight: number): Quadric {
  const [a, b, c] = n;
  return [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d].map((q) => q * weight);
}
const addQuadrics = (p: Quadric, q: Quadric) => p.map((x, i) => x + q[i]);
const quadricError = (q: Quadric, [x, y, z]: Vec3) =>
  q[0] * x * x +
  2 * q[1] * x * y +
  2 * q[2] * x * z +
  2 * q[3] * x +
  q[4] * y * y +
  2 * q[5] * y * z +
  2 * q[6] * y +
  q[7] * z * z +
  2 * q[8] * z +
  q[9];

/** The point that makes a quadric's error smallest, or undefined if there isn't a single one. */
function bestPoint(q: Quadric): Vec3 | undefined {
  const [a, b, c, d, e, f, g, h, i] = [q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]];
  const det = a * (e * h - f * f) - b * (b * h - f * c) + c * (b * f - e * c);
  const scale = Math.abs(a) + Math.abs(e) + Math.abs(h);
  if (Math.abs(det) < 1e-9 * scale * scale * scale) return undefined;
  const rhs: Vec3 = [-d, -g, -i];
  const x = (rhs[0] * (e * h - f * f) - b * (rhs[1] * h - f * rhs[2]) + c * (rhs[1] * f - e * rhs[2])) / det;
  const y = (a * (rhs[1] * h - f * rhs[2]) - rhs[0] * (b * h - f * c) + c * (b * rhs[2] - rhs[1] * c)) / det;
  const z = (a * (e * rhs[2] - rhs[1] * f) - b * (b * rhs[2] - rhs[1] * c) + rhs[0] * (b * f - e * c)) / det;
  return [x, y, z];
}

interface Candidate {
  cost: number;
  a: number;
  b: number;
  stampA: number;
  stampB: number;
  at: Vec3;
}

class Heap {
  private items: Candidate[] = [];
  get size() {
    return this.items.length;
  }
  push(item: Candidate) {
    const items = this.items;
    items.push(item);
    for (let i = items.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (items[parent].cost <= items[i].cost) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }
  pop(): Candidate | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0 && last) {
      items[0] = last;
      for (let i = 0; ;) {
        const [l, r] = [2 * i + 1, 2 * i + 2];
        let least = i;
        if (l < items.length && items[l].cost < items[least].cost) least = l;
        if (r < items.length && items[r].cost < items[least].cost) least = r;
        if (least === i) break;
        [items[least], items[i]] = [items[i], items[least]];
        i = least;
      }
    }
    return top;
  }
}

function collapse(points: Vec3[], triangles: Face[], target: number, scale: number) {
  const position = points.map((p) => [...p] as Vec3);
  const tris = triangles.map((t) => [...t]);
  const alive = tris.map(() => true);
  const around = points.map(() => new Set<number>());
  tris.forEach((t, i) => t.forEach((v) => around[v].add(i)));
  const quadrics: Quadric[] = points.map(() => new Array(10).fill(0));
  const stamp = points.map(() => 0);
  const gone = points.map(() => false);
  let remaining = tris.length;

  const normalOf = (t: number[], at: (v: number) => Vec3) =>
    cross(sub(at(t[1]), at(t[0])), sub(at(t[2]), at(t[0])));

  // Each face adds its plane to its corners; an open edge adds a wall that holds it in place.
  const sides = new Map<string, number>();
  tris.forEach((t, i) => {
    const n = normalOf(t, (v) => position[v]);
    const area = length(n) / 2;
    if (area === 0) return;
    const unit = normalize(n);
    const q = planeQuadric(unit, -dot(unit, position[t[0]]), area);
    t.forEach((v) => (quadrics[v] = addQuadrics(quadrics[v], q)));
    t.forEach((v, k) => {
      const w = t[(k + 1) % 3];
      const key = v < w ? `${v}_${w}` : `${w}_${v}`;
      sides.set(key, (sides.get(key) ?? 0) + 1);
    });
    void i;
  });
  tris.forEach((t) => {
    const n = normalOf(t, (v) => position[v]);
    if (length(n) === 0) return;
    t.forEach((v, k) => {
      const w = t[(k + 1) % 3];
      if (sides.get(v < w ? `${v}_${w}` : `${w}_${v}`) !== 1) return;
      const edge = sub(position[w], position[v]);
      const wall = normalize(cross(edge, n));
      const q = planeQuadric(wall, -dot(wall, position[v]), 10 * length(edge));
      quadrics[v] = addQuadrics(quadrics[v], q);
      quadrics[w] = addQuadrics(quadrics[w], q);
    });
  });

  const neighbours = (v: number) => {
    const found = new Set<number>();
    for (const t of around[v]) for (const w of tris[t]) if (w !== v) found.add(w);
    return found;
  };

  const heap = new Heap();
  const offer = (a: number, b: number) => {
    const q = addQuadrics(quadrics[a], quadrics[b]);
    const middle: Vec3 = [0, 1, 2].map((i) => (position[a][i] + position[b][i]) / 2) as Vec3;
    const options = [position[a], position[b], middle];
    const best = bestPoint(q);
    if (best && length(sub(best, middle)) < 2 * length(sub(position[a], position[b]))) options.push(best);
    const at = options.reduce((x, y) => (quadricError(q, y) < quadricError(q, x) ? y : x));
    heap.push({ cost: quadricError(q, at), a, b, stampA: stamp[a], stampB: stamp[b], at });
  };
  const offered = new Set<string>();
  tris.forEach((t) =>
    t.forEach((v, k) => {
      const w = t[(k + 1) % 3];
      const key = v < w ? `${v}_${w}` : `${w}_${v}`;
      if (offered.has(key)) return;
      offered.add(key);
      offer(v, w);
    }),
  );

  /** Whether merging b into a at `at` keeps the surface a surface, and no face turns over. */
  const allowed = (a: number, b: number, at: Vec3) => {
    const shared = [...around[a]].filter((t) => around[b].has(t));
    if (shared.length > 2 || remaining - shared.length < 4) return false;
    const apexes = new Set(shared.flatMap((t) => tris[t].filter((v) => v !== a && v !== b)));
    const common = [...neighbours(a)].filter((v) => v !== b && neighbours(b).has(v));
    if (common.length !== apexes.size || !common.every((v) => apexes.has(v))) return false;
    const moved = (v: number): Vec3 => (v === a || v === b ? at : position[v]);
    for (const t of new Set([...around[a], ...around[b]])) {
      if (shared.includes(t)) continue;
      const before = normalOf(tris[t], (v) => position[v]);
      const after = normalOf(tris[t], moved);
      const [lb, la] = [length(before), length(after)];
      if (la < 1e-9 * scale * scale || dot(before, after) / (lb * la) < 0.25) return false;
    }
    return true;
  };

  while (remaining > target) {
    const next = heap.pop();
    if (!next) break;
    const { a, b, at } = next;
    if (gone[a] || gone[b] || stamp[a] !== next.stampA || stamp[b] !== next.stampB) continue;
    if (!allowed(a, b, at)) continue;

    for (const t of [...around[a]].filter((t) => around[b].has(t))) {
      alive[t] = false;
      remaining -= 1;
      tris[t].forEach((v) => around[v].delete(t));
    }
    for (const t of around[b]) {
      tris[t] = tris[t].map((v) => (v === b ? a : v));
      around[a].add(t);
    }
    around[b].clear();
    gone[b] = true;
    position[a] = at;
    quadrics[a] = addQuadrics(quadrics[a], quadrics[b]);
    stamp[a] += 1;
    for (const w of neighbours(a)) offer(a, w);
  }

  const kept = tris.filter((_, i) => alive[i]);
  const used = [...new Set(kept.flat())];
  const index = new Map(used.map((v, i) => [v, i]));
  return { vertices: used.map((v) => position[v]), triangles: kept.map((t) => t.map((v) => index.get(v)!)) };
}

// ---------------------------------------------------------------------------------------
// Bigger faces: join neighbouring faces that are close to flat together, and still convex.
// ---------------------------------------------------------------------------------------

/** The faces may not meet at a sharper angle than this to be joined. */
const MOST_BENT = Math.cos((35 * Math.PI) / 180);

function mergeFlatFaces(model: ParsedModel, allowed: number): ParsedModel {
  const { vertices, partOf } = model;
  const faces: Face[] = model.faces.map((f) => [...f]);
  const alive = faces.map(() => true);
  const corners = (face: Face) => face.map((v) => vertices[v]);
  const normals = faces.map((f) => normalize(newell(corners(f))));

  for (;;) {
    const owner = new Map<string, number>();
    faces.forEach((face, f) => {
      if (alive[f]) face.forEach((v, i) => owner.set(`${v}>${face[(i + 1) % face.length]}`, f));
    });

    const options: { bend: number; f: number; g: number; merged: Face }[] = [];
    faces.forEach((face, f) => {
      if (!alive[f]) return;
      face.forEach((a, i) => {
        const b = face[(i + 1) % face.length];
        const g = owner.get(`${b}>${a}`);
        if (g === undefined || g <= f || partOf[g] !== partOf[f]) return;
        const merged = joinAlong(face, faces[g], a, b);
        if (!merged) return;
        const points = corners(merged);
        const normal = normalize(newell(points));
        if (dot(normal, normals[f]) < MOST_BENT || dot(normal, normals[g]) < MOST_BENT) return;
        const middle = [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length) as Vec3;
        const bend = Math.max(...points.map((p) => Math.abs(dot(normal, sub(p, middle)))));
        if (bend > allowed || !isConvex(points, normal)) return;
        options.push({ bend, f, g, merged });
      });
    });
    if (options.length === 0) break;

    // Flattest joins first, and a face takes part in only one join at a time.
    const taken = new Set<number>();
    for (const { f, g, merged } of options.sort((x, y) => x.bend - y.bend)) {
      if (taken.has(f) || taken.has(g)) continue;
      taken.add(f).add(g);
      faces[f] = merged;
      alive[g] = false;
      normals[f] = normalize(newell(corners(merged)));
    }
  }

  const keep = faces.map((_, f) => f).filter((f) => alive[f]);
  return { ...model, faces: keep.map((f) => faces[f]), partOf: keep.map((f) => partOf[f]) };
}

/** Two faces that share the edge a→b in one and b→a in the other, as one face. */
function joinAlong(f: Face, g: Face, a: number, b: number): Face | undefined {
  const start = f.indexOf(b);
  const fromB = f.map((_, i) => f[(start + i) % f.length]); // b … a
  const at = g.indexOf(a);
  const fromA = g.map((_, i) => g[(at + i) % g.length]); // a … b
  const merged = [...fromB, ...fromA.slice(1, -1)];
  return new Set(merged).size === merged.length ? merged : undefined;
}

function isConvex(points: Vec3[], normal: Vec3) {
  const turns = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    const r = points[(i + 2) % points.length];
    const [e1, e2] = [sub(q, p), sub(r, q)];
    return dot(normal, cross(e1, e2)) / (length(e1) * length(e2));
  });
  return turns.every((t) => t > -1e-6);
}
