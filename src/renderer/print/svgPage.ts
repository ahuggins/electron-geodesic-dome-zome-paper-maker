import type { PlacedPanel, Point } from '../types.ts';

function pointsToPath(points: Point[]) {
  const [first, ...rest] = points;
  let d = `M ${first[0].toFixed(3)} ${first[1].toFixed(3)} `;
  d += rest.map((p) => `L ${p[0].toFixed(3)} ${p[1].toFixed(3)} `).join('');
  d += 'Z';
  return d;
}

/** Builds an SVG string (coordinate units = cm) for one printable page. */
export function buildPageSvg(
  pageItems: PlacedPanel[],
  { pageWidthCm, pageHeightCm }: { pageWidthCm: number; pageHeightCm: number },
) {
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidthCm}cm" height="${pageHeightCm}cm" viewBox="0 0 ${pageWidthCm} ${pageHeightCm}">`,
  );
  parts.push(`<rect x="0" y="0" width="${pageWidthCm}" height="${pageHeightCm}" fill="white" />`);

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
    parts.push(
      `<text x="${(centroid[0] + offsetX).toFixed(3)}" y="${(centroid[1] + offsetY).toFixed(3)}" font-size="0.2" text-anchor="middle" fill="#777">${fp.typeName || ''}</text>`,
    );

    if (fp.markTop) {
      const [x, y] = fp.corners[0];
      const [dx, dy] = [centroid[0] - x, centroid[1] - y];
      const step = 0.6 / Math.hypot(dx, dy);
      parts.push(
        `<circle cx="${(x + dx * step + offsetX).toFixed(3)}" cy="${(y + dy * step + offsetY).toFixed(3)}" r="0.09" fill="black" />`,
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}
