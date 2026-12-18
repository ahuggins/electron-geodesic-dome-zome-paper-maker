import type { ReactNode } from 'react';

// Line drawings in the current text colour, so they follow the selected state and theme.
function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export const STRUCTURE_ICONS: Record<string, ReactNode> = {
  // A dome of triangles.
  dome: <Icon d="M2 19 4.5 11 12 5l7.5 6L22 19ZM4.5 11h15M4.5 11 8 19l4-8 4 8 3.5-8" />,
  // A dome with a hexagon panel.
  'hex-dome': (
    <Icon d="M2 19 4.5 10 8.5 6h7l4 4L22 19ZM12 9l4 2.3v4.4L12 18l-4-2.3v-4.4ZM12 9V6M8 11.3 4.5 10M16 11.3l3.5-1.3M12 18v1" />
  ),
  // A pointed shape made of diamonds.
  zome: <Icon d="M12 2l7 9-2 8H7l-2-8ZM12 2 8.5 11l3.5 6 3.5-6ZM5 11h3.5m7 0H19M7 19l5-2 5 2" />,
  // Walls under a pointed roof.
  yurt: <Icon d="M2 11 12 4l10 7ZM4 11v8h16v-8M9.5 11v8m5-8v8M12 4 9.5 11M12 4l2.5 7" />,
  // A hexagonal prism: two ends joined by tall sides.
  prism: <Icon d="M7 3h10l4 4v10l-4 4H7l-4-4V7ZM3 7h18M3 17h18M9 3v18m6-18v18" />,
  // A dodecahedron: a pentagon ringed by five more.
  platonic: <Icon d="M12 3l8 6-3 10H7L4 9ZM12 3v5M20 9l-5 3M17 19l-2-7M7 19l2-7M4 9l5 3M9 12h6l1.5 4.5" />,
  // A square pyramid.
  pyramid: <Icon d="M12 3 3 17l9 4 9-4ZM12 3v18M3 17l9 0 9 0" />,
  // A truncated icosahedron: a hexagon among pentagons.
  archimedean: (
    <Icon d="M12 3l5 2.5 3 4.5-1 5-4.5 3.5h-5L5 15l-1-5 3-4.5ZM9.5 8.5h5L16 13l-4 3-4-3ZM12 3v5.5M7 5.5l2.5 3M17 5.5l-2.5 3M4 10l5.5-1.5M20 10l-4-1.5M5 15l3-2M19 15l-3-2M9.5 18.5 12 16l2.5 2.5" />
  ),
  // A solid with its edges, for a model from a file.
  model: <Icon d="M12 3l8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9M8 5.3l8 4.5" />,
};
