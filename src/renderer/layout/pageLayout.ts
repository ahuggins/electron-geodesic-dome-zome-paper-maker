import type { FlatPanel, PlacedPanel, Point } from '../types.ts';

const CELL = 0.05; // cm per raster cell

/** First and last column a shape covers in one raster row. */
type Span = [number, number];

interface Orientation {
  angle: number;
  dx: number;
  dy: number;
  rows: Span[];
  cols: number;
}

interface Page {
  items: PlacedPanel[];
  /** For each cell, the nearest occupied column at or left of it in that row, or -1. */
  last: Int16Array;
  /** Row where each shape and orientation was last placed. */
  from: Map<string, number>;
}

type Placement = { x: number; y: number; bottom: number; shape: Orientation };

export function boundingBox(points: Point[]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
}

// Monotone chain. Packing uses hulls, so every raster row is a single span.
export function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

function transform(fp: FlatPanel, angle: number, dx: number, dy: number): FlatPanel {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const move = ([x, y]: Point): Point => [x * cos - y * sin + dx, x * sin + y * cos + dy];
  return {
    ...fp,
    corners: fp.corners.map(move),
    cutout: fp.cutout?.map(move),
    outline: fp.outline.map(move),
    foldEdges: fp.foldEdges.map(([a, b]): [Point, Point] => [move(a), move(b)]),
    labelPositions: fp.labelPositions.map((l) => ({ ...l, point: move(l.point) })),
  };
}

// For each raster row the shape touches, the first and last column it covers.
function rasterize(hull: Point[]) {
  const rows: Span[] = [];
  const count = Math.ceil(boundingBox(hull).height / CELL);
  for (let row = 0; row < count; row++) {
    const top = row * CELL;
    const bottom = top + CELL;
    let min = Infinity;
    let max = -Infinity;
    hull.forEach((a, i) => {
      const b = hull[(i + 1) % hull.length];
      const lo = Math.max(top, Math.min(a[1], b[1]));
      const hi = Math.min(bottom, Math.max(a[1], b[1]));
      if (lo > hi) return;
      for (const y of [lo, hi]) {
        const t = a[1] === b[1] ? 0 : (y - a[1]) / (b[1] - a[1]);
        for (const x of a[1] === b[1] ? [a[0], b[0]] : [a[0] + t * (b[0] - a[0])]) {
          min = Math.min(min, x);
          max = Math.max(max, x);
        }
      }
    });
    rows.push([Math.floor(min / CELL), Math.ceil(max / CELL) - 1]);
  }
  return rows;
}

// Every way of laying one edge flat, pointing either up or down.
function orientations(fp: FlatPanel) {
  const result: Orientation[] = [];
  for (const [i, a] of fp.corners.entries()) {
    const b = fp.corners[(i + 1) % fp.corners.length];
    const flat = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const angle of [flat, flat + Math.PI]) {
      const turned = convexHull(transform(fp, angle, 0, 0).outline);
      const box = boundingBox(turned);
      const hull = turned.map(([x, y]): Point => [x - box.minX, y - box.minY]);
      result.push({
        angle,
        dx: -box.minX,
        dy: -box.minY,
        rows: rasterize(hull),
        cols: Math.ceil(box.width / CELL),
      });
    }
  }
  return result;
}

/**
 * Greedy true-shape packing: each panel takes the orientation and position
 * that ends highest up (then furthest left) on the first page with room.
 */
export function layoutPages(
  flattenedPanels: FlatPanel[],
  {
    pageWidth,
    pageHeight,
    margin = 0.7,
    gap = 0.15,
  }: { pageWidth: number; pageHeight: number; margin?: number; gap?: number },
) {
  const width = Math.floor((pageWidth - margin * 2) / CELL);
  const height = Math.floor((pageHeight - margin * 2) / CELL);
  const pad = Math.ceil(gap / CELL);
  const pages: Page[] = [];
  let skipped = 0;

  const area = (fp: FlatPanel) => {
    const box = boundingBox(fp.outline);
    return box.width * box.height;
  };
  const sorted = [...flattenedPanels].sort((a, b) => area(b) - area(a));

  const newPage = (): Page => ({ items: [], last: new Int16Array(width * height).fill(-1), from: new Map() });

  // Column of the rightmost occupied cell under the shape, or -1 if it fits.
  function collision(page: Page, shape: Orientation, x: number, y: number) {
    for (let r = 0; r < shape.rows.length; r++) {
      const [start, end] = shape.rows[r];
      const hit = page.last[(y + r) * width + x + end];
      if (hit >= x + start) return hit - start;
    }
    return -1;
  }

  // Lowest free spot for one orientation, searching no further than `limit`.
  function findSpot(page: Page, shape: Orientation, key: string, limit: number) {
    const last = Math.min(height - shape.rows.length, limit);
    // Pages only fill up, so identical shapes can resume where the last one landed.
    for (let y = page.from.get(key) ?? 0; y <= last; y++) {
      for (let x = 0; x <= width - shape.cols; x++) {
        const hit = collision(page, shape, x, y);
        if (hit < 0) {
          page.from.set(key, y);
          return { x, y };
        }
        x = hit;
      }
    }
    if (limit >= height - shape.rows.length) page.from.set(key, height);
    return null;
  }

  function bestPlacement(page: Page, shapes: Orientation[], shapeKey: string): Placement | null {
    let best: Placement | null = null;
    for (const [i, shape] of shapes.entries()) {
      const limit = best ? best.bottom - shape.rows.length : height;
      const spot = findSpot(page, shape, `${shapeKey}:${i}`, limit);
      if (!spot) continue;
      const bottom = spot.y + shape.rows.length;
      if (!best || bottom < best.bottom || (bottom === best.bottom && spot.x < best.x)) {
        best = { ...spot, bottom, shape };
      }
    }
    return best;
  }

  // Occupy columns from `from` up to, but not including, `to`.
  function fill({ last }: Page, row: number, from: number, to: number) {
    const base = row * width;
    for (let c = from; c < to; c++) last[base + c] = c;
    for (let c = to; c < width && last[base + c] < to - 1; c++) last[base + c] = to - 1;
  }

  function mark(page: Page, shape: Orientation, x: number, y: number) {
    shape.rows.forEach(([start, end], r) => {
      for (let row = y + r - pad; row <= y + r + pad; row++) {
        if (row < 0 || row >= height) continue;
        fill(page, row, Math.max(0, x + start - pad), Math.min(width, x + end + pad + 1));
      }
    });
  }

  const cache = new Map<string, Orientation[]>();
  for (const fp of sorted) {
    const shapeKey = fp.outline
      .flat()
      .map((n) => n.toFixed(3))
      .join();
    if (!cache.has(shapeKey)) {
      cache.set(
        shapeKey,
        orientations(fp).filter((s) => s.cols <= width && s.rows.length <= height),
      );
    }
    const shapes = cache.get(shapeKey)!;
    if (!shapes.length) {
      skipped += 1; // panel too large for the page at this scale
      continue;
    }

    let page: Page | undefined;
    let best: Placement | null = null;
    for (page of pages) {
      best = bestPlacement(page, shapes, shapeKey);
      if (best) break;
    }
    if (!page || !best) {
      page = newPage();
      pages.push(page);
      best = bestPlacement(page, shapes, shapeKey);
    }
    const { shape, x, y } = best!;
    mark(page, shape, x, y);
    const placed = transform(fp, shape.angle, shape.dx + margin + x * CELL, shape.dy + margin + y * CELL);
    page.items.push({ fp: placed, offsetX: 0, offsetY: 0 });
  }

  return { pages: pages.map(({ items }) => ({ items })), skipped };
}
