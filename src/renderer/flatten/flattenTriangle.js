import { distance } from '../geometry/vec3.js';

/**
 * Flattens a 3D triangular panel into exact 2D coordinates (no distortion,
 * since the panel is already planar) and builds a trapezoidal glue tab on
 * every edge, plus fold lines and edge-class label positions.
 */
export function flattenPanel(panel, { tabHeight = 0.8, tabInset = 0.5, tabEdges = [true, true, true] } = {}) {
  const [p0, p1, p2] = panel.vertices3d;
  const len01 = distance(p0, p1);
  const len12 = distance(p1, p2);
  const len20 = distance(p2, p0);

  const P0 = [0, 0];
  const P1 = [len01, 0];
  const cosAngle = (len01 * len01 + len20 * len20 - len12 * len12) / (2 * len01 * len20);
  const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
  // Negative y: SVG's y axis points down, and positive would mirror the panel.
  const P2 = [len20 * Math.cos(angle), -len20 * Math.sin(angle)];

  const corners = [P0, P1, P2];
  const centroid = [
    (P0[0] + P1[0] + P2[0]) / 3,
    (P0[1] + P1[1] + P2[1]) / 3,
  ];

  const outline = [];
  const foldEdges = [];
  const labelPositions = [];

  for (let e = 0; e < 3; e++) {
    const start = corners[e];
    const end = corners[(e + 1) % 3];
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    let nx = uy;
    let ny = -ux;
    const mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    const toMid = [mid[0] - centroid[0], mid[1] - centroid[1]];
    if (nx * toMid[0] + ny * toMid[1] < 0) {
      nx = -nx;
      ny = -ny;
    }

    const inset = Math.min(tabInset, len / 2 - 0.05);
    const topStart = [
      start[0] + nx * tabHeight + ux * inset,
      start[1] + ny * tabHeight + uy * inset,
    ];
    const topEnd = [
      end[0] + nx * tabHeight - ux * inset,
      end[1] + ny * tabHeight - uy * inset,
    ];

    outline.push(start);
    if (tabEdges[e]) outline.push(topStart, topEnd);
    if (tabEdges[e]) foldEdges.push([start, end]);
    labelPositions.push({
      // In the tab if there is one, otherwise just inside the edge.
      point: tabEdges[e]
        ? [mid[0] + nx * tabHeight * 0.35, mid[1] + ny * tabHeight * 0.35]
        : [mid[0] - nx * 0.35, mid[1] - ny * 0.35],
      label: panel.edgeClasses[e],
    });
  }

  return { corners, outline, foldEdges, labelPositions, panelId: panel.id, typeName: panel.typeName };
}

/**
 * Flattens every panel. With onePerJoint, a shared edge gets a tab on only
 * one of its two panels; base edges keep theirs.
 */
export function flattenPanels(panels, { onePerJoint = false } = {}) {
  const claimed = new Set();
  const pointKey = (p) => p.map((n) => n.toFixed(4)).join();
  return panels.map((panel) => {
    const tabEdges = [0, 1, 2].map((e) => {
      const key = [panel.vertices3d[e], panel.vertices3d[(e + 1) % 3]].map(pointKey).sort().join('|');
      const first = !claimed.has(key);
      claimed.add(key);
      return !onePerJoint || first;
    });
    return flattenPanel(panel, { tabEdges });
  });
}
