import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDome } from '../src/renderer/geometry/dome.js';
import { cross, dot, sub } from '../src/renderer/geometry/vec3.js';
import { baseVertices, domes, zomes } from './helpers.mjs';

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
  for (const { name, closed, data } of [...domes, ...zomes]) {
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
