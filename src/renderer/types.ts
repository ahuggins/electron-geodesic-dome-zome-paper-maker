export type Vec3 = [number, number, number];
export type Point = [number, number];
/** Vertex indices, in order around the face. */
export type Face = number[];

export interface Edge {
  a: number;
  b: number;
  length: number;
  classLabel: string;
}

export interface StrutClass {
  label: string;
  length: number;
  count: number;
}

export interface PanelInstance {
  id: number;
  vertices3d: Vec3[];
  edgeClasses: string[];
  typeName?: string;
  /** Mark the first corner as the one that points up. */
  markTop?: boolean;
}

export interface PanelType {
  name: string;
  count: number;
  /** Domes describe a type by its edges, zomes by its size. */
  edgeClasses?: string[];
  size?: string;
}

/** What a dome or zome generator returns. */
export interface Solid {
  vertices: Vec3[];
  faces: Face[];
  edges: Edge[];
  strutClasses: StrutClass[];
  panelInstances: PanelInstance[];
  panelTypes: PanelType[];
  /** For a model made of several parts, which one each face is in. */
  parts?: number[];
}

export interface FlatPanel {
  corners: Point[];
  outline: Point[];
  foldEdges: [Point, Point][];
  /** For a window, the hole to cut, with corners in the same order as `corners`. */
  cutout?: Point[];
  /** A window to be printed whole on clear film. */
  film?: boolean;
  /** Set when panels and joints are numbered. */
  number?: number;
  labelPositions: { point: Point; label: string }[];
  panelId: number;
  typeName?: string;
  markTop?: boolean;
}

export interface PlacedPanel {
  fp: FlatPanel;
  offsetX: number;
  offsetY: number;
}
