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

export const STRUCTURE_ICONS: Record<'dome' | 'hex-dome' | 'zome' | 'yurt', ReactNode> = {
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
};
