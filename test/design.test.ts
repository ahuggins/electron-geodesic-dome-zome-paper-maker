import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DESIGN, parseDesign, serializeDesign, type Design } from '../src/renderer/design.ts';

test('a saved design opens as it was', () => {
  const design: Design = {
    settings: {
      ...DEFAULT_DESIGN.settings,
      structure: 'zome',
      sides: '12',
      levels: '12',
      windowStyle: 'film',
    },
    windows: { zome: [4, 1], unused: [] },
  };
  const opened = parseDesign(serializeDesign(design));
  assert.deepEqual(opened, { settings: design.settings, windows: { zome: [1, 4] } });
  assert.equal(serializeDesign(opened), serializeDesign(design));
});

test('files the app could not have written are refused', () => {
  const good = JSON.parse(serializeDesign(DEFAULT_DESIGN));
  const bad = [
    'not json',
    '{}',
    { ...good, version: 2 },
    { ...good, settings: { ...good.settings, frequency: '99' } },
    { ...good, settings: { ...good.settings, sides: '8', levels: '11' } },
    { ...good, settings: { ...good.settings, diameter: -1 } },
    { ...good, windows: { x: ['1'] } },
  ];
  for (const file of bad) {
    assert.throws(() => parseDesign(typeof file === 'string' ? file : JSON.stringify(file)), /not a design/);
  }
});
