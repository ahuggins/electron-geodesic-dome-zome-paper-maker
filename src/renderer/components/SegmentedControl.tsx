import { useId, type ReactNode } from 'react';
import type { Option } from '@/geometry/presets.ts';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

interface Props<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Option<T>[];
  /** Wrap into a grid this wide, for options that don't fit in one row. */
  columns?: 2 | 6;
  /** A picture for each option, shown to the left of its name. */
  icons?: Record<T, ReactNode>;
}

const GRID = { 2: 'grid grid-cols-2', 6: 'grid grid-cols-6' };

/** All the options on show, with exactly one selected. */
export function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
  columns,
  icons,
}: Props<T>) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label id={id}>{label}</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        // Joined buttons only look right in a single row.
        spacing={columns ? 1 : 0}
        className={`w-full ${columns ? GRID[columns] : ''}`}
        aria-labelledby={id}
        value={value}
        // Clicking the selected option reports an empty value; keep the selection.
        onValueChange={(next) => next && onChange(next as T)}
      >
        {options.map(([optionValue, name]) => (
          <ToggleGroupItem
            key={optionValue}
            value={optionValue}
            className={`flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground ${icons ? 'h-11 justify-start gap-2 px-2.5' : ''}`}
          >
            {icons?.[optionValue]}
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
