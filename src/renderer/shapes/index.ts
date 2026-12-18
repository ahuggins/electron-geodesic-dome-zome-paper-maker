import { dome, hexDome } from './domes.ts';
import { archimedean, platonic, prism, pyramid } from './solids.ts';
import { yurt } from './yurt.ts';
import { zome } from './zome.ts';
import type { Params, ShapeDef } from './types.ts';

/** Every shape the app offers, in the order of the picker. */
export const SHAPES: ShapeDef[] = [dome, hexDome, zome, yurt, prism, pyramid, platonic, archimedean];

export const getShape = (id: string): ShapeDef => SHAPES.find((s) => s.id === id) ?? SHAPES[0];

/** The solid for a shape with these settings. */
export const generateShape = (id: string, params: Params, radius: number) =>
  getShape(id).generate(params, radius);

/** The settings after one of them changed, with the others adjusted to stay valid. */
export function changeParam(id: string, params: Params, key: string, value: string): Params {
  const changed = { ...params, [key]: value };
  const control = getShape(id).controls.find((c) => c.key === key);
  return control?.onChange?.(changed, params) ?? changed;
}

/** Names one version of a shape, e.g. for remembering its windows. */
export const shapeKey = (id: string, params: Params) =>
  JSON.stringify([id, ...getShape(id).controls.map((c) => params[c.key])]);

export type { Control, Params, ShapeDef } from './types.ts';
