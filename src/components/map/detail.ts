/**
 * Level of detail for the map, in one place. Every zoom threshold and counter-scale used by
 * nodes, edges, pills and cluster labels lives here (scripts/check-graph.ts imports it too).
 */

/** Below this zoom (and with no route or selection) the map shows territories: dots, bundles, big cluster names. */
export const OVERVIEW_ZOOM = 0.62;
/** Below this zoom node names are hidden entirely (home bases keep their portrait). */
export const COMPACT_ZOOM = 0.34;
/** Hover-only bridge pills appear from this zoom. */
export const HOVER_PILL_ZOOM = 0.6;

/** Dark node names grow a little as you zoom out so they stay legible. */
export const darkLabelScale = (zoom: number) => Math.min(1.35, Math.max(1, 0.72 / zoom));
/** Light pills grow a little when zoomed out (check-graph allows 1.2×). */
export const lightPillScale = (zoom: number) => Math.min(1.2, Math.max(1, 0.66 / zoom));
/** Light route stops grow into full, readable pills in route mode (mockup 2). */
export const lightRouteStopScale = (zoom: number) => Math.min(2.6, Math.max(1, 0.72 / zoom));
/** Route marks (pills, badges, strokes) keep a readable screen size when zoomed out. */
export const routeMarkScale = (zoom: number) => Math.max(1, 0.85 / zoom);

/** While node names are showing, cluster labels grow at most this much; past that, nodes are dots and labels may grow freely. */
export const LABEL_GROW_WITH_NAMES = 1.4;
export const clusterLabelScale = (zoom: number) => Math.min(zoom >= COMPACT_ZOOM ? LABEL_GROW_WITH_NAMES : 2.6, Math.max(1, 0.8 / zoom));

/** Home bases keep a portrait at every zoom and stand out a little in overview. */
export const homeOverviewScale = (zoom: number) => Math.min(3, Math.max(1, 0.6 / zoom));

/** Dot diameter in flow units so a dot is ~10–13px on screen at any zoom. */
export const dotSize = (zoom: number) => Math.min(75, 13 / zoom);

export type NodeLook = 'full' | 'dot' | 'faint';

export function nodeLook(o: {
  zoom: number;
  isHome: boolean;
  routeActive: boolean;
  onRoute: boolean;
  selected: boolean;
  hovered: boolean;
  nearSelected: boolean;
  inHoverCluster: boolean;
  playing: boolean;
}): NodeLook {
  if (o.routeActive) return o.onRoute || o.selected || o.hovered || o.playing ? 'full' : 'faint';
  if (o.zoom >= OVERVIEW_ZOOM) return 'full';
  // the playing artist stays a dot here, drawn large with the now-playing mark (a full node would be tiny at this zoom)
  if (o.isHome || o.selected || o.hovered || o.nearSelected || o.inHoverCluster) return 'full';
  return 'dot';
}

/** The map is in calm overview: territories first, bundles instead of single bridges. */
export const isOverview = (zoom: number, routeActive: boolean) => !routeActive && zoom < OVERVIEW_ZOOM;

// ── Overview territory names ──────────────────────────────────────────────
/** Territory names in overview are drawn at a fixed on-screen size (px), whatever the zoom … */
export const OVERVIEW_LABEL_PX = { dark: 16, light: 18 } as const;
/** … with the "14 artists · 2 heard" line under them at this size. */
export const OVERVIEW_COUNT_PX = 11.5;
/** Margins (screen px) the default whole-map view leaves around the outermost artists: clear of the toolbar row, legend and zoom controls. */
export const FIT_MARGIN = { l: 44, r: 84, t: 54, b: 54 } as const;
/**
 * … down to this zoom. Below it (only when zooming out past the default view, or on a phone) names shrink
 * with the map, so they can never outgrow the clear area the layout script reserves for them.
 */
export const LABEL_FLOOR_ZOOM = 0.095;
/** Scale to apply to an overview label whose font size is in screen px. */
export const overviewLabelK = (zoom: number) => 1 / Math.max(zoom, LABEL_FLOOR_ZOOM);

/** Long territory names wrap onto two balanced lines ("Ambient & Modern" / "Classical"). */
export function wrapLabel(label: string): string[] {
  if (label.length <= 13) return [label];
  const w = label.split(' ');
  let best = { i: 1, m: Infinity };
  for (let i = 1; i < w.length; i++) {
    const m = Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length);
    if (m < best.m) best = { i, m };
  }
  return [w.slice(0, best.i).join(' '), w.slice(best.i).join(' ')];
}

/** Estimated on-screen size (px) of an overview label block: name lines plus the count line. Generous on purpose. */
export function overviewLabelPx(label: string, theme: 'dark' | 'light') {
  const lines = wrapLabel(label);
  const px = OVERVIEW_LABEL_PX[theme];
  // average glyph width / font size, measured in the browser (widest names ~0.63 dark, ~0.54 light) plus a little
  const charW = theme === 'dark' ? 0.62 : 0.56;
  const w = Math.max(Math.max(...lines.map((l) => l.length)) * px * charW, 21 * OVERVIEW_COUNT_PX * 0.46); // "15 artists · 15 heard"
  const h = lines.length * px * 1.2 + OVERVIEW_COUNT_PX * 1.5;
  return { w, h };
}

/** Overview dots: small and quiet so territory names and bundles lead. Size in screen px. */
export const OVERVIEW_DOT_PX = 8;

/** Clear name area at the middle of a territory (flow units, half sizes): the larger theme's overview name at the floor zoom plus air. */
export function namePatch(label: string, lightLabel: string) {
  const d = overviewLabelPx(label, 'dark'), l = overviewLabelPx(lightLabel, 'light');
  const pad = 8; // screen px around the name
  return { hw: (Math.max(d.w, l.w) / 2 + pad) / LABEL_FLOOR_ZOOM, hh: (Math.max(d.h, l.h) / 2 + pad) / LABEL_FLOOR_ZOOM };
}
