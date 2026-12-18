import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseObj, type ParsedModel } from '../src/renderer/geometry/obj.ts';
import { tweakModel } from '../src/renderer/geometry/simplify.ts';
import { generateModel } from '../src/renderer/geometry/model.ts';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { layoutPages } from '../src/renderer/layout/pageLayout.ts';
import { numberModel } from '../src/renderer/print/numbering.ts';
import { cross, dot, length, normalize, sub } from '../src/renderer/geometry/vec3.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { DEFAULT_DESIGN, parseDesign, serializeDesign } from '../src/renderer/design.ts';
import { generateShape } from '../src/renderer/shapes/index.ts';

const load = (name: string) =>
  parseObj(readFileSync(new URL(`../examples/${name}.obj`, import.meta.url), 'utf8'));
const SAMPLES = ['black-bear', 'teddy-bear', 'pmg-logo', 'pmg-logo-linked'];

/** Each part must be a closed surface, with its faces listed anticlockwise from outside. */
function assertSound({ vertices, faces, partOf }: ParsedModel, name: string) {
  const uses = new Map<string, number>();
  const volume = new Map<number, number>();
  faces.forEach((face, f) => {
    face.forEach((a, i) => {
      const key = `${partOf[f]}:${[a, face[(i + 1) % face.length]].sort((x, y) => x - y).join('-')}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    });
    for (let i = 1; i + 1 < face.length; i++) {
      const v = dot(vertices[face[0]], cross(vertices[face[i]], vertices[face[i + 1]])) / 6;
      volume.set(partOf[f], (volume.get(partOf[f]) ?? 0) + v);
    }
  });
  assert.ok(
    [...uses.values()].every((n) => n === 2),
    `${name}: every edge joins two faces`,
  );
  assert.ok(
    [...volume.values()].every((v) => v > 0),
    `${name}: faces point outwards`,
  );
}

test('keeping fewer triangles gives fewer panels, and every part stays a closed solid', () => {
  for (const sample of SAMPLES) {
    const model = load(sample);
    let before = Infinity;
    for (const keep of [0.5, 0.25, 0.12]) {
      const tweaked = tweakModel(model, { keep, merge: 0 });
      assertSound(tweaked, `${sample} at ${keep}`);
      assert.ok(tweaked.faces.length < before, `${sample}: ${keep} is smaller than the one before`);
      assert.ok(tweaked.faces.every((f) => f.length === 3));
      before = tweaked.faces.length;
      // Every part keeps at least a tetrahedron, so none disappears.
      for (let part = 0; part < model.parts.length; part++) {
        assert.ok(tweaked.partOf.filter((p) => p === part).length >= 4, `${sample}: ${model.parts[part]}`);
      }
    }
  }
});

test('collapsing stays close to the original shape', () => {
  const model = load('black-bear');
  const tweaked = tweakModel(model, { keep: 0.25, merge: 0 });
  const extent = (vs: ParsedModel['vertices']) =>
    [0, 1, 2].map((i) => Math.max(...vs.map((v) => v[i])) - Math.min(...vs.map((v) => v[i])));
  const [before, after] = [extent(model.vertices), extent(tweaked.vertices)];
  // A fifth of the triangles still fills out most of the volume.
  for (let i = 0; i < 3; i++)
    assert.ok(after[i] > before[i] * 0.8 && after[i] < before[i] * 1.05, `axis ${i}`);
});

test('merging joins flat neighbours: a cube of triangles becomes six squares', () => {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i): [number, number, number] => [
    i & 1,
    (i >> 1) & 1,
    (i >> 2) & 1,
  ]);
  const quads = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ];
  const triangles = quads.flatMap(([a, b, c, d]) => [
    [a, b, c],
    [a, c, d],
  ]);
  const model: ParsedModel = {
    vertices: corners,
    faces: triangles,
    parts: ['cube'],
    partOf: triangles.map(() => 0),
  };
  assertSound(model, 'cube of triangles');
  const merged = tweakModel(model, { keep: 1, merge: 0.001 });
  assert.equal(merged.faces.length, 6);
  assert.ok(merged.faces.every((f) => f.length === 4));
  assertSound(merged, 'cube of squares');
});

test('merged faces are convex, nearly flat, and no part gets less closed', () => {
  for (const sample of SAMPLES) {
    const model = load(sample);
    for (const [keep, merge] of [
      [1, 0.015],
      [0.25, 0.015],
      [0.12, 0.03],
    ]) {
      const tweaked = tweakModel(model, { keep, merge });
      assertSound(tweaked, `${sample} ${keep}/${merge}`);
      const extent = Math.max(
        ...[0, 1, 2].map(
          (i) => Math.max(...model.vertices.map((v) => v[i])) - Math.min(...model.vertices.map((v) => v[i])),
        ),
      );
      for (const face of tweaked.faces) {
        const points = face.map((v) => tweaked.vertices[v]);
        const middle = [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length) as [
          number,
          number,
          number,
        ];
        const normal = normalize(
          points.reduce(
            (n, p, i) => {
              const q = points[(i + 1) % points.length];
              return [
                n[0] + (p[1] - q[1]) * (p[2] + q[2]),
                n[1] + (p[2] - q[2]) * (p[0] + q[0]),
                n[2] + (p[0] - q[0]) * (p[1] + q[1]),
              ];
            },
            [0, 0, 0] as [number, number, number],
          ),
        );
        // Faces that were already in the file may be bent; merged ones are held to the setting.
        if (face.length > 4 || merge > 0) {
          const bend = Math.max(...points.map((p) => Math.abs(dot(normal, sub(p, middle)))));
          if (!model.faces.some((f) => f.length === face.length && f.every((v) => face.includes(v)))) {
            assert.ok(bend <= merge * extent + 1e-9, `${sample}: a face bends ${bend}`);
          }
        }
        points.forEach((p, i) => {
          const [q, r] = [points[(i + 1) % points.length], points[(i + 2) % points.length]];
          assert.ok(
            dot(normal, cross(sub(q, p), sub(r, q))) / (length(sub(q, p)) * length(sub(r, q))) > -1e-6,
          );
        });
      }
    }
  }
});

test('every tweak still prints: all panels fit and are numbered once', () => {
  for (const sample of SAMPLES) {
    for (const [keep, merge] of [
      [1, 0],
      [0.5, 0.005],
      [0.25, 0.015],
      [0.12, 0.03],
    ]) {
      const solid = generateModel(tweakModel(load(sample), { keep, merge }), 14);
      const numbering = numberModel(solid);
      assert.deepEqual(
        [...numbering.panels].sort((a, b) => a - b),
        solid.faces.map((_, i) => i + 1),
      );
      for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
        const layout = layoutPages(flattenPanels(solid.panelInstances, { numbering }), {
          pageWidth: width,
          pageHeight: height,
        });
        assert.equal(layout.skipped, 0, `${sample} ${keep}/${merge}`);
      }
    }
  }
});

test('the model shape follows its Detail and Merge settings, and they are saved', () => {
  const obj = readFileSync(new URL('../examples/black-bear.obj', import.meta.url), 'utf8');
  const model = { name: 'black-bear.obj', obj };
  const faces = (detail: string, merge: string) =>
    generateShape('model', { detail, merge }, 14, model).faces.length;
  assert.equal(faces('1', '0'), 420);
  assert.ok(faces('0.25', '0') < 120);
  assert.ok(faces('0.25', '0.015') < faces('0.25', '0'));

  const design = {
    ...DEFAULT_DESIGN,
    settings: { ...DEFAULT_DESIGN.settings, structure: 'model' },
    params: { ...DEFAULT_DESIGN.params, model: { detail: '0.25', merge: '0.015' } },
    model,
  };
  assert.deepEqual(parseDesign(serializeDesign(design)).params.model, { detail: '0.25', merge: '0.015' });
});
