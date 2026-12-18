import { generatePlatonic } from '../geometry/platonic.ts';
import { generateModel } from '../geometry/model.ts';
import { parseObj, type ParsedModel } from '../geometry/obj.ts';
import { tweakModel } from '../geometry/simplify.ts';
import type { Option } from '../geometry/presets.ts';
import type { Model, ShapeDef } from './types.ts';

const DETAIL: Option[] = [
  ['1', 'Original'],
  ['0.5', 'Fine'],
  ['0.25', 'Medium'],
  ['0.12', 'Chunky'],
];
const MERGE: Option[] = [
  ['0', 'Off'],
  ['0.005', 'Light'],
  ['0.015', 'Medium'],
  ['0.03', 'Strong'],
];

// Reading and tweaking a model takes a moment, and a size change should not redo it.
const cache = new WeakMap<Model, { parsed: ParsedModel; tweaked: Map<string, ParsedModel> }>();
function load(model: Model) {
  let entry = cache.get(model);
  if (!entry) cache.set(model, (entry = { parsed: parseObj(model.obj), tweaked: new Map() }));
  return entry;
}

/** How many faces the file itself has, before any tweaks. */
export const modelFaceCount = (model: Model) => load(model).parsed.faces.length;

export const model: ShapeDef = {
  id: 'model',
  label: 'Imported model',
  coverName: 'Model',
  defaults: { detail: '1', merge: '0' },
  controls: [
    { key: 'detail', label: 'Detail', options: () => DETAIL },
    { key: 'merge', label: 'Merge flat faces', options: () => MERGE },
  ],
  // Until a file is chosen there is a cube to look at.
  generate: (p, radius, chosen) => {
    if (!chosen) return generatePlatonic({ solid: 'cube', radius });
    const entry = load(chosen);
    const key = `${p.detail}/${p.merge}`;
    if (!entry.tweaked.has(key)) {
      entry.tweaked.set(key, tweakModel(entry.parsed, { keep: Number(p.detail), merge: Number(p.merge) }));
    }
    return generateModel(entry.tweaked.get(key)!, radius);
  },
  describe: (_, chosen) => chosen?.name.replace(/\.obj$/i, '') ?? 'no file chosen',
  order: () =>
    'Cut out each part and glue it up on its own, following the numbers. Then join the parts to each other.',
  needsModel: true,
  noMap: true,
};
