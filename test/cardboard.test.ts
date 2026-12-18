import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupCongruent, letters } from '../src/renderer/geometry/congruence.ts';
import { parseObj } from '../src/renderer/geometry/obj.ts';
import { generateModel } from '../src/renderer/geometry/model.ts';
import { buildTemplatePages, describeEdges, makeTemplates } from '../src/renderer/print/templates.ts';
import { buildSteps } from '../src/renderer/print/instructions.ts';
import { buildMapSvgs } from '../src/renderer/print/map.ts';
import { numberModel } from '../src/renderer/print/numbering.ts';
import { DEFAULT_DESIGN, parseDesign, serializeDesign } from '../src/renderer/design.ts';
import { PAGE_SIZES_CM } from '../src/renderer/units.ts';
import { distance } from '../src/renderer/geometry/vec3.ts';
import { domes, hexDomes, platonics, prisms, samples, yurts, zomes } from './helpers.ts';

const NONE = new Set<number>();

test('panel letters run A to Z and then AA, AB', () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52].map(letters), ['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA']);
});

test('a cube is one shape cut six times, and a prism is its end and its side', () => {
  const cube = platonics.find((p) => p.name === 'cube')!.data;
  const { types } = groupCongruent(cube.panelInstances, NONE);
  assert.deepEqual(
    types.map((t) => t.members.length),
    [6],
  );

  for (const { name, data } of prisms) {
    const sides = Number(name.split('-')[0]);
    const grouped = groupCongruent(data.panelInstances, NONE)
      .types.map((t) => t.members.length)
      .sort((a, b) => a - b);
    assert.deepEqual(grouped, [2, sides], name);
  }
});

test('every panel lands in exactly one group, and everything in a group is the same size', () => {
  for (const { name, data } of [
    ...domes,
    ...hexDomes,
    ...zomes.slice(0, 12),
    ...yurts.slice(0, 4),
    ...platonics,
  ]) {
    const { types, typeOf } = groupCongruent(data.panelInstances, NONE);
    const all = types.flatMap((t) => t.members).sort((a, b) => a - b);
    assert.deepEqual(
      all,
      data.panelInstances.map((_, i) => i),
      name,
    );
    for (const { members } of types) {
      const sizes = members
        .map((m) => data.panelInstances[m].vertices3d)
        .map((v) => v.map((p, i) => distance(p, v[(i + 1) % v.length])).sort((a, b) => a - b));
      for (const s of sizes)
        s.forEach((l, i) => assert.ok(Math.abs(l - sizes[0][i]) < 0.01 * sizes[0][i], name));
    }
    assert.ok(typeOf.every(Boolean), name);
    // Never more shapes than the strut-letter grouping already found.
    assert.ok(types.length <= data.panelTypes.length, `${name}: ${types.length} v ${data.panelTypes.length}`);
  }
});

test('a window is a shape of its own, as it has a hole', () => {
  const cube = platonics.find((p) => p.name === 'cube')!.data;
  const { types } = groupCongruent(cube.panelInstances, new Set([0, 3]));
  assert.deepEqual(
    types.map((t) => [t.members.length, t.window]),
    [
      [4, false],
      [2, true],
    ],
  );
});

test('mirror images are one shape: the left and right of a bear share templates', () => {
  const solid = generateModel(
    parseObj(readFileSync(new URL('../examples/black-bear.obj', import.meta.url), 'utf8')),
    14,
  );
  const { types } = groupCongruent(solid.panelInstances, NONE);
  assert.ok(
    types.length < solid.faces.length * 0.7,
    `${types.length} shapes for ${solid.faces.length} panels`,
  );
  assert.ok(types.some((t) => t.members.length >= 2));
});

test('templates print at true size with their lengths, the letter and the count', () => {
  const cube = platonics.find((p) => p.name === 'cube')!.data;
  const { templates } = makeTemplates(cube.panelInstances, NONE);
  assert.equal(templates.length, 1);
  const edge = distance(cube.vertices[cube.faces[0][0]], cube.vertices[cube.faces[0][1]]);
  assert.equal(describeEdges(templates[0].corners, 'cm'), `4 × ${edge.toFixed(1)} cm`);

  const { width, height } = PAGE_SIZES_CM.A4;
  const { pages, skipped } = buildTemplatePages(
    templates,
    { pageWidthCm: width, pageHeightCm: height },
    'cm',
  );
  assert.equal(skipped, 0);
  assert.equal(pages.length, 1);
  assert.match(pages[0], /cut 6/);
  assert.ok(pages[0].includes(`>${edge.toFixed(1)}</text>`));
  assert.match(pages[0], />90°</);
  assert.match(pages[0], />A</);
});

test('every sample shape gets templates that fit the page, with far fewer pages than panels', () => {
  for (const { width, height } of Object.values(PAGE_SIZES_CM)) {
    for (const { name, data } of samples) {
      const { templates } = makeTemplates(data.panelInstances, NONE);
      const { pages, skipped } = buildTemplatePages(
        templates,
        { pageWidthCm: width, pageHeightCm: height },
        'in',
      );
      assert.equal(skipped, 0, name);
      assert.ok(pages.length <= 3, `${name}: ${pages.length} pages`);
      // Every template is on some page.
      for (const t of templates)
        assert.ok(
          pages.some((p) => p.includes(`>${t.name}</text>`)),
          `${name}: ${t.name}`,
        );
      assert.equal(
        templates.reduce((n, t) => n + t.count, 0),
        data.faces.length,
        name,
      );
    }
  }
});

test('the assembly map can say which template each place is cut from', () => {
  const cube = platonics.find((p) => p.name === 'cube')!.data;
  const numbering = numberModel(cube);
  const labels = cube.faces.map((_, i) => `A${numbering.panels[i]}`);
  const model = { vertices: cube.vertices, faces: cube.faces, windows: NONE };
  const [map] = buildMapSvgs(model, numbering, { pageWidthCm: 21.59, pageHeightCm: 27.94 }, labels);
  for (const label of labels) assert.ok(map.includes(`>${label}</text>`));
  // Paper is unchanged: plain numbers.
  const [plain] = buildMapSvgs(model, numbering, { pageWidthCm: 21.59, pageHeightCm: 27.94 });
  assert.ok(plain.includes('>1</text>') && !plain.includes('>A1</text>'));
});

test('the cardboard steps talk about templates, not glue tabs, and paper is as before', () => {
  const card = buildSteps({
    structure: 'zome',
    onePerJoint: false,
    material: 'cardboard',
    mapPage: 2,
    hasWindows: true,
  }).join(' ');
  assert.match(card, /template/);
  assert.match(card, /Window/);
  assert.doesNotMatch(card, /tab/);
  const paper = buildSteps({ structure: 'zome', onePerJoint: false, mapPage: 2 }).join(' ');
  assert.match(paper, /Score the dashed lines/);
});

test('the material is saved in the design', () => {
  const design = {
    ...DEFAULT_DESIGN,
    settings: { ...DEFAULT_DESIGN.settings, material: 'cardboard' as const },
  };
  assert.equal(parseDesign(serializeDesign(design)).settings.material, 'cardboard');
  assert.equal(DEFAULT_DESIGN.settings.material, 'paper');
});

test('template pages are well-formed: no tag repeats an attribute', () => {
  for (const { name, data } of samples) {
    const { templates } = makeTemplates(data.panelInstances, new Set([0]));
    const { pages } = buildTemplatePages(templates, { pageWidthCm: 21.59, pageHeightCm: 27.94 }, 'cm');
    for (const tag of pages.join('\n').match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      assert.equal(new Set(names).size, names.length, `${name}: ${tag}`);
    }
  }
});
