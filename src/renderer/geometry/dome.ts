import { subdivideIcosahedron } from './subdivide.ts';
import { truncateDome } from './truncate.ts';
import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.ts';
import { buildPanelInstances, groupPanelTypes } from './panelClasses.ts';
import type { Solid } from '../types.ts';

export interface DomeOptions {
  frequency: number;
  radius: number;
  fraction: number;
}

export function generateDome({ frequency, radius, fraction }: DomeOptions): Solid {
  const subdivided = subdivideIcosahedron(frequency, radius);
  const { vertices, faces } = truncateDome(subdivided.vertices, subdivided.faces, fraction);
  const { edges, strutClasses } = computeStrutClasses(vertices, faces);
  const lookup = makeEdgeClassLookup(edges);
  const panelInstances = buildPanelInstances(vertices, faces, lookup);
  const panelTypes = groupPanelTypes(panelInstances);

  return { vertices, faces, edges, strutClasses, panelInstances, panelTypes };
}
