// Full-size templates for cutting cardboard: one for each different shape.
import { groupCongruent, type PanelGroup } from '../geometry/congruence.ts';
import { FRAME, flattenPanel, inset } from '../flatten/flattenTriangle.ts';
import { layoutPages } from '../layout/pageLayout.ts';
import { alongEdge, credit, openPage, type PageSize } from './svgPage.ts';
import { fromCm, type Unit } from '../units.ts';
import type { FlatPanel, PanelInstance, Point } from '../types.ts';

export interface Template {
  name: string;
  /** How many to cut. */
  count: number;
  /** Corners at true size, in cm. */
  corners: Point[];
  /** A hole to cut out, for a window. */
  cutout?: Point[];
}

/** A template for each different shape, and the letter of the one each panel is cut from. */
export function makeTemplates(panels: PanelInstance[], windows: ReadonlySet<number>) {
  const { types, typeOf } = groupCongruent(panels, windows);
  const templates = types.map(({ name, members, window }: PanelGroup): Template => {
    const panel = panels[members[0]];
    const { corners } = flattenPanel(panel, { tabEdges: panel.vertices3d.map(() => false) });
    return { name, count: members.length, corners, cutout: window ? inset(corners, FRAME) : undefined };
  });
  return { templates, letterOf: typeOf };
}

/** The flat shape of the first panel with this type name, without tabs. */
export function outlineOfType(panels: PanelInstance[], typeName: string): Point[] | undefined {
  const panel = panels.find((p) => p.typeName === typeName);
  if (!panel) return undefined;
  return flattenPanel(panel, { tabEdges: panel.vertices3d.map(() => false) }).corners;
}

/** Edges of equal length together, such as "2 × 12.3, 2 × 8.1 cm". */
export function describeEdges(corners: Point[], unit: Unit) {
  const digits = unit === 'in' ? 2 : 1;
  const lengths = corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length];
    return Number(fromCm(Math.hypot(b[0] - a[0], b[1] - a[1]), unit).toFixed(digits));
  });
  const counts = new Map<number, number>();
  for (const length of lengths) counts.set(length, (counts.get(length) ?? 0) + 1);
  return `${[...counts].map(([length, n]) => `${n} × ${length}`).join(', ')} ${unit}`;
}

/** The corners moved out from the middle so that every side is `distance` further away. */
function grow(corners: Point[], distance: number): Point[] {
  const middle = [0, 1].map((i) => corners.reduce((s, c) => s + c[i], 0) / corners.length);
  return corners.map(([x, y], i) => {
    const before = corners[(i + corners.length - 1) % corners.length];
    const after = corners[(i + 1) % corners.length];
    const normal = (p: Point, q: Point): Point => {
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dx, dy);
      let n: Point = [dy / l, -dx / l];
      if (n[0] * (p[0] - middle[0]) + n[1] * (p[1] - middle[1]) < 0) n = [-n[0], -n[1]];
      return n;
    };
    const [a, b] = [normal(before, [x, y]), normal([x, y], after)];
    // A sharp corner would reach a long way out, so it is cut off.
    const reach = Math.min(
      distance / Math.max(0.25, Math.sqrt((1 + a[0] * b[0] + a[1] * b[1]) / 2)),
      distance * 4,
    );
    const [mx, my] = [a[0] + b[0], a[1] + b[1]];
    const l = Math.hypot(mx, my) || 1;
    return [x + (mx / l) * reach, y + (my / l) * reach] as Point;
  });
}

const path = (points: Point[]) =>
  `M ${points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(' L ')} Z`;

/** Template pages for every shape. Shapes too big for the paper are counted, not drawn. */
export function buildTemplatePages(templates: Template[], page: PageSize, unit: Unit) {
  // Room is left round each shape for its measurements.
  const items = templates.map((t, i): FlatPanel => ({
    corners: t.corners,
    outline: grow(t.corners, 1.1),
    cutout: t.cutout,
    foldEdges: [],
    labelPositions: [],
    panelId: i,
  }));
  const layout = layoutPages(items, { pageWidth: page.pageWidthCm, pageHeight: page.pageHeightCm });
  const digits = unit === 'in' ? 2 : 1;

  const pages = layout.pages.map(({ items: placed }) => {
    const parts = openPage(page);
    parts.push(
      `<text x="0.7" y="0.5" font-size="0.22" fill="#777">Lengths in ${unit}, angles in degrees. Pieces can be turned over, so one template covers a shape and its mirror image.</text>`,
    );
    for (const { fp } of placed) {
      const template = templates[fp.panelId];
      const { corners } = fp;
      const n = corners.length;
      const middle = [0, 1].map((i) => corners.reduce((s, c) => s + c[i], 0) / n) as Point;
      let area = 0;
      let around = 0;
      corners.forEach(([x, y], i) => {
        const [x2, y2] = corners[(i + 1) % n];
        area += (x * y2 - x2 * y) / 2;
        around += Math.hypot(x2 - x, y2 - y);
      });
      const room = (2 * Math.abs(area)) / around; // the radius of the largest circle that fits
      const text = (x: number, y: number, size: number, content: string, extra = '') =>
        `<text x="${x.toFixed(3)}" y="${y.toFixed(3)}" font-size="${size.toFixed(2)}" text-anchor="middle"${extra.includes('dominant-baseline') ? '' : ' dominant-baseline="central"'} fill="black"${extra}>${content}</text>`;

      parts.push(`<path d="${path(corners)}" fill="none" stroke="black" stroke-width="0.03" />`);
      if (fp.cutout)
        parts.push(`<path d="${path(fp.cutout)}" fill="none" stroke="black" stroke-width="0.03" />`);

      // The letter and how many to cut. A window has a hole, so its label goes underneath.
      if (fp.cutout) {
        const lowest = Math.max(...corners.map((c) => c[1]));
        parts.push(text(middle[0], lowest + 0.95, 0.3, `${template.name} · cut ${template.count} · Window`));
      } else {
        const big = Math.min(1.1, Math.max(0.3, room * 0.7));
        parts.push(text(middle[0], middle[1] - big * 0.35, big, template.name));
        parts.push(
          text(middle[0], middle[1] + big * 0.55, Math.max(0.2, big * 0.38), `cut ${template.count}`),
        );
      }

      corners.forEach((a, i) => {
        const b = corners[(i + 1) % n];
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const l = Math.hypot(dx, dy);
        // Beside the edge, on the outside.
        let out: Point = [dy / l, -dx / l];
        const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (out[0] * (mid[0] - middle[0]) + out[1] * (mid[1] - middle[1]) < 0) out = [-out[0], -out[1]];
        const [x, y] = [mid[0] + out[0] * 0.42, mid[1] + out[1] * 0.42];
        parts.push(text(x, y, 0.26, fromCm(l, unit).toFixed(digits), alongEdge(a, b, x, y)));
      });

      // A triangle is fixed by its sides; any other shape needs its angles too. They sit just
      // outside each corner, clear of the letter.
      if (n > 3) {
        corners.forEach(([x, y], i) => {
          const [p, q] = [corners[(i + n - 1) % n], corners[(i + 1) % n]];
          const [a, b] = [Math.atan2(p[1] - y, p[0] - x), Math.atan2(q[1] - y, q[0] - x)];
          const angle = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
          const away = Math.hypot(x - middle[0], y - middle[1]);
          const [ox, oy] = [(x - middle[0]) / away, (y - middle[1]) / away];
          parts.push(text(x + ox * 0.5, y + oy * 0.5, 0.2, `${((angle * 180) / Math.PI).toFixed(0)}°`));
        });
      }
    }
    parts.push(credit(page), '</svg>');
    return parts.join('\n');
  });

  return { pages, skipped: layout.skipped };
}
