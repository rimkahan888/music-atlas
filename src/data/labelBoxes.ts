// Estimated label boxes at zoom 1, for both node looks, shared by the position script and check-graph.
// Light: serif pill (portrait + name). Dark: disc with the name below. Sizes use the largest counter-scale
// that applies while names are shown, so a layout that passes here never overlaps on screen.
import { darkLabelScale, lightPillScale, COMPACT_ZOOM } from '../components/map/detail.ts';

export type LBox = { x0: number; y0: number; x1: number; y1: number };
export const MIN_SPACING = 170;

export function lightBox(name: string, x: number, y: number): LBox {
  const S = lightPillScale(COMPACT_ZOOM);
  const w = (6 + 40 + 11 + name.length * 10.8 + 20) * S;
  return { x0: x - w / 2, x1: x + w / 2, y0: y - 26 * S, y1: y + 26 * S };
}
export function darkBoxes(name: string, x: number, y: number): LBox[] {
  const DS = darkLabelScale(COMPACT_ZOOM);
  const lw = name.length * 9.4 * DS;
  return [
    { x0: x - 48, x1: x + 48, y0: y - 48, y1: y + 48 },
    { x0: x - lw / 2, x1: x + lw / 2, y0: y + 56, y1: y + 56 + 24 * DS },
  ];
}
/** One rectangle around everything a node can draw in either theme. */
export function hullBox(name: string, x: number, y: number): LBox {
  const bs = [lightBox(name, x, y), ...darkBoxes(name, x, y)];
  return { x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) };
}
export const boxOverlap = (p: LBox, q: LBox, gap: number) => p.x0 < q.x1 + gap && q.x0 < p.x1 + gap && p.y0 < q.y1 + gap && q.y0 < p.y1 + gap;
