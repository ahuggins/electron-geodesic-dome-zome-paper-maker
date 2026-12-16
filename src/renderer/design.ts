// Everything the user can choose, and how it's written to and read from a .dome file.
import { FRACTIONS, HEX_FRACTIONS, type Option } from './geometry/presets.ts';
import { PAGE_SIZES_CM, type Unit } from './units.ts';

export type Structure = 'dome' | 'hex-dome' | 'zome' | 'yurt';
export type GlueTabs = 'all' | 'joint';
export type Cover = 'yes' | 'no';
export type WindowStyle = 'cut' | 'film';
export type Numbers = 'yes' | 'no';
export type TopDot = 'yes' | 'no';

export const STRUCTURES: Option<Structure>[] = [
  ['dome', 'Geodesic'],
  ['hex-dome', 'Hex dome'],
  ['zome', 'Zome'],
  ['yurt', 'Yurt'],
];
export const FREQUENCIES: Option[] = Object.keys(FRACTIONS).map((v) => [v, `${v}V`]);
export const HEX_FREQUENCIES: Option[] = Object.keys(HEX_FRACTIONS).map((v) => [v, `${v}V`]);
export const SIDES: Option[] = [
  ['8', '8'],
  ['10', '10'],
  ['12', '12'],
];
export const SLOPES: Option[] = [
  ['45', '45°'],
  ['54.7', '55°'],
  ['63.4', '63°'],
];
export const YURT_SIDES: Option[] = [
  ['8', '8'],
  ['12', '12'],
  ['16', '16'],
];
export const WALLS: Option[] = [
  ['0.15', 'Low'],
  ['0.25', 'Medium'],
  ['0.35', 'Tall'],
];
export const PITCHES: Option[] = [
  ['20', '20°'],
  ['30', '30°'],
  ['40', '40°'],
];
export const UNITS: Option<Unit>[] = [
  ['cm', 'cm'],
  ['in', 'inches'],
];
export const PAGE_SIZES = (Object.keys(PAGE_SIZES_CM) as PaperSize[]).map((name): Option<PaperSize> => [
  name,
  name,
]);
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

export const defaultLevels = (sides: string) => String(Number(sides) / 2 + 1);
export const levelOptions = (sides: string) =>
  Array.from({ length: Number(sides) - 1 }, (_, i): Option => {
    const levels = i + 2;
    return [String(levels), levels === Number(sides) ? 'Full' : String(levels)];
  });

const FRACTION_NAMES = [...Object.values(FRACTIONS), ...Object.values(HEX_FRACTIONS)].flatMap((options) =>
  options.map(([, name]): Option => [name, name]),
);

export interface Settings {
  structure: Structure;
  frequency: string;
  /** What was last chosen. A frequency without it shows the closest one instead. */
  fractionName: string;
  hexFrequency: string;
  sides: string;
  slope: string;
  levels: string;
  yurtSides: string;
  wall: string;
  pitch: string;
  diameter: number;
  unit: Unit;
  pageSize: PaperSize;
  tabs: GlueTabs;
  cover: Cover;
  windowStyle: WindowStyle;
  numbers: Numbers;
  /** Marks a zome panel's top corner. */
  topDot: TopDot;
}

export interface Design {
  settings: Settings;
  /** Window faces, remembered separately for each shape. */
  windows: Record<string, number[]>;
}

export const DEFAULT_DESIGN: Design = {
  settings: {
    structure: 'dome',
    frequency: '3',
    fractionName: '5/8',
    hexFrequency: '3',
    sides: '10',
    slope: '54.7',
    levels: defaultLevels('10'),
    yurtSides: '12',
    wall: '0.25',
    pitch: '30',
    diameter: 11,
    unit: 'in',
    pageSize: 'Letter',
    tabs: 'all',
    cover: 'yes',
    windowStyle: 'cut',
    numbers: 'yes',
    topDot: 'yes',
  },
  windows: {},
};

const FILE_TYPE = 'paper-dome-design';

/** The file's text. Equal designs give equal text, which is how changes are spotted. */
export function serializeDesign({ settings, windows }: Design) {
  const glazed = Object.entries(windows)
    .filter(([, faces]) => faces.length > 0)
    .map(([shape, faces]) => [shape, [...faces].sort((a, b) => a - b)] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  // Settings are written in the default's order, whatever order they were set in.
  const ordered = Object.fromEntries(
    Object.keys(DEFAULT_DESIGN.settings).map((key) => [key, settings[key as keyof Settings]]),
  );
  return JSON.stringify(
    { type: FILE_TYPE, version: 1, settings: ordered, windows: Object.fromEntries(glazed) },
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
  if (file?.type !== FILE_TYPE || file.version !== 1 || !file.settings) return fail();

  const pick = <T extends string>(value: unknown, options: Option<T>[]): T =>
    options.find(([option]) => option === value)?.[0] ?? fail();
  const from = file.settings;
  const sides = pick(from.sides, SIDES);
  const diameter = from.diameter;
  if (typeof diameter !== 'number' || !Number.isFinite(diameter) || diameter <= 0) return fail();

  const windows = Object.entries(file.windows ?? {}).map(([shape, faces]) => {
    if (!Array.isArray(faces) || !faces.every((f) => Number.isInteger(f) && f >= 0)) return fail();
    return [shape, faces as number[]] as const;
  });

  return {
    settings: {
      structure: pick(from.structure, STRUCTURES),
      frequency: pick(from.frequency, FREQUENCIES),
      fractionName: pick(from.fractionName, FRACTION_NAMES),
      hexFrequency: pick(from.hexFrequency, HEX_FREQUENCIES),
      sides,
      slope: pick(from.slope, SLOPES),
      levels: pick(from.levels, levelOptions(sides)),
      yurtSides: pick(from.yurtSides, YURT_SIDES),
      wall: pick(from.wall, WALLS),
      pitch: pick(from.pitch, PITCHES),
      diameter,
      unit: pick(from.unit, UNITS),
      pageSize: pick(from.pageSize, PAGE_SIZES),
      tabs: pick(from.tabs, GLUE_TABS),
      cover: pick(from.cover, COVERS),
      windowStyle: pick(from.windowStyle, WINDOW_STYLES),
      // Files saved before numbering don't say.
      numbers: pick(from.numbers ?? DEFAULT_DESIGN.settings.numbers, NUMBERS),
      topDot: pick(from.topDot ?? DEFAULT_DESIGN.settings.topDot, TOP_DOTS),
    },
    windows: Object.fromEntries(windows),
  };
}
