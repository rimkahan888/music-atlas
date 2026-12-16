import { clusterLabelScale, darkLabelScale, lightPillScale, lightRouteStopScale } from './detail.ts';
import type { Obstacle } from './ClusterBackdrop.tsx';

export type Box = { x0: number; y0: number; x1: number; y1: number };
export const box = (x: number, y: number, w: number, h: number): Box => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** Gentle quadratic curve between two node centres, bowed to one side. */
export function curve(sx: number, sy: number, tx: number, ty: number, bend: number) {
  const mx = (sx + tx) / 2, my = (sy + ty) / 2;
  const dx = tx - sx, dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * bend * len, cy = my + (dx / len) * bend * len;
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * tx,
    y: (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ty,
  });
  let length = 0;
  let prev = at(0);
  for (let i = 1; i <= 16; i++) {
    const p = at(i / 16);
    length += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return { d: `M ${sx},${sy} Q ${cx},${cy} ${tx},${ty}`, at, length };
}

/** The curve an edge is drawn with, the same whichever way a route walks it. */
export function edgeCurve(id: string, sx: number, sy: number, tx: number, ty: number, reversed: boolean) {
  const sign = hash(id) % 2 === 0 ? 1 : -1;
  const bend = (reversed ? -1 : 1) * sign * 0.12;
  return reversed ? curve(tx, ty, sx, sy, bend) : curve(sx, sy, tx, ty, bend);
}

export function obstacleBox(o: Obstacle, zoom: number, dark: boolean, routeStop = false): Box {
  if (o.kind === 'label') {
    const ls = clusterLabelScale(zoom);
    const fs = dark ? 22 : 27;
    return box(o.x, o.y, o.chars * fs * 0.55 * ls, o.lines * fs * 1.2 * ls);
  }
  if (dark) {
    const ls = darkLabelScale(zoom);
    const half = Math.max(52, (o.chars * 7 * ls + 8) / 2);
    return { x0: o.x - half, x1: o.x + half, y0: o.y - 52, y1: o.y + 54 + 20 * ls };
  }
  const ps = routeStop ? lightRouteStopScale(zoom) : lightPillScale(zoom);
  return box(o.x, o.y, (76 + o.chars * 13) * ps, 62 * ps);
}

export const pillSize = (text: string, scale: number, zoom: number, dark: boolean) => ({
  w: ((text.length * (dark ? 7.2 : 7.6) + (dark ? 26 : 28)) * scale) / zoom,
  h: ((dark ? 28 : 31) * scale) / zoom,
});

/**
 * Place a bridge pill near the middle of its curve, on whichever side keeps it off node labels,
 * cluster names and pills already placed. Returns the box too, so callers can add it as an obstacle.
 */
export function placePill(c: ReturnType<typeof curve>, text: string, scale: number, zoom: number, dark: boolean, boxes: Box[], centred: boolean) {
  const { w, h } = pillSize(text, scale, zoom, dark);
  let best = { x: 0, y: 0, cost: Infinity, box: box(0, 0, 0, 0) };
  for (const t of [0.5, 0.6, 0.4, 0.68, 0.32, 0.75, 0.25, 0.55, 0.45, 0.82, 0.18]) {
    const p = c.at(t), q = c.at(t + 0.01);
    let nx = -(q.y - p.y), ny = q.x - p.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    if (ny > 0) { nx = -nx; ny = -ny; } // "up" side first
    const d = h / 2 + 8 / zoom;
    const offs = centred ? [0, d, -d] : [d, -d, 2 * d, -2 * d];
    for (const o of offs) {
      const x = p.x + nx * o, y = p.y + ny * o;
      const b = box(x, y, w + 8 / zoom, h + 6 / zoom);
      const cost = boxes.reduce((s, ob) => s + overlap(b, ob), 0);
      if (cost < best.cost) best = { x, y, cost, box: b };
      if (cost === 0) return best;
    }
  }
  return best;
}
