import { getShape } from '../shapes/index.ts';

interface Model {
  /** The id of the shape. */
  structure: string;
  onePerJoint: boolean;
  /** Which pages hold the window panels, if there are any. */
  windows?: { film: boolean; first: number; last: number };
  /** The first page of the assembly map, when panels and joints are numbered. */
  mapPage?: number;
  /** Panels and joints are numbered, but there is no map to find them on. */
  numbered?: boolean;
  /** Cardboard pieces are cut round templates, with no glue tabs. */
  material?: 'paper' | 'cardboard';
  /** Whether any panel is a window. */
  hasWindows?: boolean;
  /** Whether zome panels have their top corner marked. */
  topDot?: boolean;
}

/** The building steps that apply to this model. */
export function buildSteps({
  structure,
  onePerJoint,
  windows,
  mapPage,
  numbered,
  material = 'paper',
  hasWindows,
  topDot = true,
}: Model) {
  const order = getShape(structure).order({ topDot });
  if (material === 'cardboard') {
    return [
      'Cut out each template. Trace round it onto card, or stick it on, and cut out the number it says. Write the letter on the back of every piece.',
      ...(hasWindows ? ['Pieces marked Window have a hole to cut out in the middle.'] : []),
      mapPage
        ? `Find each piece on the assembly map on page ${mapPage}. A piece cut from template C goes where the map says C and a number. Any piece with that letter will fit.`
        : 'Compare with the 3D preview as you go to see where each piece goes.',
      order,
      'Join the edges of neighbouring pieces with tape, glue or brackets, working in number order.',
    ];
  }
  const sheets =
    windows &&
    (windows.first === windows.last ? `page ${windows.first}` : `pages ${windows.first} to ${windows.last}`);
  const glazing = windows?.film
    ? `The window panels are on ${sheets}. Print those on clear film made for your type of printer.`
    : `The window panels are on ${sheets}. Also cut out the middle marked Window.`;
  const matching = mapPage
    ? 'the same number, such as C12 to C12'
    : numbered
      ? 'matching numbers'
      : 'matching letters';
  return [
    'Cut along the solid lines. Card stock holds its shape better than paper.',
    ...(windows ? [glazing] : []),
    'Score the dashed lines and fold the tabs inwards.',
    onePerJoint
      ? `Glue edges with ${matching}. A plain edge glues onto the tab of its neighbour.`
      : `Glue edges with ${matching}, tab against tab.`,
    order,
    mapPage
      ? `Add panels in number order, starting at #1. The assembly map on page ${mapPage} shows where each goes.`
      : 'Compare with the 3D preview as you go to see which panels sit next to each other.',
  ];
}
