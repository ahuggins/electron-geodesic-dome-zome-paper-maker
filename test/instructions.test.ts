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
  });
  for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
    for (const { name, data } of samples) {
      const svg = buildInstructionsSvg(
        {
          title: name,
          steps,
          panels: data.panelTypes.map((t) => ({ name: t.name, detail: t.size ?? 'edges', count: t.count })),
          check: { cm: 10, label: '10 cm' },
        },
        { pageWidthCm: width, pageHeightCm: height },
      );
      const rows = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].map((m) => Number(m[1]));
      // The last row is the credit, which belongs in the margin.
      assert.ok(Math.max(...rows.slice(0, -1)) < height - 1, name);
    }
  }
});
