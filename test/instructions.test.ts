import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps } from '../src/renderer/print/instructions.ts';
import { buildInstructionsSvg } from '../src/renderer/print/svgPage.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { samples } from './helpers.ts';

test('the instruction page fits on the paper for every shape', () => {
  const steps = buildSteps({
    structure: 'zome',
    onePerJoint: true,
    windows: { film: true, first: 8, last: 10 },
    mapPage: 2,
  });
  for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
    for (const { name, data } of samples) {
      const svg = buildInstructionsSvg(
        {
          title: name,
          model: { ...data, windows: new Set([0]) },
          steps,
          panels: data.panelTypes.map((t) => ({ name: t.name, detail: t.size ?? 'edges', count: t.count })),
          check: { cm: 10, label: '10 cm' },
        },
        { pageWidthCm: width, pageHeightCm: height },
      );
      const rows = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].map((m) => Number(m[1]));
      // The last row is the credit, which belongs in the margin.
      assert.ok(Math.max(...rows.slice(0, -1)) < height - 1, name);
      // The drawing stays on the page, above the Panels heading. These test panels have no outlines, so every polygon is the drawing.
      const panelsRow = Number(svg.match(/y="([\d.]+)"[^>]*>Panels</)![1]);
      const points = [...svg.matchAll(/<polygon points="([^"]+)"/g)].flatMap((m) =>
        m[1].split(' ').map((p) => p.split(',').map(Number)),
      );
      assert.ok(points.length > 0, name);
      assert.ok(
        points.every(([x, y]) => x >= 0 && x <= width && y > 2 && y < panelsRow),
        name,
      );
    }
  }
});
