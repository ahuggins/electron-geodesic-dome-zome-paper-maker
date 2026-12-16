import type { Face, PanelInstance, PanelType, Vec3 } from '../types.ts';

export function buildPanelInstances(
  vertices: Vec3[],
  faces: Face[],
  edgeClassLookup: (i: number, j: number) => string,
): PanelInstance[] {
  return faces.map((face, idx) => ({
    id: idx,
    vertices3d: face.map((v) => vertices[v]),
    edgeClasses: face.map((v, i) => edgeClassLookup(v, face[(i + 1) % face.length])),
  }));
}

/** Groups panel instances into shape types by their edge-class combination. */
export function groupPanelTypes(panelInstances: PanelInstance[]) {
  const groups = new Map<string, PanelType & { key: string; panelIds: number[] }>();
  for (const panel of panelInstances) {
    const key = [...panel.edgeClasses].sort().join('');
    if (!groups.has(key)) {
      groups.set(key, { key, name: '', edgeClasses: [...panel.edgeClasses], count: 0, panelIds: [] });
    }
    const g = groups.get(key)!;
    g.count += 1;
    g.panelIds.push(panel.id);
  }

  const types = Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key));
  types.forEach((t, idx) => {
    t.name = `Type ${idx + 1}`;
  });

  const typeByPanelId = new Map<number, string>();
  types.forEach((t) => t.panelIds.forEach((id) => typeByPanelId.set(id, t.name)));
  panelInstances.forEach((p) => {
    p.typeName = typeByPanelId.get(p.id);
  });

  return types;
}
