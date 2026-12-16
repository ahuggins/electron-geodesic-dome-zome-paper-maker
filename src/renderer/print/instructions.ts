interface Model {
  structure: 'dome' | 'hex-dome' | 'zome' | 'yurt';
  onePerJoint: boolean;
  /** Which pages hold the window panels, if there are any. */
  windows?: { film: boolean; first: number; last: number };
}

/** The building steps that apply to this model. */
export function buildSteps({ structure, onePerJoint, windows }: Model) {
  const order = {
    dome: 'Join the bottom row into a ring, then work upwards and finish at the top.',
    'hex-dome': 'Join the bottom row into a ring, then work upwards and finish at the top.',
    zome: 'Start with Row 1 around the top point and work down. Point the corner with the dot upwards.',
    yurt: 'Glue the wall panels into a ring. Make the roof separately, then join it to the walls.',
  }[structure];
  const sheets =
    windows &&
    (windows.first === windows.last ? `page ${windows.first}` : `pages ${windows.first} to ${windows.last}`);
  const glazing = windows?.film
    ? `The window panels are on ${sheets}. Print those on clear film made for your type of printer.`
    : `The window panels are on ${sheets}. Also cut out the middle marked Window.`;
  return [
    'Cut along the solid lines. Card stock holds its shape better than paper.',
    ...(windows ? [glazing] : []),
    'Score the dashed lines and fold the tabs inwards.',
    onePerJoint
      ? 'Glue edges with matching letters. A plain edge glues onto the tab of its neighbour.'
      : 'Glue edges with matching letters, tab against tab.',
    order,
    'Compare with the 3D preview as you go to see which panels sit next to each other.',
  ];
}
