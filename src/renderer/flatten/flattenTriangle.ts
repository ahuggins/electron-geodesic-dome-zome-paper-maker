import { cross, dot, normalize, sub } from '../geometry/vec3.ts';
import type { Numbering } from '../print/numbering.ts';
import type { FlatPanel, PanelInstance, Point, Vec3 } from '../types.ts';

/**
 * Flattens a flat 3D panel into exact 2D coordinates (no distortion,
 * since the panel is already planar) and builds a trapezoidal glue tab on
 * every edge, plus fold lines and edge-class label positions.
 */
export function flattenPanel(
  panel: PanelInstance,
  {
    tabHeight = 0.8,
    tabInset = 0.5,
    tabEdges = panel.vertices3d.map(() => true),
  }: { tabHeight?: number; tabInset?: number; tabEdges?: boolean[] } = {},
): FlatPanel {
  // Project onto the panel's own plane, with the first edge along x. The plane is the best
  // fit through every corner, so a face that is very slightly bent still comes out evenly.
  const [origin, second] = panel.vertices3d;
  const normal = normalize(
    panel.vertices3d.reduce<Vec3>(
      (sum, p, i) => {
        const q = panel.vertices3d[(i + 1) % panel.vertices3d.length];
        return [
          sum[0] + (p[1] - q[1]) * (p[2] + q[2]),
          sum[1] + (p[2] - q[2]) * (p[0] + q[0]),
          sum[2] + (p[0] - q[0]) * (p[1] + q[1]),
        ];
      },
      [0, 0, 0],
    ),
  );
  const along = sub(second, origin);
  const u = normalize(
    sub(along, [
      normal[0] * dot(along, normal),
      normal[1] * dot(along, normal),
      normal[2] * dot(along, normal),
    ]),
  );
  const v = cross(normal, u);
  // Negative y: SVG's y axis points down, and positive would mirror the panel.
  const corners = panel.vertices3d.map((p): Point => [dot(sub(p, origin), u), -dot(sub(p, origin), v)]);
  const centroid = [0, 1].map((i) => corners.reduce((sum, c) => sum + c[i], 0) / corners.length);

  const outline: Point[] = [];
  const foldEdges: FlatPanel['foldEdges'] = [];
  const labelPositions: FlatPanel['labelPositions'] = [];

  for (let e = 0; e < corners.length; e++) {
    const start = corners[e];
    const end = corners[(e + 1) % corners.length];
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    let nx = uy;
    let ny = -ux;
    const mid: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    const toMid = [mid[0] - centroid[0], mid[1] - centroid[1]];
    if (nx * toMid[0] + ny * toMid[1] < 0) {
      nx = -nx;
      ny = -ny;
    }

    const inset = Math.min(tabInset, len / 2 - 0.05);
    const topStart: Point = [start[0] + nx * tabHeight + ux * inset, start[1] + ny * tabHeight + uy * inset];
    const topEnd: Point = [end[0] + nx * tabHeight - ux * inset, end[1] + ny * tabHeight - uy * inset];

    outline.push(start);
    if (tabEdges[e]) outline.push(topStart, topEnd);
    if (tabEdges[e]) foldEdges.push([start, end]);
    labelPositions.push({
      // In the tab if there is one, otherwise just inside the edge.
      point: (tabEdges[e]
        ? [mid[0] + nx * tabHeight * 0.35, mid[1] + ny * tabHeight * 0.35]
        : [mid[0] - nx * 0.35, mid[1] - ny * 0.35]) as Point,
      label: panel.edgeClasses[e],
    });
  }

  const { id: panelId, typeName, markTop } = panel;
  return { corners, outline, foldEdges, labelPositions, panelId, typeName, markTop };
}

/** Width of the frame left around a window: a quarter inch. */
export const FRAME = 0.635;

/** A convex polygon shrunk so that every side moves inwards by the same distance. */
export function inset(corners: Point[], distance: number): Point[] {
  const centre = [0, 1].map((i) => corners.reduce((sum, c) => sum + c[i], 0) / corners.length);
  const sides = corners.map(([x, y], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length];
    const length = Math.hypot(x2 - x, y2 - y);
    let normal: Point = [(y - y2) / length, (x2 - x) / length];
    let depth = (centre[0] - x) * normal[0] + (centre[1] - y) * normal[1];
    if (depth < 0) {
      normal = [-normal[0], -normal[1]];
      depth = -depth;
    }
    return { normal, depth, along: [x2 - x, y2 - y] };
  });

  // Small panels get a thinner frame, so there is still a hole with every side.
  let width = Math.min(distance, 0.4 * Math.min(...sides.map((s) => s.depth)));
  for (;;) {
    const inner = corners.map(([x, y], i): Point => {
      const a = sides[(i + sides.length - 1) % sides.length].normal;
      const b = sides[i].normal;
      const scale = width / (1 + a[0] * b[0] + a[1] * b[1]);
      return [x + (a[0] + b[0]) * scale, y + (a[1] + b[1]) * scale];
    });
    const intact = sides.every(({ along }, i) => {
      const [p, q] = [inner[i], inner[(i + 1) % inner.length]];
      return (q[0] - p[0]) * along[0] + (q[1] - p[1]) * along[1] > 0;
    });
    if (intact) return inner;
    width /= 2;
  }
}

/**
 * Flattens every panel. With onePerJoint, a shared edge gets a tab on only
 * one of its two panels; base edges keep theirs. Panels whose id is in
 * `windows` get a hole to cut out, or with `film` are marked to print clear.
 * With `numbering`, panels and joints carry their numbers.
 */
export function flattenPanels(
  panels: PanelInstance[],
  {
    onePerJoint = false,
    windows = new Set<number>(),
    film = false,
    numbering,
  }: { onePerJoint?: boolean; windows?: ReadonlySet<number>; film?: boolean; numbering?: Numbering } = {},
) {
  const claimed = new Set<string>();
  const pointKey = (p: Vec3) => p.map((n) => n.toFixed(4)).join();
  return panels.map((panel) => {
    const points = panel.vertices3d;
    const tabEdges = points.map((point, e) => {
      const key = [point, points[(e + 1) % points.length]].map(pointKey).sort().join('|');
      const first = !claimed.has(key);
      claimed.add(key);
      return !onePerJoint || first;
    });
    let flat = flattenPanel(panel, { tabEdges });
    if (numbering) {
      const joints = numbering.joints[panel.id];
      const labelPositions = flat.labelPositions.map((l, e) => ({
        ...l,
        label: `${l.label}${joints[e] ?? ''}`,
      }));
      flat = { ...flat, labelPositions, number: numbering.panels[panel.id] };
    }
    if (!windows.has(panel.id)) return flat;
    return film ? { ...flat, film } : { ...flat, cutout: inset(flat.corners, FRAME) };
  });
}
