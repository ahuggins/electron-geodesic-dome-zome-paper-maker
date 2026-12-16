import { subdivideIcosahedron } from './subdivide.js';
import { truncateDome } from './truncate.js';
import { computeStrutClasses, makeEdgeClassLookup } from './strutClasses.js';
import { buildPanelInstances, groupPanelTypes } from './panelClasses.js';

export function generateDome({ frequency, radius, fraction }) {
  const subdivided = subdivideIcosahedron(frequency, radius);
  const { vertices, faces } = truncateDome(subdivided.vertices, subdivided.faces, fraction);
  const { edges, strutClasses } = computeStrutClasses(vertices, faces);
  const lookup = makeEdgeClassLookup(edges);
  const panelInstances = buildPanelInstances(vertices, faces, lookup);
  const panelTypes = groupPanelTypes(panelInstances);

  return { vertices, faces, edges, strutClasses, panelInstances, panelTypes };
}
