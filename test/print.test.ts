import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDome } from '../src/renderer/geometry/dome.ts';
import { distance } from '../src/renderer/geometry/vec3.ts';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { layoutPages } from '../src/renderer/layout/pageLayout.ts';
import { toCm } from '../src/renderer/units.ts';
import { samples } from './helpers.ts';

test('flattened edges are the same length as the 3D edges', () => {
  for (const { name, data } of samples) {
    flattenPanels(data.panelInstances).forEach(({ corners }, n) => {
      const solid = data.panelInstances[n].vertices3d;
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length];
        const printed = Math.hypot(b[0] - a[0], b[1] - a[1]);
        assert.ok(Math.abs(printed - distance(solid[i], solid[(i + 1) % solid.length])) < 1e-6, name);
      });
    });
  }
});

test('one tab per joint gives every shared edge exactly one tab', () => {
  for (const { name, data } of samples) {
    const flat = flattenPanels(data.panelInstances, { onePerJoint: true });
    const tabs = flat.reduce((sum, p) => sum + p.foldEdges.length, 0);
    assert.equal(tabs, data.edges.length, name);
  }
});

test('the default dome does not start using more paper', () => {
  const d = generateDome({ frequency: 3, radius: toCm(11, 'in') / 2, fraction: 0.625 });
  const count = (onePerJoint: boolean) =>
    layoutPages(flattenPanels(d.panelInstances, { onePerJoint }), { pageWidth: 21.59, pageHeight: 27.94 })
      .pages.length;
  assert.ok(count(false) <= 10);
  assert.ok(count(true) <= 7);
});

test('panels too big for the paper are counted, not silently dropped', () => {
  const d = generateDome({ frequency: 3, radius: 150, fraction: 0.625 });
  const { skipped } = layoutPages(flattenPanels(d.panelInstances), { pageWidth: 21.59, pageHeight: 27.94 });
  assert.equal(skipped, d.faces.length);
});
