// Shared by the layout-*.test.ts files. There is one file per paper size and tab
// setting because Node runs test files in parallel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { layoutPages } from '../src/renderer/layout/pageLayout.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { samples } from './helpers.ts';
import type { Point } from '../src/renderer/types.ts';

const MARGIN = 0.7;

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

export function testLayout(paper: keyof typeof PAGE_SIZES_CM, onePerJoint: boolean) {
  const { width, height } = PAGE_SIZES_CM[paper];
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
