export interface Point {
  x: number;
  z: number;
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(x, b));
export function random(seed: number) {
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Object.assign(next, { state: () => seed >>> 0 });
}
export function shuffle<T>(array: T[], r: () => number) {
  for (let i = array.length - 1; i; i--) {
    const j = Math.floor(r() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
export const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0];
