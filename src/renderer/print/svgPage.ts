import { AUTHOR, REPO_URL } from './credit.ts';
import { drawModel, type Model } from './picture.ts';
import type { FlatPanel, PlacedPanel, Point } from '../types.ts';

export interface PageSize {
  pageWidthCm: number;
  pageHeightCm: number;
}

export function openPage({ pageWidthCm, pageHeightCm }: PageSize) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidthCm}cm" height="${pageHeightCm}cm" viewBox="0 0 ${pageWidthCm} ${pageHeightCm}">`,
    `<rect x="0" y="0" width="${pageWidthCm}" height="${pageHeightCm}" fill="white" />`,
  ];
}

/** An SVG transform that turns text to run along a to b, never upside down. */
export function alongEdge([ax, ay]: Point, [bx, by]: Point, x: number, y: number) {
  let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  if (angle > 90) angle -= 180;
  if (angle <= -90) angle += 180;
  return ` transform="rotate(${angle.toFixed(1)} ${x.toFixed(3)} ${y.toFixed(3)})" dominant-baseline="central"`;
}

/** A panel's sides, each with its label and whether it carries a glue tab. */
function sidesOf({ corners, foldEdges, labelPositions }: FlatPanel) {
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const tabbed = foldEdges.some(([start]) => start[0] === a[0] && start[1] === a[1]);
    return { a, b, label: labelPositions[i].point, tabbed, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
}

/**
 * Where "Window" goes on a film panel, so those sheets can be told apart without
 * marking the glass: beside the letter in the longest glue tab. A panel with no
 * tab gets it just inside an edge, where the neighbouring tab will cover it.
 */
function filmSpot(panel: FlatPanel) {
  // A zome's top-corner dot already sits on the first side.
  const free = sidesOf(panel).slice(panel.markTop ? 1 : 0);
  const tabbed = free.filter((s) => s.tabbed);
  const { a, b, label, length } = (tabbed.length ? tabbed : free).sort((p, q) => q.length - p.length)[0];
  // Numbered labels are longer, so need more clearance.
  const shift = Math.max(panel.number ? 0.75 : 0.5, length * 0.25) / length;
  const point: Point = [label[0] + (b[0] - a[0]) * shift, label[1] + (b[1] - a[1]) * shift];
  return { a, b, point };
}

/**
 * Where a panel's number and name go: in its longest glue tab, beyond the edge's
 * label, so nothing is printed on the finished face. A panel with no tab has
 * them just inside an edge instead, where the neighbouring tab will cover them.
 */
function nameSpot(panel: FlatPanel) {
  const { a, b, label, length } = sidesOf(panel).sort(
    (p, q) => Number(q.tabbed) - Number(p.tabbed) || Math.round(q.length * 100) - Math.round(p.length * 100),
  )[0];
  // Straight on from the edge, through its label.
  const away = [label[0] - (a[0] + b[0]) / 2, label[1] - (a[1] + b[1]) / 2];
  const step = 0.3 / Math.hypot(away[0], away[1]);
  const point: Point = [label[0] + away[0] * step, label[1] + away[1] * step];
  return { a, b, point, length };
}

/** Sits in the bottom margin, so it never takes room from the panels. */
export function credit({ pageWidthCm, pageHeightCm }: PageSize) {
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

    fp.labelPositions.forEach(({ point, label }, i) => {
      const x = point[0] + offsetX;
      const y = point[1] + offsetY;
      const turn = alongEdge(fp.corners[i], fp.corners[(i + 1) % fp.corners.length], x, y);
      const size = fp.number ? 0.25 : 0.28;
      parts.push(
        `<text x="${x.toFixed(3)}" y="${y.toFixed(3)}" font-size="${size}" text-anchor="middle" fill="black"${turn}>${label}</text>`,
      );
    });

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
    }

    const name = [fp.number && `#${fp.number}`, fp.typeName].filter(Boolean).join(' · ');
    if (name) {
      const { a, b, point, length } = nameSpot(fp);
      const [x, y] = [point[0] + offsetX, point[1] + offsetY];
      // Smaller on short edges, where the tab narrows.
      const size = Math.max(0.12, Math.min(0.18, (length - 1) / (name.length * 0.55)));
      parts.push(text(x, y, size, name, alongEdge(a, b, x, y)));
    }

    if (fp.film) {
      const { a, b, point } = filmSpot(fp);
      const [x, y] = [point[0] + offsetX, point[1] + offsetY];
      parts.push(text(x, y, 0.18, 'Window', alongEdge(a, b, x, y)));
    }

    if (fp.film && fp.markTop) {
      // Film keeps the middle clear, so which way is up goes by the top corner,
      // next to the first edge's letter.
      const [[ax, ay], [bx, by]] = fp.corners;
      const [lx, ly] = fp.labelPositions[0].point;
      const x = lx + (ax - bx) * 0.25 + offsetX;
      const y = ly + (ay - by) * 0.25 + offsetY;
      parts.push(text(x, y, 0.18, '•', alongEdge(fp.corners[0], fp.corners[1], x, y)));
    }

    if (fp.markTop && !fp.film) {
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
  model: Model;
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

/** The cover sheet: what the model looks like, how to build it and what it is made of. */
export function buildInstructionsSvg({ title, model, steps, panels, check }: Instructions, page: PageSize) {
  const left = 2;

  /** Everything under the picture, laid out from height `y`. */
  function body(y: number) {
    const parts: string[] = [];
    const line = (content: string, size = 0.38, x = left, gap = size * 1.6) => {
      parts.push(
        `<text x="${x}" y="${y.toFixed(3)}" font-size="${size}" fill="black">${escape(content)}</text>`,
      );
      y += gap;
    };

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
    return { parts, end: y };
  }

  // The picture takes whatever height the text leaves, within reason.
  const pictureTop = 3.9;
  const room = page.pageHeightCm - pictureTop - 0.9 - body(0).end - 1;
  const picture = {
    x: left,
    y: pictureTop,
    width: page.pageWidthCm - left * 2,
    height: Math.min(9, Math.max(3, room)),
  };

  return [
    ...openPage(page),
    `<text x="${left}" y="2.2" font-size="0.8" fill="black">How to build your model</text>`,
    `<text x="${left}" y="3.48" font-size="0.42" fill="black">${escape(title)}</text>`,
    drawModel(model, picture),
    ...body(picture.y + picture.height + 0.9).parts,
    credit(page),
    '</svg>',
  ].join('\n');
}
