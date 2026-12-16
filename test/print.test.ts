import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDome } from '../src/renderer/geometry/dome.ts';
import { distance } from '../src/renderer/geometry/vec3.ts';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { layoutPages } from '../src/renderer/layout/pageLayout.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { domes, zomes } from './helpers.ts';
import type { Point } from '../src/renderer/types.ts';

const MARGIN = 0.7;
const samples = [...domes, ...zomes.filter((z) => z.name.includes('54.7 degrees, 6 levels'))];

const side = (a: Point, b: Point, c: Point) =>
  Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const crosses = (a: Point, b: Point, c: Point, d: Point) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const inside = (p: Point, shape: Point[]) =>
  shape.reduce((odd, a, i) => {
    const b = shape[(i + 1) % shape.length];
    const hit = a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
    return hit ? !odd : odd;
  }, false);
const overlaps = (p: Point[], q: Point[]) =>
  p.some((a, i) => q.some((c, j) => crosses(a, p[(i + 1) % p.length], c, q[(j + 1) % q.length]))) ||
  p.some((v) => inside(v, q)) ||
  q.some((v) => inside(v, p));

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

for (const [paper, { width, height }] of Object.entries(PAGE_SIZES_CM)) {
  for (const onePerJoint of [false, true]) {
    test(`${paper}, ${onePerJoint ? 'one tab per joint' : 'tabs on every edge'}: nothing lost, overlapping or off the page`, () => {
      for (const { name, data } of samples) {
        const { pages, skipped } = layoutPages(flattenPanels(data.panelInstances, { onePerJoint }), {
          pageWidth: width,
          pageHeight: height,
        });
        assert.equal(skipped, 0, name);
        assert.equal(pages.flatMap((p) => p.items).length, data.faces.length, name);
        for (const { items } of pages) {
          items.forEach(({ fp }, i) => {
            for (const [x, y] of fp.outline) {
              assert.ok(x >= MARGIN - 0.01 && x <= width - MARGIN + 0.01, name);
              assert.ok(y >= MARGIN - 0.01 && y <= height - MARGIN + 0.01, name);
            }
            for (const other of items.slice(i + 1)) assert.ok(!overlaps(fp.outline, other.fp.outline), name);
          });
        }
      }
    });
  }
}

test('the default dome does not start using more paper', () => {
  const d = generateDome({ frequency: 3, radius: 15, fraction: 0.625 });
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
