// Route colours, kept apart from the map components so panels can use them without loading the map library.
function mix(a: [number, number, number], b: [number, number, number], t: number) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}
const MARIGOLD: [number, number, number] = [232, 146, 58];
const EMERALD: [number, number, number] = [30, 107, 82];
/** Light theme: a route fades from marigold at the first stop to emerald at the last. */
export const routeShade = (step: number, len: number) => mix(MARIGOLD, EMERALD, len <= 1 ? 0 : step / (len - 1));
