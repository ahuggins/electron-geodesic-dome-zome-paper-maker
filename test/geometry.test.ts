import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDome } from '../src/renderer/geometry/dome.ts';
import { FRACTIONS, pickFraction } from '../src/renderer/geometry/presets.ts';
import { cross, dot, sub } from '../src/renderer/geometry/vec3.ts';
import { FRAME, flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { baseVertices, domes, hexDomes, samples, yurts, zomes } from './helpers.ts';
import type { Vec3 } from '../src/renderer/types.ts';

test('3V 5/8 dome matches the published strut and panel counts', () => {
  const d = generateDome({ frequency: 3, radius: 1, fraction: 0.625 });
  assert.equal(d.faces.length, 105);
  assert.deepEqual(
    d.strutClasses.map((s) => s.count),
    [30, 55, 80],
  );
  [0.3486, 0.4035, 0.4124].forEach((length, i) => {
    assert.ok(Math.abs(d.strutClasses[i].length - length) < 0.001);
  });
});

test('every shape is a single surface with no missing faces', () => {
  for (const { name, closed, data } of [...domes, ...zomes, ...hexDomes, ...yurts]) {
    const euler = data.vertices.length - data.edges.length + data.faces.length;
    assert.equal(euler, closed ? 2 : 1, name);
  }
});

test('open domes sit level or nearly level', () => {
  for (const { name, closed, data } of domes) {
    if (closed) continue;
    const heights = baseVertices(data).map((v) => v[1]);
    // Some class I cuts are uneven by a few millimetres at 30 cm.
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.5, name);
  }
});

test('open zomes sit exactly level', () => {
  for (const { name, sides, closed, data } of zomes) {
    if (closed) continue;
    const lowest = Math.min(...data.vertices.map((v) => v[1]));
    const onFloor = data.vertices.filter((v) => v[1] - lowest < 1e-6);
    assert.equal(onFloor.length, sides, name);
  }
});

test('zome diamonds are flat with four equal sides', () => {
  for (const { name, data } of zomes) {
    for (const { vertices3d, edgeClasses } of data.panelInstances) {
      if (vertices3d.length !== 4) continue;
      const [a, b, c, d] = vertices3d;
      assert.ok(Math.abs(dot(sub(d, a), cross(sub(b, a), sub(c, a)))) < 1e-6, name);
      assert.equal(new Set(edgeClasses).size, 1, name);
    }
  }
});

test('open hex domes and yurts sit exactly level', () => {
  for (const { name, closed, data } of [...hexDomes, ...yurts]) {
    if (closed) continue;
    const heights = baseVertices(data).map((v) => v[1]);
    assert.ok(Math.max(...heights) - Math.min(...heights) < 1e-6, name);
  }
});

test('hex dome and yurt panels are flat and face outward', () => {
  for (const { name, data } of [...hexDomes, ...yurts]) {
    for (const { vertices3d } of data.panelInstances) {
      const [a, b, c] = vertices3d;
      const normal = cross(sub(b, a), sub(c, a));
      assert.ok(dot(normal, a) > 0, name);
      for (const p of vertices3d) assert.ok(Math.abs(dot(sub(p, a), normal)) < 1e-6, name);
    }
  }
});

test('a full 3V hex dome has 12 pentagons and 80 hexagons', () => {
  const full = hexDomes.find((d) => d.name === '3V hex dome, Full')!;
  const sides = full.data.faces.map((face) => face.length);
  assert.equal(sides.filter((n) => n === 5).length, 12);
  assert.equal(sides.filter((n) => n === 6).length, 80);
});

test('a frequency without the chosen fraction offers the closest one', () => {
  assert.equal(pickFraction(FRACTIONS[3], '5/8')[1], '5/8');
  assert.equal(pickFraction(FRACTIONS[2], '5/8')[1], '1/2');
  assert.equal(pickFraction(FRACTIONS[2], 'Full')[1], 'Full');
});

test('a window leaves an even frame inside its panel', () => {
  for (const { name, data } of samples) {
    const windows = new Set(data.panelInstances.map((p) => p.id));
    for (const { corners, cutout } of flattenPanels(data.panelInstances, { windows })) {
      const gaps = corners.map(([x, y], i) => {
        const [x2, y2] = corners[(i + 1) % corners.length];
        const [px, py] = cutout![i];
        return Math.abs((x2 - x) * (py - y) - (y2 - y) * (px - x)) / Math.hypot(x2 - x, y2 - y);
      });
      assert.ok(Math.min(...gaps) > 0.05 && Math.max(...gaps) <= FRAME + 1e-9, name);
      assert.ok(Math.max(...gaps) - Math.min(...gaps) < 1e-9, name);
    }
  }
});

test('no panel prints mirror-image', () => {
  for (const { name, data } of samples) {
    const heights = data.vertices.map((v) => v[1]);
    const middle: Vec3 = [0, (Math.min(...heights) + Math.max(...heights)) / 2, 0];
    for (const face of data.faces) {
      const [a, b, c] = face.map((v) => data.vertices[v]);
      assert.ok(dot(cross(sub(b, a), sub(c, a)), sub(a, middle)) > 0, name);
    }
  }
});
