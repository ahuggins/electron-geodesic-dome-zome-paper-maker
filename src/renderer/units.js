export const CM_PER_INCH = 2.54;

export const PAGE_SIZES_CM = {
  Letter: { width: 21.59, height: 27.94 },
  A4: { width: 21.0, height: 29.7 },
};

export function toCm(value, unit) {
  return unit === 'in' ? value * CM_PER_INCH : value;
}

export function fromCm(value, unit) {
  return unit === 'in' ? value / CM_PER_INCH : value;
}
