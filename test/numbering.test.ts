import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { buildMapSvgs } from '../src/renderer/print/map.ts';
import { numberModel } from '../src/renderer/print/numbering.ts';
import { buildPageSvg } from '../src/renderer/print/svgPage.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import type { Point } from '../src/renderer/types.ts';
import { samples } from './helpers.ts';

test('every panel has its own number and every joint number is on two sides', () => {
  for (const { name, data } of samples) {
    const numbering = numberModel(data);
    assert.deepEqual(
      [...numbering.panels].sort((a, b) => a - b),
      data.faces.map((_, i) => i + 1),
      name,
    );

    // Each number names one edge of the model, seen from both of its panels.
    const edges = new Map<number, string[]>();
    data.faces.forEach((face, f) =>
      face.forEach((v, i) => {
        const joint = numbering.joints[f][i];
        const edge = [v, face[(i + 1) % face.length]].sort((a, b) => a - b).join('-');
        if (joint !== undefined) edges.set(joint, [...(edges.get(joint) ?? []), edge]);
      }),
    );
    for (const sides of edges.values()) {
      assert.equal(sides.length, 2, name);
      assert.equal(sides[0], sides[1], name);
    }

    const labels = flattenPanels(data.panelInstances, { numbering }).flatMap((fp) =>
      fp.labelPositions.map((l) => l.label),
    );
    assert.equal(labels.filter((l) => /\d/.test(l)).length, edges.size * 2, name);
  }
});

test('the steps sit above the first map and the map still fits the paper', () => {
  const steps = ['Cut out every panel.', 'Glue the tabs. '.repeat(12), 'Join the panels in number order.'];
  for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
    for (const { name, data } of samples) {
      const pages = buildMapSvgs(
        { ...data, windows: new Set() },
        numberModel(data),
        { pageWidthCm: width, pageHeightCm: height },
        undefined,
        steps,
      );
      assert.ok(pages[0].includes('Cut out every panel.'), name);
      assert.ok(
        pages.slice(1).every((svg) => !svg.includes('Cut out every panel.')),
        name,
      );
      // Step lines start at the left margin or just inside it.
      const rows = [...pages[0].matchAll(/<text x="(?:2|2\.6)" y="([\d.]+)"/g)].map((m) => Number(m[1]));
      const lastText = Math.max(...rows);
      const shapes = [...pages[0].matchAll(/<polygon points="([^"]+)"/g)];
      const ys = shapes.flatMap((m) => m[1].split(' ').map((p) => Number(p.split(',')[1])));
      assert.ok(Math.min(...ys) > lastText - 0.5, name);
      assert.ok(Math.max(...ys) <= height - 1, name);
    }
  }
});

test('the assembly map shows every panel once, on the paper', () => {
  for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
    for (const { name, data } of samples) {
      const pages = buildMapSvgs({ ...data, windows: new Set() }, numberModel(data), {
        pageWidthCm: width,
        pageHeightCm: height,
      });
      const shapes = pages.flatMap((svg) => [...svg.matchAll(/<polygon points="([^"]+)"/g)]);
      assert.equal(shapes.length, data.faces.length, name);
      const points = shapes.flatMap((m) => m[1].split(' ').map((p) => p.split(',').map(Number)));
      assert.ok(
        points.every(([x, y]) => x >= 0 && x <= width && y >= 3 && y <= height - 1),
        name,
      );
    }
  }
});

/** Whether a point is inside a polygon, by counting the sides to one side of it. */
function inside([x, y]: number[], polygon: Point[]) {
  return polygon.reduce((within, [ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const crosses = ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax);
    return crosses ? !within : within;
  }, false);
}

test('numbers, names and film markings print in glue tabs, not on the face', () => {
  for (const { name, data } of samples) {
    const numbering = numberModel(data);
    const windows = new Set(data.faces.map((_, i) => i));
    for (const film of [false, true]) {
      const flat = flattenPanels(data.panelInstances, {
        numbering,
        film,
        windows: film ? windows : new Set(),
      });
      for (const fp of flat) {
        const svg = buildPageSvg([{ fp, offsetX: 0, offsetY: 0 }], { pageWidthCm: 30, pageHeightCm: 30 });
        const marks = [...svg.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>(#[^<]*|Window)</g)];
        assert.equal(marks.length, film ? 2 : 1, name);
        for (const [, x, y, words] of marks) {
          const point = [Number(x), Number(y)];
          assert.ok(!inside(point, fp.corners) && inside(point, fp.outline), `${name}: ${words}`);
        }
      }
    }
  }
});
