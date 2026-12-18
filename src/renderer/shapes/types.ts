import type { Option } from '../geometry/presets.ts';

export type { Option };
import type { Solid } from '../types.ts';

/** A shape's settings. Every value is one of the option values its controls offer. */
export type Params = Record<string, string>;

/** One row of the sidebar: a choice among options that can depend on the other settings. */
export interface Control {
  key: string;
  label: string;
  options: (params: Params) => Option[];
  /** Wrap into a grid this wide, for options that don't fit in one row. */
  columns?: 2 | 6;
  /** Adjusts the other settings after this one changed, e.g. to keep them valid. */
  onChange?: (next: Params, previous: Params) => Params;
}

/** Everything the app needs to know to offer a shape: add one of these and it shows up. */
export interface ShapeDef {
  id: string;
  /** The name on the shape picker. */
  label: string;
  /** The name on the instruction page, when it differs from the label. */
  coverName?: string;
  defaults: Params;
  controls: Control[];
  generate: (params: Params, radius: number) => Solid;
  /** What distinguishes this version of the shape, e.g. "10 sides, 6 levels". */
  describe: (params: Params) => string;
  /** The building-order step on the instruction page. */
  order: (options: { topDot: boolean }) => string;
  /** Number panels from the top down instead of the bottom up. */
  topDown?: boolean;
  /** Offer the option to mark each panel's top corner. */
  topDot?: boolean;
}

export const labelOf = (options: Option[], value: string) =>
  options.find(([option]) => option === value)?.[1] ?? value;
