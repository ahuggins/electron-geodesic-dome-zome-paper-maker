export function buildPanelInstances(vertices, faces, edgeClassLookup) {
  return faces.map((face, idx) => {
    const [a, b, c] = face;
    const edgeClasses = [edgeClassLookup(a, b), edgeClassLookup(b, c), edgeClassLookup(c, a)];
    return {
      id: idx,
      vertices3d: [vertices[a], vertices[b], vertices[c]],
      edgeClasses,
    };
  });
}

/** Groups panel instances into shape types by their edge-class combination. */
export function groupPanelTypes(panelInstances) {
  const groups = new Map();
  for (const panel of panelInstances) {
    const key = [...panel.edgeClasses].sort().join('');
    if (!groups.has(key)) {
      groups.set(key, { key, edgeClasses: [...panel.edgeClasses], count: 0, panelIds: [] });
    }
    const g = groups.get(key);
    g.count += 1;
    g.panelIds.push(panel.id);
  }

  const types = Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key));
  types.forEach((t, idx) => {
    t.name = `Type ${idx + 1}`;
  });

  const typeByPanelId = new Map();
  types.forEach((t) => t.panelIds.forEach((id) => typeByPanelId.set(id, t.name)));
  panelInstances.forEach((p) => {
    p.typeName = typeByPanelId.get(p.id);
  });

  return types;
}
