import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseObj } from '../src/renderer/geometry/obj.ts';
import { generateModel } from '../src/renderer/geometry/model.ts';
import { flattenPanels } from '../src/renderer/flatten/flattenTriangle.ts';
import { layoutPages } from '../src/renderer/layout/pageLayout.ts';
import { numberModel } from '../src/renderer/print/numbering.ts';
import { DEFAULT_DESIGN, parseDesign, serializeDesign } from '../src/renderer/design.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { cross, dot, sub } from '../src/renderer/geometry/vec3.ts';
import type { Vec3 } from '../src/renderer/types.ts';

const CUBE = `# a cube, written with quads
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
v 0 0 1
v 1 0 1
v 1 1 1
v 0 1 1
f 1 4 3 2
f 5 6 7 8
f 1 2 6 5
f 2 3 7 6
f 3 4 8 7
f 4 1 5 8
`;

test('quads stay quads, and faces use the v/vt/vn and negative forms', () => {
  assert.equal(parseObj(CUBE).faces.length, 6);
  const text =
    'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nvt 0 0\nvn 0 0 1\nf 1/1/1 3/1/1 2/1/1\nf -4/1 -3 -1\nf 1 2 4\nf 2 3 4\n';
  assert.equal(parseObj(text).faces.length, 4);
});

test('a cube written inside out is turned the right way round', () => {
  const inside = CUBE.replace(/^f (\d+) (\d+) (\d+) (\d+)$/gm, 'f $4 $3 $2 $1');
  for (const text of [CUBE, inside]) {
    const { vertices, faces } = parseObj(text);
    const middle: Vec3 = [0.5, 0.5, 0.5];
    for (const [a, b, c] of faces.map((f) => f.map((i) => vertices[i]))) {
      assert.ok(dot(cross(sub(b, a), sub(c, a)), sub(a, middle)) > 0);
    }
  }
});

test('corners at the same place are joined, and a bent quad is split in two', () => {
  const apart = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3\nf 4 5 6\n';
  assert.equal(parseObj(apart).vertices.length, 4);
  const bent = 'v 0 0 0\nv 1 0 0\nv 1 1 0.5\nv 0 1 0\nf 1 2 3 4\n';
  assert.equal(parseObj(bent).faces.length, 2);
});

test('files that are not models are refused with a reason', () => {
  assert.throws(() => parseObj('hello'), /No faces/);
  assert.throws(() => parseObj('v 0 0 0\nf 1 2 3\n'), /does not exist/);
  assert.throws(() => parseObj('v a b c\n'), /bad numbers/);
});

for (const file of ['black-bear', 'teddy-bear']) {
  test(`the ${file} sample prints: every panel fits and every number is used once`, () => {
    const parsed = parseObj(readFileSync(new URL(`../examples/${file}.obj`, import.meta.url), 'utf8'));
    assert.ok(parsed.parts.length > 5);
    const solid = generateModel(parsed, 14);

    const xs = [0, 1, 2].map((i) => {
      const values = solid.vertices.map((v) => v[i]);
      return Math.max(...values) - Math.min(...values);
    });
    assert.ok(Math.abs(Math.max(...xs) - 28) < 1e-6);
    assert.equal(
      solid.panelTypes.reduce((n, t) => n + t.count, 0),
      solid.faces.length,
    );

    const numbering = numberModel(solid);
    assert.deepEqual(
      [...numbering.panels].sort((a, b) => a - b),
      solid.faces.map((_, i) => i + 1),
    );
    // Panels are numbered part by part, so a part's numbers run on from each other.
    for (const part of new Set(solid.parts)) {
      const numbers = solid.faces.flatMap((_, f) => (solid.parts![f] === part ? [numbering.panels[f]] : []));
      assert.equal(Math.max(...numbers) - Math.min(...numbers) + 1, numbers.length);
    }

    for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
      const flat = flattenPanels(solid.panelInstances, { numbering });
      const layout = layoutPages(flat, { pageWidth: width, pageHeight: height });
      assert.equal(layout.skipped, 0);
    }
  });
}

test('a design keeps its model through saving and opening', () => {
  const model = { name: 'cube.obj', obj: CUBE };
  const design = { ...DEFAULT_DESIGN, settings: { ...DEFAULT_DESIGN.settings, structure: 'model' }, model };
  const opened = parseDesign(serializeDesign(design));
  assert.deepEqual(opened.model, model);
  assert.equal(serializeDesign(opened), serializeDesign(design));
});
