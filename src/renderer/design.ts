// Everything the user can choose, and how it's written to and read from a .dome file.
import type { Option } from './geometry/presets.ts';
import { parseObj } from './geometry/obj.ts';
import { SHAPES, type Model, type Params } from './shapes/index.ts';
import { PAGE_SIZES_CM, type Unit } from './units.ts';

export type Material = 'paper' | 'cardboard';
export type GlueTabs = 'all' | 'joint';
export type Cover = 'yes' | 'no';
export type WindowStyle = 'cut' | 'film';
export type Numbers = 'yes' | 'no';
export type TopDot = 'yes' | 'no';

export const STRUCTURES: Option[] = SHAPES.map((s) => [s.id, s.label]);
export const UNITS: Option<Unit>[] = [
  ['cm', 'cm'],
  ['in', 'inches'],
];
export const PAGE_SIZES = (Object.keys(PAGE_SIZES_CM) as PaperSize[]).map((name): Option<PaperSize> => [
  name,
  name,
]);
export const MATERIALS: Option<Material>[] = [
  ['paper', 'Paper'],
  ['cardboard', 'Cardboard'],
];
export const GLUE_TABS: Option<GlueTabs>[] = [
  ['all', 'Every edge'],
  ['joint', 'One per joint'],
];
export const COVERS: Option<Cover>[] = [
  ['yes', 'Include'],
  ['no', 'Skip'],
];
export const WINDOW_STYLES: Option<WindowStyle>[] = [
  ['cut', 'Cut out'],
  ['film', 'Clear film'],
];

export const NUMBERS: Option<Numbers>[] = [
  ['yes', 'On'],
  ['no', 'Off'],
];

export const TOP_DOTS: Option<TopDot>[] = [
  ['yes', 'Show'],
  ['no', 'Hide'],
];

export interface Settings {
  /** The id of the chosen shape. */
  structure: string;
  diameter: number;
  unit: Unit;
  pageSize: PaperSize;
  material: Material;
  tabs: GlueTabs;
  cover: Cover;
  windowStyle: WindowStyle;
  numbers: Numbers;
  /** Marks a zome panel's top corner. */
  topDot: TopDot;
}

export interface Design {
  settings: Settings;
  /** Each shape's own settings, kept while another shape is chosen. */
  params: Record<string, Params>;
  /** The file chosen for the imported-model shape. */
  model: Model | null;
  /** Window faces, remembered separately for each shape. */
  windows: Record<string, number[]>;
}

export const DEFAULT_DESIGN: Design = {
  settings: {
    structure: 'dome',
    diameter: 11,
    unit: 'in',
    pageSize: 'Letter',
    material: 'paper',
    tabs: 'all',
    cover: 'yes',
    windowStyle: 'cut',
    numbers: 'yes',
    topDot: 'yes',
  },
  params: Object.fromEntries(SHAPES.map((s) => [s.id, s.defaults])),
  model: null,
  windows: {},
};

const FILE_TYPE = 'paper-dome-design';

/** The file's text. Equal designs give equal text, which is how changes are spotted. */
/** A model file is kept in the design, so this is as much as it may hold. */
export const MAX_MODEL_BYTES = 3_000_000;

export function serializeDesign({ settings, params, model, windows }: Design) {
  const glazed = Object.entries(windows)
    .filter(([, faces]) => faces.length > 0)
    .map(([shape, faces]) => [shape, [...faces].sort((a, b) => a - b)] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  // Written in a fixed order, whatever order things were set in.
  const ordered = Object.fromEntries(
    Object.keys(DEFAULT_DESIGN.settings).map((key) => [key, settings[key as keyof Settings]]),
  );
  const shapes = Object.fromEntries(
    SHAPES.map((s) => [s.id, Object.fromEntries(s.controls.map((c) => [c.key, params[s.id][c.key]]))]),
  );
  return JSON.stringify(
    {
      type: FILE_TYPE,
      version: 2,
      settings: ordered,
      params: shapes,
      model: model && { name: model.name, obj: model.obj },
      windows: Object.fromEntries(glazed),
    },
    null,
    2,
  );
}

/** Reads a saved file, refusing anything the app couldn't have written. */
export function parseDesign(text: string): Design {
  const fail = (): never => {
    throw new Error('This is not a design this version of the app can open.');
  };
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return fail();
  }
  if (file?.type !== FILE_TYPE || file.version !== 2 || !file.settings || !file.params) return fail();

  const pick = <T extends string>(value: unknown, options: Option<T>[]): T =>
    options.find(([option]) => option === value)?.[0] ?? fail();
  const from = file.settings;
  const diameter = from.diameter;
  if (typeof diameter !== 'number' || !Number.isFinite(diameter) || diameter <= 0) return fail();

  // A control's options can depend on the ones before it, so check them in order.
  const params = Object.fromEntries(
    SHAPES.map((shape) => {
      const given = file.params[shape.id] ?? fail();
      const checked: Params = {};
      for (const control of shape.controls) {
        checked[control.key] = pick(given[control.key], control.options(checked));
      }
      return [shape.id, checked];
    }),
  );

  let model: Model | null = null;
  if (file.model) {
    const { name, obj } = file.model;
    if (typeof name !== 'string' || typeof obj !== 'string' || obj.length > MAX_MODEL_BYTES) return fail();
    try {
      parseObj(obj);
    } catch {
      return fail();
    }
    model = { name, obj };
  }

  const windows = Object.entries(file.windows ?? {}).map(([shape, faces]) => {
    if (!Array.isArray(faces) || !faces.every((f) => Number.isInteger(f) && f >= 0)) return fail();
    return [shape, faces as number[]] as const;
  });

  return {
    settings: {
      structure: pick(from.structure, STRUCTURES),
      diameter,
      unit: pick(from.unit, UNITS),
      pageSize: pick(from.pageSize, PAGE_SIZES),
      material: pick(from.material, MATERIALS),
      tabs: pick(from.tabs, GLUE_TABS),
      cover: pick(from.cover, COVERS),
      windowStyle: pick(from.windowStyle, WINDOW_STYLES),
      numbers: pick(from.numbers, NUMBERS),
      topDot: pick(from.topDot, TOP_DOTS),
    },
    params,
    model,
    windows: Object.fromEntries(windows),
  };
}
