import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DESIGN, parseDesign, serializeDesign, type Design } from '../src/renderer/design.ts';

test('a saved design opens as it was', () => {
  const design: Design = {
    settings: { ...DEFAULT_DESIGN.settings, structure: 'zome', windowStyle: 'film' },
    params: { ...DEFAULT_DESIGN.params, zome: { sides: '12', slope: '45', levels: '12' } },
    model: null,
    windows: { zome: [4, 1], unused: [] },
  };
  const opened = parseDesign(serializeDesign(design));
  assert.deepEqual(opened, { ...design, windows: { zome: [1, 4] } });
  assert.equal(serializeDesign(opened), serializeDesign(design));
});

test('files the app could not have written are refused', () => {
  const good = JSON.parse(serializeDesign(DEFAULT_DESIGN));
  const bad = [
    'not json',
    '{}',
    { ...good, version: 1 },
    { ...good, params: { ...good.params, dome: { ...good.params.dome, frequency: '99' } } },
    { ...good, params: { ...good.params, zome: { sides: '8', slope: '45', levels: '11' } } },
    { ...good, params: { ...good.params, yurt: undefined } },
    { ...good, model: { name: 'x.obj', obj: 'not a model' } },
    { ...good, model: { name: 5, obj: 'v 0 0 0' } },
    { ...good, settings: { ...good.settings, diameter: -1 } },
    { ...good, windows: { x: ['1'] } },
  ];
  for (const file of bad) {
    assert.throws(() => parseDesign(typeof file === 'string' ? file : JSON.stringify(file)), /not a design/);
  }
});
