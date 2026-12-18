import { buildPanelInstances } from './panelClasses.ts';
import { parseObj, type ParsedModel } from './obj.ts';
import { distance } from './vec3.ts';
import type { Edge, PanelType, Solid, Vec3 } from '../types.ts';

/**
 * A model from a file as a solid, centred and sized so its longest side is `2 * radius`.
 * There is no pattern to the edge lengths, so panels are told apart by their numbers.
 */
export function generateModel(model: ParsedModel, radius: number): Solid {
  const mins = [0, 1, 2].map((i) => Math.min(...model.vertices.map((v) => v[i])));
  const maxs = [0, 1, 2].map((i) => Math.max(...model.vertices.map((v) => v[i])));
  const fit = (2 * radius) / Math.max(...[0, 1, 2].map((i) => maxs[i] - mins[i]));
  const vertices = model.vertices.map(
    (v): Vec3 => [0, 1, 2].map((i) => (v[i] - (mins[i] + maxs[i]) / 2) * fit) as Vec3,
  );
  const faces = model.faces;

  const seen = new Set<string>();
  const edges: Edge[] = [];
  for (const face of faces) {
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (seen.has(key)) return;
      seen.add(key);
      edges.push({ a, b, length: distance(vertices[a], vertices[b]), classLabel: 'A' });
    });
  }

  const panelInstances = buildPanelInstances(vertices, faces, () => '');
  // Each part is a type of its own, whatever it is called twice in the file.
  const names = model.parts.map((name, i) => (model.parts.indexOf(name) === i ? name : `${name} (${i + 1})`));
  const types = new Map<number, PanelType>();
  panelInstances.forEach((panel, i) => {
    const part = model.partOf[i];
    panel.typeName = names[part];
    if (!types.has(part)) types.set(part, { name: names[part], size: '', count: 0 });
    types.get(part)!.count += 1;
  });
  const panelTypes = [...types.values()];
  for (const type of panelTypes) type.size = `${type.count} panels`;

  return { vertices, faces, edges, strutClasses: [], panelInstances, panelTypes, parts: model.partOf };
}

export { parseObj };
