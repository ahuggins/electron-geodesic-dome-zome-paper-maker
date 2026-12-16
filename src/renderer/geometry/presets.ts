// Only cuts that leave a level (or nearly level) base. Values are the height
// targets passed to truncateDome, which can differ from the conventional name.
export type Option<T extends string = string> = [value: T, label: string];

export const FRACTIONS: Record<string, Option[]> = {
  1: [
    ['1', 'Full'],
    ['0.625', '5/8'],
    ['0.375', '3/8'],
  ],
  2: [
    ['1', 'Full'],
    ['0.5', '1/2'],
  ],
  3: [
    ['1', 'Full'],
    ['0.625', '5/8'],
    ['0.414', '3/8'],
  ],
  4: [
    ['1', 'Full'],
    ['0.5', '1/2'],
    ['0.375', '3/8'],
  ],
};

// Cut heights for hex domes (see generateHexDome), picked so the trimmed bottom
// panels have no slivers. The fraction names are approximate.
const whole: Option = ['-2', 'Full'];
export const HEX_FRACTIONS: Record<string, Option[]> = {
  2: [whole, ['-0.6', '3/4'], ['-0.295', '5/8'], ['-0.1', '1/2'], ['0.25', '3/8']],
  3: [whole, ['-0.6', '3/4'], ['-0.25', '5/8'], ['0.07', '1/2']],
  4: [whole, ['-0.56', '3/4'], ['-0.305', '5/8'], ['-0.06', '1/2'], ['0.195', '3/8']],
};

const size = (name: string) => {
  const [over, under = 1] = name.split('/').map(Number);
  return name === 'Full' ? 1 : over / under;
};

/** The option with the wanted name, or the closest in height if there isn't one. */
export function pickFraction(options: Option[], wanted: string): Option {
  const gap = ([, name]: Option) => Math.abs(size(name) - size(wanted));
  return options.reduce((best, option) => (gap(option) < gap(best) ? option : best));
}
