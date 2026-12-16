import type { ArtistNode, BridgeEdge, DiscoveryRoute, HistoryItem, RadioState, UserState } from '../types/music.ts';

export const STORAGE_KEY = 'music-atlas:v1';
export const STATE_VERSION = 3;
export const HISTORY_MAX = 40;

export const defaultState = (): UserState => ({
  version: STATE_VERSION,
  favorites: [],
  favoriteTracks: [],
  heard: [],
  savedRoutes: [],
  customArtists: [],
  customBridges: [],
  theme: 'dark',
  view: 'map',
  history: [],
  homeBases: null,
  welcomed: false,
  walked: 0,
  radio: null,
});

const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

function isArtist(v: unknown): v is ArtistNode {
  const a = v as ArtistNode;
  return !!a && typeof a.id === 'string' && typeof a.name === 'string' && typeof a.cluster === 'string' && Array.isArray(a.tracks);
}
function isBridge(v: unknown): v is BridgeEdge {
  const b = v as BridgeEdge;
  return !!b && typeof b.id === 'string' && typeof b.source === 'string' && typeof b.target === 'string' && typeof b.reason === 'string';
}
function isHistory(v: unknown): v is HistoryItem {
  const h = v as HistoryItem;
  return !!h && typeof h.trackId === 'string' && typeof h.artistId === 'string' && typeof h.at === 'number';
}
function isRoute(v: unknown): v is DiscoveryRoute {
  const r = v as DiscoveryRoute;
  return !!r && typeof r.id === 'string' && isStrArr(r.nodeIds) && Array.isArray(r.edges);
}

function parseRadio(v: unknown): RadioState | null {
  const r = v as RadioState;
  if (!r || typeof r !== 'object' || typeof r.label !== 'string' || !isStrArr(r.pool) || !r.pool.length) return null;
  return {
    kind: r.kind === 'artist' || r.kind === 'territory' ? r.kind : 'spot',
    label: r.label.slice(0, 60),
    pool: r.pool,
    onlyNew: !!r.onlyNew,
    played: isStrArr(r.played) ? r.played : [],
    current: typeof r.current === 'string' ? r.current : null,
    upNext: isStrArr(r.upNext) ? r.upNext.slice(0, 3) : [],
  };
}

/**
 * Validates an unknown value into a UserState, migrating older versions on the way.
 * v1 → v2: adds `history` (recently played). Everything a v1 save holds carries over unchanged.
 * v2 → v3: adds chosen home bases (none: the curator's four stay), `welcomed` (true for any older save, so people
 * who already use the atlas never see the welcome), routes walked (0) and the paused radio (none).
 * Returns null if it is not a Music Atlas backup.
 */
export function parseState(raw: unknown): UserState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.version !== 'number' || o.version > STATE_VERSION) return null;
  const base = defaultState();
  return {
    version: STATE_VERSION,
    favorites: isStrArr(o.favorites) ? o.favorites : base.favorites,
    favoriteTracks: isStrArr(o.favoriteTracks) ? o.favoriteTracks : base.favoriteTracks,
    heard: isStrArr(o.heard) ? o.heard : base.heard,
    savedRoutes: Array.isArray(o.savedRoutes) ? o.savedRoutes.filter(isRoute) : base.savedRoutes,
    customArtists: Array.isArray(o.customArtists) ? o.customArtists.filter(isArtist).map((a) => ({ ...a, isCustom: true })) : [],
    customBridges: Array.isArray(o.customBridges) ? o.customBridges.filter(isBridge).map((b) => ({ ...b, isCustom: true })) : [],
    theme: o.theme === 'light' ? 'light' : 'dark',
    view: o.view === 'grid' || o.view === 'compass' || o.view === 'passport' ? o.view : 'map',
    history: Array.isArray(o.history) ? o.history.filter(isHistory).slice(0, HISTORY_MAX) : [],
    homeBases: isStrArr(o.homeBases) && o.homeBases.length ? o.homeBases.slice(0, 4) : null,
    welcomed: o.version < 3 ? true : o.welcomed !== false,
    walked: typeof o.walked === 'number' && o.walked >= 0 ? Math.floor(o.walked) : 0,
    radio: parseRadio(o.radio),
  };
}

/** True when this browser has never saved an atlas: the only case that shows the welcome. */
export function isFirstVisit() {
  try {
    return localStorage.getItem(STORAGE_KEY) === null;
  } catch {
    return false;
  }
}

export function loadState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // a first visit starts in the system's light or dark setting; after that the saved choice wins
      const light = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;
      return { ...defaultState(), welcomed: false, theme: light ? 'light' : 'dark' };
    }
    return parseState(JSON.parse(raw)) ?? { ...defaultState(), welcomed: true };
  } catch {
    return defaultState();
  }
}

export function saveState(s: UserState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

export function exportState(s: UserState) {
  const blob = new Blob([JSON.stringify({ app: 'music-atlas', exportedAt: new Date().toISOString(), ...s }, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `music-atlas-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
function unionBy<T extends { id: string }>(a: T[], b: T[]) {
  const m = new Map(a.map((x) => [x.id, x]));
  for (const x of b) m.set(x.id, x);
  return [...m.values()];
}

export function mergeState(current: UserState, incoming: UserState): UserState {
  return {
    ...current,
    walked: Math.max(current.walked, incoming.walked),
    homeBases: current.homeBases ?? incoming.homeBases,
    favorites: union(current.favorites, incoming.favorites),
    favoriteTracks: union(current.favoriteTracks, incoming.favoriteTracks),
    heard: union(current.heard, incoming.heard),
    savedRoutes: unionBy(current.savedRoutes, incoming.savedRoutes),
    customArtists: unionBy(current.customArtists, incoming.customArtists),
    customBridges: unionBy(current.customBridges, incoming.customBridges),
    history: [...current.history, ...incoming.history]
      .sort((a, b) => b.at - a.at)
      .filter((h, i, all) => all.findIndex((x) => x.trackId === h.trackId && x.at === h.at) === i)
      .slice(0, HISTORY_MAX),
  };
}
