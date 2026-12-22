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
  /** `corners` are the flat shape, drawn as a small picture beside the name. */
  panels: { name: string; detail: string; count: number; corners?: Point[] }[];
  /** A line of known length, to check the printer didn't rescale the page. */
  check: { cm: number; label: string };
}

/** Width of a bank card (ISO/IEC 7810 ID-1): 85.60 mm. */
const CARD_WIDTH_CM = 8.56;
/** Length of any US bill, whatever the denomination: 6.14 in. */
const DOLLAR_LENGTH_CM = 15.6;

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

/**
 * The panel types as a grid of cards. Each is the shape itself, as large as the
 * card allows, with its count and name written inside it and its size underneath.
 * More types get narrower cards, so the grid stays short.
 */
function panelCards(
  panels: Instructions['panels'],
  top: number,
  left: number,
  width: number,
  boxHeight: number,
) {
  const columns = panels.length > 8 ? 4 : panels.length > 2 ? 3 : Math.max(1, panels.length);
  const cardWidth = width / columns;
  const boxWidth = cardWidth - 0.4;
  const rows = Math.ceil(panels.length / columns);
  const detailRows = (detail: string) => wrap(detail, columns === 4 ? 24 : 30);
  const rowHeights = Array.from({ length: rows }, (_, r) =>
    Math.max(...panels.slice(r * columns, (r + 1) * columns).map((p) => detailRows(p.detail).length)),
  ).map((lines) => boxHeight + 0.2 + lines * 0.42 + 0.35);

  const parts: string[] = [];
  let y = top;
  panels.forEach(({ name, detail, count, corners }, i) => {
    if (i % columns === 0 && i > 0) y += rowHeights[i / columns - 1];
    const x = left + (i % columns) * cardWidth;
    let label: Point = [x + boxWidth / 2, y + boxHeight / 2];
    if (corners) {
      const [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
      const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
      const [w, h] = [Math.max(...xs) - minX, Math.max(...ys) - minY];
      const scale = Math.min(boxWidth / w, boxHeight / h);
      const [dx, dy] = [x + (boxWidth - w * scale) / 2, y + (boxHeight - h * scale) / 2];
      const place = ([cx, cy]: Point): Point => [dx + (cx - minX) * scale, dy + (cy - minY) * scale];
      const placed = corners.map(place);
      parts.push(
        `<polygon points="${placed.map(([px, py]) => `${px.toFixed(3)},${py.toFixed(3)}`).join(' ')}" fill="none" stroke="black" stroke-width="0.04" stroke-linejoin="round" />`,
      );
      label = [0, 1].map((k) => placed.reduce((sum, c) => sum + c[k], 0) / placed.length) as Point;
    }
    // A white halo keeps the words readable where they cross an edge of a thin shape.
    parts.push(
      `<text x="${label[0].toFixed(3)}" y="${label[1].toFixed(3)}" font-size="0.378" text-anchor="middle" dominant-baseline="central" fill="black" stroke="white" stroke-width="0.12" paint-order="stroke">${escape(`${count} × ${name}`)}</text>`,
    );
    detailRows(detail).forEach((row, r) =>
      parts.push(
        `<text x="${(x + boxWidth / 2).toFixed(3)}" y="${(y + boxHeight + 0.5 + r * 0.42).toFixed(3)}" font-size="0.32" text-anchor="middle" fill="black">${escape(row)}</text>`,
      ),
    );
  });
  return { parts, boxHeight, height: rowHeights.reduce((sum, h) => sum + h, 0) };
}

/** The steps as a numbered list from height `y`, with the height where it ends. */
export function stepsBlock(steps: string[], y: number, left = 2) {
  const parts: string[] = [];
  const line = (content: string, size: number, x: number) => {
    parts.push(
      `<text x="${x}" y="${y.toFixed(3)}" font-size="${size}" fill="black">${escape(content)}</text>`,
    );
    y += size * 1.6;
  };
  line('Steps', 0.5, left);
  steps.forEach((step, i) => {
    wrap(step).forEach((text, row) =>
      line(row === 0 ? `${i + 1}. ${text}` : text, 0.38, row === 0 ? left : left + 0.6),
    );
    y += 0.15;
  });
  return { parts, end: y + 0.5 };
}

/** The print scale test, from height `y`: one line with a mark for each thing to measure it by. */
function scaleTest(check: Instructions['check'], y: number, left: number) {
  const parts: string[] = [];
  const line = (content: string, size: number) => {
    parts.push(
      `<text x="${left}" y="${y.toFixed(3)}" font-size="${size}" fill="black">${escape(content)}</text>`,
    );
    y += size * 1.6;
  };
  line('Print scale test', 0.5);
  line('Hold a ruler, card or bill to the line. If a mark is off, print again at 100%.', 0.38);
  y += 0.5;
  const end = left + DOLLAR_LENGTH_CM;
  const marks = [
    { cm: CARD_WIDTH_CM, label: 'Credit card width', above: false },
    { cm: check.cm, label: check.label, above: true },
    { cm: DOLLAR_LENGTH_CM, label: 'Any US bill, end to end', above: false },
  ];
  parts.push(
    `<path d="M ${left} ${y} H ${end} M ${left} ${y - 0.25} v 0.5${marks
      .map(({ cm }) => ` M ${left + cm} ${y - 0.25} v 0.5`)
      .join('')}" fill="none" stroke="black" stroke-width="0.03" />`,
  );
  for (const { cm, label, above } of marks) {
    const anchor = cm === DOLLAR_LENGTH_CM ? 'end' : 'middle';
    parts.push(
      `<text x="${(left + cm).toFixed(3)}" y="${(above ? y - 0.4 : y + 0.75).toFixed(3)}" font-size="0.32" text-anchor="${anchor}" fill="black">${escape(label)}</text>`,
    );
  }
  return { parts, end: y + 1.9 };
}

/**
 * The cover sheet, top to bottom: the print scale test, a side view of the
 * finished model and the panels to cut. The steps go on the assembly map page when
 * there is one, so pass none here then.
 */
export function buildInstructionsSvg({ title, model, steps, panels, check }: Instructions, page: PageSize) {
  const left = 2;
  const width = page.pageWidthCm - left * 2;
  const parts = [...openPage(page)];

  const scale = scaleTest(check, 2.2, left);
  parts.push(...scale.parts);
  let y = scale.end;
  if (steps.length) {
    const block = stepsBlock(steps, y, left);
    parts.push(...block.parts);
    y = block.end;
  }
  // The panels go last, as big as they can be while the picture keeps a decent size.
  const bottom = page.pageHeightCm - 1.2;
  const captionRoom = 1.2;
  const headingRoom = 0.9;
  const wanted = 7;
  let cards = panelCards(panels, 0, left, width, 1.7);
  for (const boxHeight of [4.4, 3.9, 3.4, 3, 2.6, 2.3, 2, 1.7]) {
    cards = panelCards(panels, 0, left, width, boxHeight);
    if (bottom - headingRoom - cards.height - captionRoom - y >= wanted) break;
  }
  const cardsTop = bottom - cards.height;

  const picture = { x: left, y, width, height: Math.max(1, cardsTop - headingRoom - captionRoom - y) };
  parts.push(
    drawModel(model, picture),
    `<text x="${page.pageWidthCm / 2}" y="${(picture.y + picture.height + 0.8).toFixed(3)}" font-size="0.42" text-anchor="middle" fill="black">${escape(title)}</text>`,
    `<text x="${left}" y="${(cardsTop - 0.4).toFixed(3)}" font-size="0.5" fill="black">Panels</text>`,
    ...panelCards(panels, cardsTop, left, width, cards.boxHeight).parts,
    credit(page),
    '</svg>',
  );
  return parts.join('\n');
}
