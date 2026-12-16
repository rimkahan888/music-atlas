import { useMemo } from 'react';
import { isArtist } from '../../utils/artists.ts';
import { ViewportPortal, useViewportStore } from '@xyflow/react';
import { useNowPlaying } from '../../player/PlayerContext.tsx';
import { useAtlas } from '../../state/AtlasContext.tsx';
import { CLUSTERS, clusterOf, type RealCluster } from '../../data/seedGraph.ts';
import type { ArtistNode, BridgeEdge } from '../../types/music.ts';
import { LABEL_FLOOR_ZOOM, LABEL_GROW_WITH_NAMES, OVERVIEW_COUNT_PX, OVERVIEW_LABEL_PX, clusterLabelScale, isOverview, namePatch, overviewLabelK, wrapLabel } from './detail.ts';
import territoryCentres from '../../data/territories.generated.json' with { type: 'json' };

const CENTRES = territoryCentres as Record<string, { x: number; y: number }>;

export { clusterLabelScale };

const zoomSel = (s: { transform: [number, number, number] }) => s.transform[2];

interface Shape {
  id: RealCluster;
  label: string;
  cx: number;
  cy: number;
  lx: number;
  ly: number;
  radius: number;
  /** Half sizes of the clear name area at the centre (flow units). */
  hw: number;
  hh: number;
  /** Member bounding box (node centres). */
  bx0: number; by0: number; bx1: number; by1: number;
  blob: string;
  inner: string;
}

const displayLabel = (l: string) => wrapLabel(l).join('\n');

function seeded(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Closed Catmull-Rom spline through points → smooth organic SVG path. */
function smoothPath(pts: { x: number; y: number }[]) {
  const n = pts.length;
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C ${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d + ' Z';
}

/** Spot near the centroid that is farthest from every node's label box, so the cluster label never sits on a pill. */
function labelSpot(cx: number, cy: number, label: string, all: ArtistNode[]) {
  const parts = displayLabel(label).split('\n');
  const lw = Math.max(...parts.map((l) => l.length)) * 14.5 * LABEL_GROW_WITH_NAMES, lh = parts.length * 33 * LABEL_GROW_WITH_NAMES;
  const boxes = all.filter((a) => a.initialPos).map((a) => {
    const w = (80 + a.name.length * 11) * 1.2; // light pills can grow 1.2× when zoomed out
    return { x0: a.initialPos!.x - w / 2, x1: a.initialPos!.x + w / 2, y0: a.initialPos!.y - 50, y1: a.initialPos!.y + 85 };
  });
  let best = { x: cx, y: cy, s: -Infinity };
  for (let dx = -160; dx <= 160; dx += 16)
    for (let dy = -120; dy <= 120; dy += 12) {
      const x = cx + dx, y = cy + dy;
      let s = Infinity;
      for (const b of boxes) {
        const gx = Math.max(b.x0 - (x + lw / 2), x - lw / 2 - b.x1, 0);
        const gy = Math.max(b.y0 - (y + lh / 2), y - lh / 2 - b.y1, 0);
        s = Math.min(s, Math.hypot(gx, gy));
      }
      s -= Math.hypot(dx, dy) * 0.15; // prefer staying near the middle
      if (s > best.s) best = { x, y, s };
    }
  return best;
}

function buildShape(id: RealCluster, label: string, members: ArtistNode[], seed: number, all: ArtistNode[]): Shape | null {
  const pts = members.map((m) => m.initialPos!).filter(Boolean);
  if (!pts.length) return null;
  // the layout script puts the name area at a fixed spot in each territory; fall back to the centroid
  const fixed = CENTRES[id];
  const cx = fixed?.x ?? pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = fixed?.y ?? pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const radius = Math.max(140, ...pts.map((p) => Math.hypot(p.x - cx, p.y - cy))) + 90;
  const c = CLUSTERS.find((x) => x.id === id)!;
  const { hw, hh } = namePatch(c.label, c.lightLabel);
  const N = 14;
  const ring = (pad: number, wob: number) =>
    Array.from({ length: N }, (_, k) => {
      const th = (k / N) * Math.PI * 2;
      const ux = Math.cos(th), uy = Math.sin(th);
      // furthest member projection in this direction, so every member sits inside
      const reach = Math.max(90, ...pts.map((p) => (p.x - cx) * ux + (p.y - cy) * uy));
      const r = reach + pad + (seeded(seed * 31 + k) - 0.5) * wob;
      return { x: cx + ux * r, y: cy + uy * r * 0.92 };
    });
  const spot = fixed ? { x: cx, y: cy } : labelSpot(cx, cy, label, all);
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return {
    id, label, cx, cy, lx: spot.x, ly: spot.y, radius, hw, hh,
    bx0: Math.min(...xs), by0: Math.min(...ys), bx1: Math.max(...xs), by1: Math.max(...ys),
    // soft edges that stay inside the gap the layout leaves between territories
    blob: smoothPath(ring(78, 30)), inner: smoothPath(ring(42, 30)),
  };
}

let shapeCache: { key: unknown; theme: string; list: Shape[] } | null = null;
/** Territory shapes (centre, radius, label spot) in flow space. */
export function clusterShapes(artists: ArtistNode[], theme: string): Shape[] {
  if (shapeCache && shapeCache.key === artists && shapeCache.theme === theme) return shapeCache.list;
  const list = CLUSTERS.map((c, i) =>
    buildShape(c.id, theme === 'light' ? c.lightLabel : c.label, artists.filter((a) => clusterOf(a) === c.id), i + 1, artists),
  ).filter((x): x is Shape => !!x);
  shapeCache = { key: artists, theme, list };
  return list;
}

/** Which territory a flow-space point is inside (nearest centre within its radius). */
export function clusterAt(shapes: Shape[], x: number, y: number): RealCluster | null {
  let best: { id: RealCluster; d: number } | null = null;
  for (const s of shapes) {
    const d = Math.hypot(x - s.cx, y - s.cy) / s.radius;
    if (d < 1.05 && (!best || d < best.d)) best = { id: s.id, d };
  }
  return best?.id ?? null;
}

export interface Bundle {
  key: string;
  a: RealCluster;
  b: RealCluster;
  count: number;
  shorts: string[];
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  /** Drawn at rest in overview (each territory's strongest links, enough to keep the map connected). The rest show when one of its territories is pointed at. */
  rest: boolean;
}

const qAt = (sx: number, sy: number, cx: number, cy: number, tx: number, ty: number, t: number) => ({
  x: (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * tx,
  y: (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ty,
});

/** Where a ray from a territory's centre leaves its name area, plus a little air (flow units). */
function exitDist(s: Shape, ux: number, uy: number) {
  const t = Math.min(Math.abs(ux) > 1e-6 ? s.hw / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? s.hh / Math.abs(uy) : Infinity);
  return t + 10 / LABEL_FLOOR_ZOOM;
}

let bundleCache: { artists: unknown; bridges: unknown; theme: string; list: Bundle[] } | null = null;
/** One line per pair of territories that share bridges (custom bridges included). */
export function bundlesFor(artists: ArtistNode[], bridges: BridgeEdge[], theme: string): Bundle[] {
  if (bundleCache && bundleCache.artists === artists && bundleCache.bridges === bridges && bundleCache.theme === theme) return bundleCache.list;
  const shapeList = clusterShapes(artists, theme);
  const shapes = new Map(shapeList.map((s) => [s.id, s]));
  const byId = new Map(artists.map((a) => [a.id, a]));
  const m = new Map<string, Bundle>();
  for (const br of bridges) {
    const sa = byId.get(br.source), ta = byId.get(br.target);
    if (!sa || !ta) continue;
    let a = clusterOf(sa), b = clusterOf(ta);
    if (a === b) continue;
    if (a > b) [a, b] = [b, a];
    const key = `${a}|${b}`;
    let bu = m.get(key);
    if (!bu) {
      const A = shapes.get(a), B = shapes.get(b);
      if (!A || !B) continue;
      const dx = B.cx - A.cx, dy = B.cy - A.cy, len = Math.hypot(dx, dy) || 1;
      // start and end just outside each territory's name area
      const ux = dx / len, uy = dy / len;
      const da = exitDist(A, ux, uy), db = exitDist(B, -ux, -uy);
      const sx = A.cx + ux * da, sy = A.cy + uy * da;
      const tx = B.cx - ux * db, ty = B.cy - uy * db;
      const mx = (sx + tx) / 2, my = (sy + ty) / 2, L = Math.hypot(tx - sx, ty - sy);
      // bend the curve around other territories' names where it can (fewest samples inside a name area)
      let best = { cost: Infinity, cx: mx, cy: my };
      for (const k of [0.08, -0.08, 0.2, -0.2, 0.32, -0.32, 0.45, -0.45]) {
        const cx = mx - uy * k * L, cy = my + ux * k * L;
        let cost = Math.abs(k) * 2;
        for (let i = 1; i < 30; i++) {
          const p = qAt(sx, sy, cx, cy, tx, ty, i / 30);
          for (const o of shapeList) {
            if (o.id === a || o.id === b) continue;
            if (Math.abs(p.x - o.cx) < o.hw && Math.abs(p.y - o.cy) < o.hh) cost += 10;
            else if (p.x > o.bx0 && p.x < o.bx1 && p.y > o.by0 && p.y < o.by1) cost += 0.6; // through another territory's dots
          }
        }
        if (cost < best.cost) best = { cost, cx, cy };
      }
      bu = { key, a, b, count: 0, shorts: [], sx, sy, tx, ty, cx: best.cx, cy: best.cy, rest: false };
      m.set(key, bu);
    }
    bu.count++;
    if (br.short && bu.shorts.length < 3) bu.shorts.push(br.short);
  }
  const list = [...m.values()];
  // At rest: a maximum spanning tree (the strongest links that keep the whole map connected), then each territory's
  // strongest remaining links until it shows two, never more than three at one territory.
  const len = (b: Bundle) => Math.hypot(b.tx - b.sx, b.ty - b.sy);
  const sorted = [...list].sort((x, y) => y.count - x.count || len(x) - len(y));
  const parent = new Map<string, string>();
  const find = (x: string): string => (parent.get(x) ?? x) === x ? x : find(parent.get(x)!);
  const deg = new Map<string, number>();
  const take = (b: Bundle) => { b.rest = true; deg.set(b.a, (deg.get(b.a) ?? 0) + 1); deg.set(b.b, (deg.get(b.b) ?? 0) + 1); };
  for (const b of sorted) {
    const ra = find(b.a), rb = find(b.b);
    if (ra !== rb) { parent.set(ra, rb); take(b); }
  }
  for (const b of sorted) {
    if (b.rest || b.count < 2) continue;
    const da = deg.get(b.a) ?? 0, db = deg.get(b.b) ?? 0;
    if ((da < 2 || db < 2) && da < 3 && db < 3) take(b);
  }
  bundleCache = { artists, bridges, theme, list };
  return list;
}

/** Distance from a point to a bundle's curve (sampled), in flow units. */
export function bundleDistance(b: Bundle, x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const px = (1 - t) * (1 - t) * b.sx + 2 * (1 - t) * t * b.cx + t * t * b.tx;
    const py = (1 - t) * (1 - t) * b.sy + 2 * (1 - t) * t * b.cy + t * t * b.ty;
    best = Math.min(best, Math.hypot(px - x, py - y));
  }
  return best;
}

export interface Obstacle {
  kind: 'node' | 'label';
  /** Artist id for node obstacles. */
  id?: string;
  x: number;
  y: number;
  chars: number; // longest line length
  lines: number;
}

let obstacleCache: { key: unknown; theme: string; list: Obstacle[] } | null = null;
/** Node and cluster-label anchors in flow space, so edge pills can keep clear of them. */
export function mapObstacles(artists: ArtistNode[], theme: string): Obstacle[] {
  if (obstacleCache && obstacleCache.key === artists && obstacleCache.theme === theme) return obstacleCache.list;
  const list: Obstacle[] = [];
  for (const a of artists) if (a.initialPos) list.push({ kind: 'node', id: a.id, x: a.initialPos.x, y: a.initialPos.y, chars: a.name.length, lines: 1 });
  CLUSTERS.forEach((c, i) => {
    const label = theme === 'light' ? c.lightLabel : c.label;
    const sh = buildShape(c.id, label, artists.filter((a) => clusterOf(a) === c.id), i + 1, artists);
    if (!sh) return;
    const parts = displayLabel(label).split('\n');
    list.push({ kind: 'label', x: sh.lx, y: sh.ly, chars: Math.max(...parts.map((l) => l.length)), lines: parts.length });
  });
  obstacleCache = { key: artists, theme, list };
  return list;
}

/** Bundles drawn in overview right now: the resting set, plus every link of the territory being pointed at. */
export const visibleBundle = (b: Bundle, hoverCluster: string | null) => b.rest || (!!hoverCluster && (b.a === hoverCluster || b.b === hoverCluster));

export function ClusterBackdrop({ hoverBundle }: { hoverBundle: string | null }) {
  const { artists, bridges, theme, route, selectedId, hoverCluster, isHeard, byId } = useAtlas();
  const now = useNowPlaying();
  const nowArtist = now.id ? byId.get(now.id) : undefined;
  // the playing artist's territory gets a quiet lift (brighter region, accent underline on its name)
  const playC = nowArtist ? clusterOf(nowArtist) : null;
  const zoom = useViewportStore(zoomSel);
  const shapes = useMemo(() => clusterShapes(artists, theme), [artists, theme]);
  const bundles = useMemo(() => bundlesFor(artists, bridges, theme), [artists, bridges, theme]);
  const labelScale = clusterLabelScale(zoom);
  const dark = theme === 'dark';
  const overview = isOverview(zoom, !!route);
  const counts = useMemo(() => {
    const m = new Map<string, { n: number; heard: number }>();
    for (const a of artists) {
      if (!isArtist(a)) continue;
      const k = clusterOf(a);
      const c = m.get(k) ?? { n: 0, heard: 0 };
      c.n++;
      if (isHeard(a.id)) c.heard++;
      m.set(k, c);
    }
    return m;
  }, [artists, isHeard]);

  const minX = Math.min(...shapes.map((s) => s.cx - s.radius * 2));
  const minY = Math.min(...shapes.map((s) => s.cy - s.radius * 2));
  const maxX = Math.max(...shapes.map((s) => s.cx + s.radius * 2));
  const maxY = Math.max(...shapes.map((s) => s.cy + s.radius * 2));
  const hoverC = overview && !selectedId ? hoverCluster : null;
  const k = overviewLabelK(zoom); // overview names: fixed screen size down to the floor zoom

  return (
    <ViewportPortal>
      <div className="atlas-backdrop" aria-hidden>
        {dark ? (
          shapes.map((s) => {
            // a soft glow over the territory's own area (an ellipse around its members), so neighbours don't blend
            const pad = 170;
            const w = s.bx1 - s.bx0 + 2 * pad, h = s.by1 - s.by0 + 2 * pad;
            return (
              <div
                key={s.id}
                className="absolute pointer-events-none"
                style={{
                  left: s.bx0 - pad,
                  top: s.by0 - pad,
                  width: w,
                  height: h,
                  borderRadius: '50%',
                  background: `radial-gradient(ellipse closest-side, color-mix(in srgb, var(--c-${s.id}) ${hoverC === s.id || playC === s.id ? 22 : 14}%, transparent) 0%, color-mix(in srgb, var(--c-${s.id}) 6%, transparent) 60%, transparent 100%)`,
                  transition: 'background .2s ease',
                }}
              />
            );
          })
        ) : (
          <svg
            className="absolute pointer-events-none"
            style={{ left: minX, top: minY, overflow: 'visible' }}
            width={maxX - minX}
            height={maxY - minY}
            viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
          >
            <defs>
              <filter id="watercolor" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="4" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="26" xChannelSelector="R" yChannelSelector="G" result="d" />
                <feGaussianBlur in="d" stdDeviation="2.2" />
              </filter>
            </defs>
            {shapes.map((s) => (
              <g key={s.id} filter="url(#watercolor)">
                <path d={s.blob} fill={`var(--c-${s.id})`} />
                <path d={s.inner} fill={`var(--c-${s.id})`} opacity={playC === s.id ? 0.85 : 0.55} />
              </g>
            ))}
          </svg>
        )}
        {overview && (
          <svg className="absolute pointer-events-none" style={{ left: 0, top: 0, overflow: 'visible' }} width={1} height={1} aria-hidden>
            <defs>
              {dark && bundles.map((b) => (
                <linearGradient key={b.key} id={`bg-${b.key.replace('|', '-')}`} gradientUnits="userSpaceOnUse" x1={b.sx} y1={b.sy} x2={b.tx} y2={b.ty}>
                  <stop offset="0" stopColor={`var(--c-${b.a})`} />
                  <stop offset="1" stopColor={`var(--c-${b.b})`} />
                </linearGradient>
              ))}
            </defs>
            {bundles.filter((b) => visibleBundle(b, hoverC)).map((b) => {
              const hot = hoverBundle === b.key;
              const lit = hot || (!!hoverC && (b.a === hoverC || b.b === hoverC));
              const dim = !!selectedId || (!!hoverBundle && !hot) || (!!hoverC && !lit);
              // width says how many bridges a bundle carries, capped so strong links don't turn into ribbons
              const px = 1.6 + Math.min(b.count, 8) * 0.55 + (hot ? 1.2 : 0);
              return (
                <path
                  key={b.key}
                  data-bundle={b.key}
                  data-rest={b.rest ? '' : undefined}
                  d={`M ${b.sx},${b.sy} Q ${b.cx},${b.cy} ${b.tx},${b.ty}`}
                  fill="none"
                  stroke={dark ? `url(#bg-${b.key.replace('|', '-')})` : 'var(--edge-strong)'}
                  strokeOpacity={lit ? 0.9 : dim ? 0.12 : dark ? 0.42 : 0.45}
                  strokeWidth={px / zoom}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-opacity .2s ease' }}
                />
              );
            })}
          </svg>
        )}
        {shapes.map((s) => {
          const c = counts.get(s.id);
          return (
            <div
              key={`l-${s.id}`}
              data-cluster-label={s.id}
              data-now-playing={playC === s.id ? '' : undefined}
              className="absolute whitespace-pre text-center pointer-events-none"
              style={{
                left: s.lx,
                top: s.ly,
                transform: `translate(-50%, -50%) scale(${overview ? k : labelScale})`,
                transition: 'transform .25s ease',
                fontFamily: dark ? 'var(--font-ui)' : 'var(--font-display)',
                fontSize: overview ? OVERVIEW_LABEL_PX[dark ? 'dark' : 'light'] : dark ? 22 : 27,
                lineHeight: 1.2,
                fontWeight: dark ? (overview ? 500 : 400) : 400,
                letterSpacing: dark ? '0.01em' : '-0.01em',
                color: dark ? `color-mix(in srgb, var(--c-${s.id}) 85%, white 10%)` : 'var(--text)',
                opacity: playC === s.id ? 1 : overview && !!hoverC && hoverC !== s.id ? 0.55 : dark ? 0.95 : 0.92,
              }}
            >
              <span data-cluster-name style={playC === s.id ? { textDecoration: 'underline', textDecorationColor: 'var(--np-ring)', textDecorationThickness: '2px', textUnderlineOffset: '4px' } : undefined}>{displayLabel(s.label)}</span>
              {overview && c && (
                <span data-cluster-count className="block whitespace-nowrap" style={{ fontFamily: 'var(--font-ui)', fontSize: OVERVIEW_COUNT_PX, fontWeight: 400, letterSpacing: 0, lineHeight: 1.5, color: 'var(--text-2)' }}>
                  {c.n} artists · {c.heard} heard
                </span>
              )}
            </div>
          );
        })}
      </div>
    </ViewportPortal>
  );
}
