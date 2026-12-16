import { AUTHOR, REPO_URL } from './credit.ts';
import type { PlacedPanel, Point } from '../types.ts';

interface PageSize {
  pageWidthCm: number;
  pageHeightCm: number;
}

function openPage({ pageWidthCm, pageHeightCm }: PageSize) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidthCm}cm" height="${pageHeightCm}cm" viewBox="0 0 ${pageWidthCm} ${pageHeightCm}">`,
    `<rect x="0" y="0" width="${pageWidthCm}" height="${pageHeightCm}" fill="white" />`,
  ];
}

/** Sits in the bottom margin, so it never takes room from the panels. */
function credit({ pageWidthCm, pageHeightCm }: PageSize) {
  const address = REPO_URL.replace('https://', '');
  return `<a href="${REPO_URL}"><text x="${pageWidthCm / 2}" y="${(pageHeightCm - 0.47).toFixed(3)}" font-size="0.22" text-anchor="middle" fill="#777">Project by ${AUTHOR} · ${address}</text></a>`;
}

function pointsToPath(points: Point[]) {
  const [first, ...rest] = points;
  let d = `M ${first[0].toFixed(3)} ${first[1].toFixed(3)} `;
  d += rest.map((p) => `L ${p[0].toFixed(3)} ${p[1].toFixed(3)} `).join('');
  d += 'Z';
  return d;
}

/** Builds an SVG string (coordinate units = cm) for one printable page. */
export function buildPageSvg(pageItems: PlacedPanel[], page: PageSize) {
  const parts = openPage(page);

  for (const { fp, offsetX, offsetY } of pageItems) {
    const outline = fp.outline.map(([x, y]): Point => [x + offsetX, y + offsetY]);
    parts.push(`<path d="${pointsToPath(outline)}" fill="none" stroke="black" stroke-width="0.02" />`);

    for (const [a, b] of fp.foldEdges) {
      const pa = [a[0] + offsetX, a[1] + offsetY];
      const pb = [b[0] + offsetX, b[1] + offsetY];
      parts.push(
        `<line x1="${pa[0].toFixed(3)}" y1="${pa[1].toFixed(3)}" x2="${pb[0].toFixed(3)}" y2="${pb[1].toFixed(3)}" stroke="black" stroke-width="0.015" stroke-dasharray="0.12,0.1" />`,
      );
    }

    for (const { point, label } of fp.labelPositions) {
      const x = point[0] + offsetX;
      const y = point[1] + offsetY;
      parts.push(
        `<text x="${x.toFixed(3)}" y="${y.toFixed(3)}" font-size="0.28" text-anchor="middle" fill="black">${label}</text>`,
      );
    }

    const centroid = fp.corners.reduce(
      (acc, p): Point => [acc[0] + p[0] / fp.corners.length, acc[1] + p[1] / fp.corners.length],
      [0, 0] as Point,
    );
    const text = (x: number, y: number, size: number, content: string, extra = '') =>
      `<text x="${x.toFixed(3)}" y="${y.toFixed(3)}" font-size="${size}" text-anchor="middle" fill="#777"${extra}>${content}</text>`;
    const [cx, cy] = [centroid[0] + offsetX, centroid[1] + offsetY];

    if (fp.cutout) {
      const hole = fp.cutout.map(([x, y]): Point => [x + offsetX, y + offsetY]);
      parts.push(`<path d="${pointsToPath(hole)}" fill="none" stroke="black" stroke-width="0.02" />`);
      parts.push(text(cx, cy, 0.35, 'Window'));

      // The panel's name has to survive the cut, so it runs along the frame,
      // a quarter of the way down the first side (clear of the edge letter).
      const along = (ring: Point[], i: number) => ring[0][i] * 0.75 + ring[1][i] * 0.25;
      const x = (along(fp.corners, 0) + along(fp.cutout, 0)) / 2 + offsetX;
      const y = (along(fp.corners, 1) + along(fp.cutout, 1)) / 2 + offsetY;
      const [[ax, ay], [bx, by]] = fp.corners;
      let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle <= -90) angle += 180;
      const turn = ` transform="rotate(${angle.toFixed(1)} ${x.toFixed(3)} ${y.toFixed(3)})" dominant-baseline="central"`;
      parts.push(text(x, y, 0.18, fp.typeName || '', turn));
    } else {
      parts.push(text(cx, cy, 0.2, fp.typeName || ''));
    }

    if (fp.markTop) {
      const [x, y] = fp.corners[0];
      const [dx, dy] = [centroid[0] - x, centroid[1] - y];
      const step = 0.6 / Math.hypot(dx, dy);
      // On a window, halfway across the frame so it isn't cut away.
      const [px, py] = fp.cutout
        ? [(x + fp.cutout[0][0]) / 2, (y + fp.cutout[0][1]) / 2]
        : [x + dx * step, y + dy * step];
      parts.push(
        `<circle cx="${(px + offsetX).toFixed(3)}" cy="${(py + offsetY).toFixed(3)}" r="0.09" fill="black" />`,
      );
    }
  }

  parts.push(credit(page), '</svg>');
  return parts.join('\n');
}

export interface Instructions {
  /** For example "Geodesic dome, 3V 5/8, 11 in across". */
  title: string;
  steps: string[];
  panels: { name: string; detail: string; count: number }[];
  /** A line of known length, to check the printer didn't rescale the page. */
  check: { cm: number; label: string };
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Breaks text into lines short enough for the page. */
function wrap(text: string, length = 72) {
  return text.split(' ').reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= length) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

/** The cover sheet: how to build the model, and what it is made of. */
export function buildInstructionsSvg({ title, steps, panels, check }: Instructions, page: PageSize) {
  const parts = openPage(page);
  const left = 2;
  let y = 2.2;
  const line = (content: string, size = 0.38, x = left, gap = size * 1.6) => {
    parts.push(
      `<text x="${x}" y="${y.toFixed(3)}" font-size="${size}" fill="black">${escape(content)}</text>`,
    );
    y += gap;
  };

  line('How to build your model', 0.8);
  line(title, 0.42, left, 1.2);

  line('Check the size first', 0.5);
  line(`This line should measure exactly ${check.label}. If not, print again at 100%.`);
  const end = left + check.cm;
  parts.push(
    `<path d="M ${left} ${y} H ${end} M ${left} ${y - 0.2} v 0.4 M ${end} ${y - 0.2} v 0.4" fill="none" stroke="black" stroke-width="0.03" />`,
  );
  y += 1.2;

  line('Steps', 0.5);
  steps.forEach((step, i) => {
    wrap(step).forEach((text, row) =>
      line(row === 0 ? `${i + 1}. ${text}` : text, 0.38, row === 0 ? left : left + 0.6),
    );
    y += 0.15;
  });
  y += 0.5;

  line('Panels', 0.5);
  for (const { name, detail, count } of panels) line(`${count} × ${name}: ${detail}`);

  parts.push(credit(page), '</svg>');
  return parts.join('\n');
}
