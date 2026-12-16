export const CM_PER_INCH = 2.54;

export type Unit = 'cm' | 'in';

export const PAGE_SIZES_CM: Record<PaperSize, { width: number; height: number }> = {
  Letter: { width: 21.59, height: 27.94 },
  A4: { width: 21.0, height: 29.7 },
};

export function toCm(value: number, unit: Unit) {
  return unit === 'in' ? value * CM_PER_INCH : value;
}

export function fromCm(value: number, unit: Unit) {
  return unit === 'in' ? value / CM_PER_INCH : value;
}
