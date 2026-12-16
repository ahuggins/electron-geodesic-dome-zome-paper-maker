// Only cuts that leave a level (or nearly level) base. Values are the height
// targets passed to truncateDome, which can differ from the conventional name.
export type Option<T extends string = string> = [value: T, label: string];

export const FRACTIONS: Record<string, Option[]> = {
  1: [
    ['1', 'Full sphere'],
    ['0.625', '5/8'],
    ['0.375', '3/8'],
  ],
  2: [
    ['1', 'Full sphere'],
    ['0.5', '1/2 (hemisphere)'],
  ],
  3: [
    ['1', 'Full sphere'],
    ['0.625', '5/8'],
    ['0.414', '3/8'],
  ],
  4: [
    ['1', 'Full sphere'],
    ['0.5', '1/2 (hemisphere)'],
    ['0.375', '3/8'],
  ],
};
