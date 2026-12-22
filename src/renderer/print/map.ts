// The assembly map: every panel's number, where it goes on the model.
import { fromTop, type Numbering } from './numbering.ts';
import { credit, openPage, stepsBlock, type PageSize } from './svgPage.ts';
import type { Model } from './picture.ts';
import type { Point } from '../types.ts';

/**
 * One page showing the model flattened out from above, with its sides spread
 * outwards so steep ones can be read. A shape that nearly closes underneath gets
 * a second page seen from below.
 */
export function buildMapSvgs(
  { vertices, faces, windows }: Model,
  numbering: Numbering,
  page: PageSize,
  /** What to write on each face instead of its number, such as a template letter and the number. */
  labels?: string[],
  /** Written above the map on the first page. */
  steps: string[] = [],
) {
  const angles = fromTop(vertices);
  const split = Math.max(...angles) > Math.PI * 0.75;
  const middleOf = (face: number[]) => face.reduce((sum, v) => sum + angles[v], 0) / face.length;

  return (split ? [false, true] : [false]).map((under) => {
    const shown = faces
      .map((face, index) => ({ face, index }))
      .filter(({ face }) => !split || middleOf(face) > Math.PI / 2 === under);

    // Distance from the middle of the map is the distance down from the top (or
    // up from the bottom). The front of the model is towards the reader.
    const flat = vertices.map(([x, , z], v): Point => {
      const reach = under ? Math.PI - angles[v] : angles[v];
      const out = Math.hypot(x, z);
      if (out < 1e-9) return [0, 0];
      return [((under ? -x : x) / out) * reach, (z / out) * reach];
    });

    const used = shown.flatMap(({ face }) => face.map((v) => flat[v]));
    const [xs, ys] = [0, 1].map((i) => used.map((p) => p[i]));
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // One map needs no caption; two need to say which half each shows.
    const heading = !split
      ? ''
      : under
        ? 'The bottom half, seen from underneath.'
        : 'The top half, seen from above.';

    // The steps, on the first page, come before the caption and the map.
    const block = !under && steps.length ? stepsBlock(steps, 3.2) : undefined;
    const captionY = block ? block.end : 3.3;
    const top = captionY + (heading ? 0.6 : block ? 0 : -0.1);
    const width = page.pageWidthCm - 3;
    const height = page.pageHeightCm - top - 1.5;
    const scale = Math.min(width / (maxX - minX), height / (maxY - minY));
    const left = (page.pageWidthCm - (maxX - minX) * scale) / 2;
    const place = ([x, y]: Point): Point => [left + (x - minX) * scale, top + (y - minY) * scale];

    const shapes: string[] = [];
    const numbers: string[] = [];
    for (const { face, index } of shown) {
      const corners = face.map((v) => place(flat[v]));
      const points = corners.map((p) => p.map((n) => n.toFixed(3)).join()).join(' ');
      const fill = windows.has(index) ? '#b5dcec' : 'none';
      shapes.push(`<polygon points="${points}" fill="${fill}" stroke="black" stroke-width="0.02" />`);

      // The number is as big as comfortably fits inside the panel.
      const [cx, cy] = [0, 1].map((i) => corners.reduce((sum, p) => sum + p[i], 0) / corners.length);
      let area = 0;
      let around = 0;
      corners.forEach(([x, y], i) => {
        const [x2, y2] = corners[(i + 1) % corners.length];
        area += (x * y2 - x2 * y) / 2;
        around += Math.hypot(x2 - x, y2 - y);
      });
      const text = labels?.[index] ?? String(numbering.panels[index]);
      // Longer labels take more room.
      const size =
        Math.min(0.42, Math.max(0.1, (2.2 * Math.abs(area)) / around)) *
        (labels ? Math.min(1, 3 / text.length) : 1);
      numbers.push(
        `<text x="${cx.toFixed(3)}" y="${cy.toFixed(3)}" font-size="${size.toFixed(2)}" text-anchor="middle" dominant-baseline="central" fill="black">${text}</text>`,
      );
    }

    return [
      ...openPage(page),
      `<text x="2" y="2.2" font-size="0.8" fill="black">Assembly map</text>`,
      ...(block?.parts ?? []),
      heading && `<text x="2" y="${captionY.toFixed(3)}" font-size="0.38" fill="black">${heading}</text>`,
      ...shapes,
      ...numbers,
      credit(page),
      '</svg>',
    ].join('\n');
  });
}
