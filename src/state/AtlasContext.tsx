import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SEED_ARTISTS, SEED_BRIDGES, CLUSTER_LABEL, clusterOf } from '../data/seedGraph.ts';
import type { ArtistNode, BridgeEdge, ClusterId, DiscoveryRoute, Level, Mood, RadioState, ThemeName, UserState, ViewName, Wander } from '../types/music.ts';
import { nextRadioArtist, spotPresets, type Spot } from '../utils/discovery.ts';
import { generateRoute, pickSurpriseStart, routeName } from '../utils/routeGenerator.ts';
import { HISTORY_MAX, loadState, mergeState, saveState } from '../utils/storage.ts';
import type { QueueItem } from '../player/PlayerContext.tsx';

export type StartMode = 'selected' | 'home' | 'surprise';

export interface RouteConfig {
  startMode: StartMode;
  homeId: string;
  length: number;
  wander: Wander;
  preferUnexplored: boolean;
}

export interface Filters {
  query: string;
  moods: Mood[];
  energy: [Level, Level];
  lightness: [Level, Level];
  unexploredOnly: boolean;
  /** Territories to show (empty = all). */
  clusters: string[];
}

const defaultFilters: Filters = { query: '', moods: [], energy: [1, 5], lightness: [1, 5], unexploredOnly: false, clusters: [] };

interface Atlas {
  user: UserState;
  artists: ArtistNode[];
  bridges: BridgeEdge[];
  byId: Map<string, ArtistNode>;
  theme: ThemeName;
  view: ViewName;
  setTheme: (t: ThemeName) => void;
  setView: (v: ViewName) => void;

  selectedId: string | null;
  select: (id: string | null) => void;
  hoverId: string | null;
  setHoverId: (id: string | null) => void;

  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  resetFilters: () => void;
  filtersActive: boolean;
  matches: (a: ArtistNode) => boolean;

  isFavorite: (id: string) => boolean;
  isHeard: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  toggleHeard: (id: string) => void;
  markHeard: (id: string) => void;
  isFavTrack: (id: string) => boolean;
  toggleFavTrack: (id: string) => void;

  route: DiscoveryRoute | null;
  routeComplete: boolean;
  routeConfig: RouteConfig;
  setRouteConfig: (c: Partial<RouteConfig>) => void;
  routePanelOpen: boolean;
  setRoutePanelOpen: (o: boolean) => void;
  generate: (overrides?: Partial<RouteConfig> & { startId?: string }) => DiscoveryRoute | null;
  reroll: () => void;
  clearRoute: () => void;
  saveRoute: () => void;
  isRouteSaved: boolean;
  loadRoute: (r: DiscoveryRoute) => void;
  deleteRoute: (id: string) => void;

  addArtist: (a: ArtistNode, bridges: BridgeEdge[]) => void;
  deleteArtist: (id: string) => void;
  importState: (s: UserState, mode: 'merge' | 'replace') => void;

  fitTick: number;
  requestFit: () => void;
  focusTick: { id: string; n: number } | null;
  focusNode: (id: string) => void;

  queueForArtist: (a: ArtistNode) => QueueItem[];
  queueForRoute: (r: DiscoveryRoute) => QueueItem[];

  hoverCluster: ClusterId | null;
  setHoverCluster: (c: ClusterId | null) => void;
  addHistory: (trackId: string, artistId: string) => void;
  clearHistory: () => void;
  renameRoute: (name: string) => void;
  routeNotice: string | null;
  dismissRouteNotice: () => void;
  shareUrl: (r: DiscoveryRoute) => string;
  leftTab: 'detour' | 'saved';
  setLeftTab: (t: 'detour' | 'saved') => void;
  /** Random artist, preferring ones not heard yet. */
  surprisePick: () => ArtistNode;

  /** Home bases in use: the ones chosen on the welcome, else the curator's four. */
  homes: ArtistNode[];
  setHomeBases: (ids: string[] | null) => void;
  finishWelcome: (ids: string[] | null) => void;
  markWalked: () => void;

  compassSpot: Spot;
  setCompassSpot: (s: Spot) => void;
  compassPreset: string | null;
  setCompassPreset: (id: string | null) => void;

  /** Radio (A2). `live` is false after a reload until Resume. `radioTick` changes whenever the current artist should start. */
  radio: (RadioState & { live: boolean }) | null;
  radioTick: number;
  startRadio: (o: { kind: RadioState['kind']; label: string; pool: string[]; onlyNew: boolean; first?: string }) => void;
  stopRadio: () => void;
  radioAdvance: () => void;
  radioRemove: (id: string) => void;
  radioResume: () => void;
}

/** Shared routes travel in the URL hash: #route=id1,id2,id3&name=Sunday%20drift */
export function parseRouteHash(hash: string): { ids: string[]; name: string } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const ids = (q.get('route') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (ids.length < 2) return null;
  return { ids, name: q.get('name')?.slice(0, 60) || '' };
}

const Ctx = createContext<Atlas | null>(null);
export function useAtlas() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAtlas outside AtlasProvider');
  return c;
}
export function useTheme() {
  return useAtlas().theme;
}

export function AtlasProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserState>(loadState);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<Filters>(defaultFilters);
  const [route, setRoute] = useState<DiscoveryRoute | null>(null);
  const [routeComplete, setRouteComplete] = useState(true);
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [routeConfig, setRouteConfigState] = useState<RouteConfig>({
    startMode: 'home', homeId: 'norah-jones', length: 4, wander: 'balanced', preferUnexplored: true,
  });
  const [fitTick, setFitTick] = useState(0);
  const [focusTick, setFocusTick] = useState<{ id: string; n: number } | null>(null);
  const [hoverCluster, setHoverCluster] = useState<ClusterId | null>(null);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'detour' | 'saved'>('detour');
  const [compassPreset, setCompassPreset] = useState<string | null>('desk');
  const [compassSpot, setCompassSpot] = useState<Spot>(() => spotPresets(SEED_ARTISTS).find((p) => p.id === 'desk')!.spot);
  const [radioLive, setRadioLive] = useState(false);
  const [radioTick, setRadioTick] = useState(0);

  useEffect(() => saveState(user), [user]);
  useEffect(() => {
    document.documentElement.dataset.theme = user.theme;
  }, [user.theme]);

  // Chosen home bases take the home-base treatment; the curator's four keep their place on the map as ordinary stops.
  const artists = useMemo(() => {
    const chosen = user.homeBases;
    const seed = chosen ? SEED_ARTISTS.map((a) => (chosen.includes(a.id) === !!a.isHomeBase ? a : { ...a, isHomeBase: chosen.includes(a.id) })) : SEED_ARTISTS;
    return [...seed, ...user.customArtists];
  }, [user.customArtists, user.homeBases]);
  const homes = useMemo(() => {
    const chosen = user.homeBases;
    return chosen ? chosen.map((id) => artists.find((a) => a.id === id)).filter((a): a is ArtistNode => !!a) : artists.filter((a) => a.isHomeBase);
  }, [artists, user.homeBases]);
  // the Detour's "home" start follows the home bases
  useEffect(() => {
    if (homes.length && !homes.some((h) => h.id === routeConfig.homeId)) setRouteConfigState((c) => ({ ...c, homeId: homes[0].id }));
  }, [homes, routeConfig.homeId]);
  const byId = useMemo(() => new Map(artists.map((a) => [a.id, a])), [artists]);
  const bridges = useMemo(
    () => [...SEED_BRIDGES, ...user.customBridges].filter((b) => byId.has(b.source) && byId.has(b.target)),
    [user.customBridges, byId],
  );

  const favSet = useMemo(() => new Set(user.favorites), [user.favorites]);
  const heardSet = useMemo(() => new Set(user.heard), [user.heard]);
  const favTrackSet = useMemo(() => new Set(user.favoriteTracks), [user.favoriteTracks]);

  const toggleIn = (key: 'favorites' | 'heard' | 'favoriteTracks', id: string) =>
    setUser((u) => ({ ...u, [key]: u[key].includes(id) ? u[key].filter((x) => x !== id) : [...u[key], id] }));

  const matches = useCallback(
    (a: ArtistNode) => {
      const f = filters;
      if (f.query.trim()) {
        const q = f.query.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const hay = [a.name, ...a.genres, ...a.moods.map((m) => m.replace('-', ' ')), CLUSTER_LABEL[clusterOf(a)] ?? '', a.blurb, ...a.tracks.map((t) => `${t.artist ?? ''} ${t.title}`)]
          .join(' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      if (f.moods.length && !f.moods.some((m) => a.moods.includes(m))) return false;
      if (f.clusters.length && !f.clusters.includes(clusterOf(a))) return false;
      if (a.energy < f.energy[0] || a.energy > f.energy[1]) return false;
      if (a.lightness < f.lightness[0] || a.lightness > f.lightness[1]) return false;
      if (f.unexploredOnly && heardSet.has(a.id)) return false;
      return true;
    },
    [filters, heardSet],
  );
  const filtersActive =
    !!filters.query.trim() || filters.moods.length > 0 || filters.unexploredOnly || filters.clusters.length > 0 ||
    filters.energy[0] !== 1 || filters.energy[1] !== 5 || filters.lightness[0] !== 1 || filters.lightness[1] !== 5;

  const performer = (a: ArtistNode, i: number) => a.tracks[i]?.artist ?? a.name;
  const queueForArtist = useCallback(
    (a: ArtistNode): QueueItem[] => a.tracks.map((t, i) => ({ track: t, artistId: a.id, artistName: performer(a, i) })),
    [],
  );
  const queueForRoute = useCallback(
    (r: DiscoveryRoute): QueueItem[] =>
      r.nodeIds
        .map((id, step): QueueItem | null => {
          const a = byId.get(id);
          if (!a || !a.tracks[0]) return null;
          return { track: a.tracks[0], artistId: a.id, artistName: performer(a, 0), routeStep: step, alts: a.tracks.slice(1) };
        })
        .filter((x): x is QueueItem => x !== null),
    [byId],
  );

  // a route lives on the map: making or opening one from the compass or the passport goes back to it (grid stays grid)
  const showMap = () => setUser((u) => (u.view === 'compass' || u.view === 'passport' ? { ...u, view: 'map' } : u));

  const resolveStart = useCallback(
    (cfg: RouteConfig, explicit?: string) => {
      if (explicit && byId.has(explicit)) return explicit;
      if (cfg.startMode === 'selected' && selectedId && byId.has(selectedId)) return selectedId;
      if (cfg.startMode === 'home' && byId.has(cfg.homeId)) return cfg.homeId;
      return pickSurpriseStart(artists);
    },
    [byId, selectedId, artists],
  );

  const generate = useCallback(
    (overrides?: Partial<RouteConfig> & { startId?: string }, avoid?: string) => {
      const { startId, ...rest } = overrides ?? {};
      const cfg = { ...routeConfig, ...rest };
      if (Object.keys(rest).length) setRouteConfigState(cfg);
      const start = resolveStart(cfg, startId);
      const res = generateRoute(artists, bridges, {
        startId: start, length: cfg.length, wander: cfg.wander, preferUnexplored: cfg.preferUnexplored, heard: heardSet, avoidSignature: avoid,
      });
      setRoute(res.route);
      setRouteComplete(res.complete);
      setRouteNotice(null);
      setRoutePanelOpen(true);
      setLeftTab('detour');
      showMap();
      setFitTick((n) => n + 1);
      return res.route;
    },
    [routeConfig, resolveStart, artists, bridges, heardSet],
  );

  const reroll = useCallback(() => {
    if (!route) return void generate();
    // Keep the same start unless the user chose Surprise Me.
    const startId = routeConfig.startMode === 'surprise' ? undefined : route.nodeIds[0];
    generate({ startId }, route.nodeIds.join('>'));
  }, [route, routeConfig.startMode, generate]);

  const isRouteSaved = !!route && user.savedRoutes.some((r) => r.nodeIds.join('>') === route.nodeIds.join('>'));
  const saveRoute = useCallback(() => {
    if (!route) return;
    setUser((u) =>
      u.savedRoutes.some((r) => r.nodeIds.join('>') === route.nodeIds.join('>'))
        ? u
        : { ...u, savedRoutes: [{ ...route, createdAt: Date.now() }, ...u.savedRoutes] },
    );
  }, [route]);
  const loadRoute = useCallback((r: DiscoveryRoute) => {
    // Rebuild hops from the live graph so imported, shared or older routes always draw correctly.
    // A stop this browser doesn't know (someone else's custom artist) ends the route there, and we say so.
    const ids: string[] = [];
    for (const id of r.nodeIds) {
      if (!byId.has(id)) break;
      ids.push(id);
    }
    const edges: BridgeEdge[] = [];
    for (let i = 1; i < ids.length; i++) {
      const e = bridges.find((b) => (b.source === ids[i - 1] && b.target === ids[i]) || (b.target === ids[i - 1] && b.source === ids[i]));
      if (!e) { ids.length = i; break; }
      edges.push(e);
    }
    const dropped = r.nodeIds.length - ids.length;
    if (ids.length < 2) {
      setRouteNotice('That route uses artists this atlas doesn’t have (probably someone’s custom artists), so it can’t be shown.');
      return;
    }
    setRouteNotice(dropped > 0 ? `${dropped} stop${dropped > 1 ? 's' : ''} of this route use artists this atlas doesn’t have, so it ends at ${byId.get(ids[ids.length - 1])!.name}.` : null);
    setRoute({ ...r, name: r.name || routeName(ids.map((id) => byId.get(id)!)), nodeIds: ids, edges });
    setRouteComplete(true);
    setRoutePanelOpen(true);
    setLeftTab('detour');
    showMap();
    setFitTick((n) => n + 1);
  }, [byId, bridges]);

  // Open a route shared by link once, then tidy the hash so a later reload doesn't bring it back.
  // A link pasted into a tab that already has the atlas open arrives as a hash change, handled the same way.
  const loadRouteRef = useRef(loadRoute);
  loadRouteRef.current = loadRoute;
  useEffect(() => {
    const fromHash = () => {
      const parsed = parseRouteHash(window.location.hash);
      if (!parsed) return;
      loadRouteRef.current({ id: `shared-${Date.now().toString(36)}`, name: parsed.name, nodeIds: parsed.ids, edges: [], createdAt: Date.now() });
      history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  // ── Radio: Up next keeps three artists picked along bridges; nobody repeats until the pool is used up.
  const fillUpNext = useCallback(
    (r: RadioState): RadioState => {
      const upNext = r.upNext.filter((id) => byId.has(id));
      let played = r.played;
      const fresh = r.onlyNew ? r.pool.filter((id) => !heardSet.has(id)) : r.pool;
      const pool = fresh.length ? fresh : r.pool;
      while (upNext.length < 3) {
        const next = nextRadioArtist({ artists, bridges, pool, played, queued: upNext, wander: routeConfig.wander });
        if (!next || upNext.includes(next) || next === r.current) break;
        upNext.push(next);
        // a new cycle began inside nextRadioArtist: forget the older plays so the count stays honest
        if (played.includes(next)) played = played.slice(-4);
      }
      return { ...r, played, upNext };
    },
    [artists, bridges, byId, heardSet, routeConfig.wander],
  );
  const setRadio = (f: (r: RadioState | null) => RadioState | null) => setUser((u) => ({ ...u, radio: f(u.radio) }));
  const startRadio: Atlas['startRadio'] = ({ kind, label, pool, onlyNew, first }) => {
    const usable = pool.filter((id) => byId.get(id)?.tracks.length);
    if (!usable.length) return;
    const start = first && byId.has(first) ? first : nextRadioArtist({ artists, bridges, pool: onlyNew && usable.some((id) => !heardSet.has(id)) ? usable.filter((id) => !heardSet.has(id)) : usable, played: [], queued: [], wander: routeConfig.wander }) ?? usable[0];
    const r = fillUpNext({ kind, label, pool: usable, onlyNew, played: [start], current: start, upNext: [] });
    setUser((u) => ({ ...u, radio: r }));
    setRadioLive(true);
    setRadioTick((n) => n + 1);
  };
  const radioAdvance = () => {
    const r = user.radio;
    if (!r) return;
    const [next, ...rest] = r.upNext;
    if (!next) return void setRadio(() => null);
    setRadio(() => fillUpNext({ ...r, current: next, played: [...r.played, next], upNext: rest }));
    setRadioLive(true);
    setRadioTick((n) => n + 1);
  };

  const value: Atlas = {
    user,
    artists,
    bridges,
    byId,
    theme: user.theme,
    view: user.view,
    setTheme: (t) => setUser((u) => ({ ...u, theme: t })),
    setView: (v) => setUser((u) => ({ ...u, view: v })),
    selectedId,
    select: setSelectedId,
    hoverId,
    setHoverId,
    filters,
    setFilters: (f) => setFiltersState((p) => ({ ...p, ...f })),
    resetFilters: () => setFiltersState(defaultFilters),
    filtersActive,
    matches,
    isFavorite: (id) => favSet.has(id),
    isHeard: (id) => heardSet.has(id),
    toggleFavorite: (id) => toggleIn('favorites', id),
    toggleHeard: (id) => toggleIn('heard', id),
    markHeard: (id) => setUser((u) => (u.heard.includes(id) ? u : { ...u, heard: [...u.heard, id] })),
    isFavTrack: (id) => favTrackSet.has(id),
    toggleFavTrack: (id) => toggleIn('favoriteTracks', id),
    route,
    routeComplete,
    routeConfig,
    setRouteConfig: (c) => setRouteConfigState((p) => ({ ...p, ...c })),
    routePanelOpen,
    setRoutePanelOpen,
    generate: (o) => generate(o),
    reroll,
    clearRoute: () => {
      setRoute(null);
      setFitTick((n) => n + 1);
    },
    saveRoute,
    isRouteSaved,
    loadRoute,
    deleteRoute: (id) => setUser((u) => ({ ...u, savedRoutes: u.savedRoutes.filter((r) => r.id !== id) })),
    addArtist: (a, bs) =>
      setUser((u) => ({ ...u, customArtists: [...u.customArtists, { ...a, isCustom: true }], customBridges: [...u.customBridges, ...bs.map((b) => ({ ...b, isCustom: true }))] })),
    deleteArtist: (id) => {
      setUser((u) => ({
        ...u,
        customArtists: u.customArtists.filter((a) => a.id !== id),
        customBridges: u.customBridges.filter((b) => b.source !== id && b.target !== id),
        favorites: u.favorites.filter((x) => x !== id),
        heard: u.heard.filter((x) => x !== id),
      }));
      setSelectedId((s) => (s === id ? null : s));
    },
    importState: (s, mode) => setUser((u) => (mode === 'replace' ? { ...s, theme: u.theme, view: u.view } : mergeState(u, s))),
    fitTick,
    requestFit: () => setFitTick((n) => n + 1),
    focusTick,
    focusNode: (id) => setFocusTick((p) => ({ id, n: (p?.n ?? 0) + 1 })),
    queueForArtist,
    queueForRoute,
    hoverCluster,
    setHoverCluster,
    addHistory: (trackId, artistId) =>
      setUser((u) => {
        if (u.history[0]?.trackId === trackId && Date.now() - u.history[0].at < 60_000) return u;
        return { ...u, history: [{ trackId, artistId, at: Date.now() }, ...u.history].slice(0, HISTORY_MAX) };
      }),
    clearHistory: () => setUser((u) => ({ ...u, history: [] })),
    renameRoute: (name) => {
      const clean = name.trim().slice(0, 60);
      if (!route || !clean) return;
      setRoute({ ...route, name: clean });
      setUser((u) => ({ ...u, savedRoutes: u.savedRoutes.map((r) => (r.nodeIds.join('>') === route.nodeIds.join('>') ? { ...r, name: clean } : r)) }));
    },
    routeNotice,
    dismissRouteNotice: () => setRouteNotice(null),
    shareUrl: (r) => {
      const q = new URLSearchParams({ route: r.nodeIds.join(','), name: r.name });
      return `${window.location.origin}${window.location.pathname}#${q.toString().replace(/%2C/g, ',')}`;
    },
    leftTab,
    setLeftTab,
    homes,
    setHomeBases: (ids) => setUser((u) => ({ ...u, homeBases: ids && ids.length ? ids.slice(0, 4) : null })),
    finishWelcome: (ids) => setUser((u) => ({ ...u, welcomed: true, homeBases: ids && ids.length ? ids.slice(0, 4) : null })),
    markWalked: () => setUser((u) => ({ ...u, walked: u.walked + 1 })),
    compassSpot,
    setCompassSpot,
    compassPreset,
    setCompassPreset,
    radio: user.radio ? { ...user.radio, live: radioLive } : null,
    radioTick,
    startRadio,
    stopRadio: () => { setRadio(() => null); setRadioLive(false); },
    radioAdvance,
    // a removed artist counts as played this cycle so it doesn't come straight back
    radioRemove: (id) => setRadio((r) => (r ? fillUpNext({ ...r, played: [...r.played.filter((x) => x !== r.current), id, ...(r.current ? [r.current] : [])], upNext: r.upNext.filter((x) => x !== id) }) : r)),
    radioResume: () => { if (user.radio?.current) { setRadioLive(true); setRadioTick((n) => n + 1); } },
    surprisePick: () => {
      const fresh = artists.filter((a) => !heardSet.has(a.id) && a.tracks.length);
      const pool = fresh.length ? fresh : artists.filter((a) => a.tracks.length);
      return pool[Math.floor(Math.random() * pool.length)];
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
