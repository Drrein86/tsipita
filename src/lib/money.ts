/**
 * Prices travel through the app as shekels (what people read), but every sum
 * is done in whole agorot and the database stores agorot only. Converting at
 * these two functions keeps floating-point drift out of totals.
 */
export function toAgorot(shekels: number): number {
  return Math.round(shekels * 100);
}

export function fromAgorot(agorot: number): number {
  return agorot / 100;
}

/** Sum of shekel amounts, exact to the agora. */
export function sumShekels(values: number[]): number {
  return fromAgorot(values.reduce((sum, value) => sum + toAgorot(value), 0));
}
