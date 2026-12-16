import type { ThemeName } from './types/music.ts';

/**
 * One layout model for the whole shell. Every floating piece (top bar, left column, artist card,
 * dock, video tray, zoom controls) gets a rect here, and the camera, the light dock's centring,
 * the zoom controls and the grid padding are all derived from the same numbers, so nothing can
 * quietly overlap something else.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const right = (r: Rect) => r.x + r.w;
export const bottom = (r: Rect) => r.y + r.h;
export const intersects = (a: Rect, b: Rect, gap = 0) =>
  a.x < right(b) + gap && b.x < right(a) + gap && a.y < bottom(b) + gap && b.y < bottom(a) + gap;

export interface LayoutInput {
  w: number;
  h: number;
  theme: ThemeName;
  /** Left column (detour rail or saved list) is open. */
  leftPanel: boolean;
  /** Artist card / inspector is open. */
  card: boolean;
  /** Video tray beside the dock is showing. */
  tray: boolean;
  /** Light theme, nothing playing and For you has picks: the dock grows a row for them. */
  forYouRow?: boolean;
}

export interface Layout {
  mode: 'desktop' | 'narrow' | 'phone';
  topBar: Rect;
  toolbar: { x: number; y: number };
  left: Rect | null;
  card: Rect | null;
  /** Card is a slide-over on top of the map rather than a column beside it. */
  cardOverlay: boolean;
  dock: Rect;
  tray: Rect | null;
  zoom: Rect;
  /** Screen area the camera may use (between every panel). */
  free: Rect;
  /** Like free, but ignoring the video tray: the map's overview fit steers round the tray itself (above it or beside it). */
  mapFree: Rect;
  /** Left edge for page-like views (Compass, Passport): only the left column counts, never the tray, so they don't shift when it appears. */
  viewLeft: number;
  insets: { top: number; right: number; bottom: number; left: number };
}

export const PHONE_MAX = 480;
export const NARROW_MAX = 1023;
export const TRAY = { w: 256, video: 200, head: 28 };
export const DOCK_DARK_H = 78;
export const DOCK_LIGHT_H = 72;
/** Light dock with nothing playing and For you picks: a second row holds the picks inside the pill. */
export const DOCK_LIGHT_FORYOU_H = 92; // two 36px rows, kept tight so the map's default zoom keeps territory names legible at 768px tall
export const PHONE_TOP_H = 64;
/** Mini player + tab bar at the bottom of the phone sheet when it is folded down. */
export const PHONE_SHEET_MIN = 124;

const ZOOM_W = 44, ZOOM_H = 164;

/** Where the video tray sits beside the dock (also laid out invisibly while another slot holds the video). */
export function trayRect(w: number, h: number, theme: ThemeName): Rect {
  const th = TRAY.video + TRAY.head;
  if (w <= PHONE_MAX) return { x: w - TRAY.w - 10, y: PHONE_TOP_H + 6, w: TRAY.w, h: th };
  if (theme === 'light') return { x: 24, y: h - 22 - th, w: TRAY.w, h: th };
  return { x: 20, y: h - DOCK_DARK_H - 12 - th, w: TRAY.w, h: th };
}

export function computeLayout(i: LayoutInput): Layout {
  const { w, h } = i;
  const light = i.theme === 'light';

  if (w <= PHONE_MAX) {
    const topBar = { x: 0, y: 0, w, h: PHONE_TOP_H };
    const tray = i.tray ? trayRect(w, h, i.theme) : null;
    const dock = { x: 0, y: h - PHONE_SHEET_MIN, w, h: PHONE_SHEET_MIN };
    const zoom = { x: w - ZOOM_W - 10, y: dock.y - ZOOM_H - 10, w: ZOOM_W, h: ZOOM_H };
    const top = tray ? bottom(tray) : PHONE_TOP_H;
    return {
      mode: 'phone', topBar, toolbar: { x: 10, y: PHONE_TOP_H + 6 }, left: null, card: null, cardOverlay: true, dock, tray, zoom,
      free: { x: 0, y: top, w: w - ZOOM_W - 16, h: dock.y - top },
      mapFree: { x: 0, y: top, w: w - ZOOM_W - 16, h: dock.y - top },
      viewLeft: 0,
      insets: { top, right: ZOOM_W + 16, bottom: PHONE_SHEET_MIN, left: 0 },
    };
  }

  const narrow = w <= NARROW_MAX;
  const topH = light ? 104 : 96;
  const topBar = light ? { x: 16, y: 14, w: w - 32, h: 76 } : { x: 0, y: 0, w, h: 96 };
  const toolbar = { x: 28, y: topH + (light ? 8 : 2) };
  const colTop = toolbar.y + 50;

  const dockH = light ? (i.forYouRow ? DOCK_LIGHT_FORYOU_H : DOCK_LIGHT_H) : DOCK_DARK_H;
  const dockBottomGap = light ? 24 : 0;

  const card: Rect | null = i.card
    ? narrow
      ? { x: w - Math.min(360, w), y: 0, w: Math.min(360, w), h }
      : light
        ? { x: w - 28 - 294, y: 106, w: 294, h: h - 106 - 22 }
        : { x: w - 25 - 310, y: 103, w: 310, h: h - 103 - (DOCK_DARK_H + 16) }
    : null;
  const cardCol = card && !narrow ? card : null;

  const leftW = 288;
  const leftX = 28;
  const tray: Rect | null = i.tray ? trayRect(w, h, i.theme) : null;

  // horizontal band the map really has, between the left column / tray and the card
  const bandL0 = i.leftPanel ? leftX + leftW : 0;
  const bandL = Math.max(bandL0, tray ? right(tray) : 0);
  const bandR = cardCol ? cardCol.x : w;

  // zoom controls: bottom-right of the free band, above the dark dock
  // (a narrow slide-over card covers the map, so the controls move to its left edge)
  const zoomR = card ? card.x : bandR;
  const zoom: Rect = {
    x: zoomR - 16 - ZOOM_W,
    y: h - (light ? 24 : DOCK_DARK_H + 16) - ZOOM_H,
    w: ZOOM_W,
    h: ZOOM_H,
  };

  let dock: Rect;
  if (light) {
    // floating pill: centred in the free band, kept clear of the zoom column
    const l = bandL + 16, r = zoom.x - 12;
    const dw = Math.min(610, r - l);
    dock = dw >= 400
      ? { x: Math.round(l + (r - l - dw) / 2), y: h - dockBottomGap - dockH, w: dw, h: dockH }
      : { x: Math.round((w - Math.min(610, w - 32)) / 2), y: h - dockBottomGap - dockH, w: Math.min(610, w - 32), h: dockH };
  } else {
    dock = { x: 0, y: h - dockH, w, h: dockH };
  }
  // too narrow for the pill beside the controls: lift the controls above it instead
  if (light && dock.x + dock.w > zoom.x && dock.x < zoom.x + zoom.w) zoom.y = dock.y - 12 - ZOOM_H;
  const dockOverlapsColumn = light && dock.x < leftX + leftW + 8;

  let left: Rect | null = null;
  if (i.leftPanel) {
    let b = light ? h - 22 : h - DOCK_DARK_H - 14;
    if (dockOverlapsColumn) b = Math.min(b, dock.y - 12);
    if (tray) b = Math.min(b, tray.y - 12);
    left = { x: leftX, y: colTop, w: leftW, h: Math.max(160, b - colTop) };
  }

  const insets = {
    top: topH,
    right: cardCol ? w - cardCol.x : 0,
    bottom: light ? dockH + dockBottomGap : dockH,
    left: bandL,
  };
  return {
    mode: narrow ? 'narrow' : 'desktop',
    topBar,
    toolbar,
    left,
    card,
    cardOverlay: narrow,
    dock,
    tray,
    zoom,
    free: { x: insets.left, y: insets.top, w: w - insets.left - insets.right, h: h - insets.top - insets.bottom },
    mapFree: { x: bandL0, y: insets.top, w: w - bandL0 - insets.right, h: h - insets.top - insets.bottom },
    viewLeft: bandL0,
    insets,
  };
}
