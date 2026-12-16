import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, useReactFlow, useViewportStore, type NodeOrigin, type NodeTypes, type EdgeTypes } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Maximize2, Minus, Plus, LocateFixed } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { useNowPlaying, usePlayer } from '../player/PlayerContext.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { ArtistNodeView, type ArtistFlowNode } from './map/ArtistNodeView.tsx';
import { BridgeEdgeView, type BridgeFlowEdge } from './map/BridgeEdgeView.tsx';
import { ClusterBackdrop, bundleDistance, bundlesFor, clusterAt, clusterShapes, mapObstacles, visibleBundle } from './map/ClusterBackdrop.tsx';
import { CLUSTERS, clusterOf } from '../data/seedGraph.ts';
import { FIT_MARGIN, HOVER_PILL_ZOOM, OVERVIEW_ZOOM, darkLabelScale, isOverview, lightRouteStopScale, routeMarkScale } from './map/detail.ts';
import { right, type Rect } from '../layout.ts';
import { edgeCurve, obstacleBox, placePill, type Box } from './map/pills.ts';

const nodeTypes = { artist: ArtistNodeView } satisfies NodeTypes;
const edgeTypes = { bridge: BridgeEdgeView } satisfies EdgeTypes;
const nodeOrigin: NodeOrigin = [0.5, 0.5];
/** Low enough for the widest Wild routes with the rail open on the ~200-artist map. */
const MIN_ZOOM = 0.055;
/** The whole-map view stops here (laptops need ~0.093; a phone shows a centred crop rather than unreadable names). */
const FIT_ALL_MIN_ZOOM = 0.08;

export interface CanvasInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const zoomSel = (s: { transform: [number, number, number] }) => s.transform[2];
const panSel = (s: { transform: [number, number, number] }) => `${Math.round(s.transform[0] / 24)}:${Math.round(s.transform[1] / 24)}`;

function Canvas() {
  const atlas = useAtlas();
  const layout = useLayout();
  const insets = layout.insets;
  const { artists, bridges, route, hoverId, setHoverId, matches, select, selectedId, theme, fitTick, focusTick, hoverCluster, setHoverCluster } = atlas;
  const { current } = usePlayer();
  const nowId = current?.artistId ?? null;
  const rf = useReactFlow();
  const zoom = useViewportStore(zoomSel);
  // coarse pan position: pills are re-placed when the map moves enough to slide one under a panel
  const panQ = useViewportStore(panSel);
  const dark = theme === 'dark';
  const overview = isOverview(zoom, !!route);
  const [hoverBundle, setHoverBundle] = useState<{ key: string; x: number; y: number } | null>(null);

  const routeSteps = useMemo(() => new Map(route?.nodeIds.map((id, i) => [id, i]) ?? []), [route]);
  const routeEdgeIndex = useMemo(() => {
    const m = new Map<string, { i: number; reversed: boolean }>();
    route?.edges.forEach((e, i) => {
      const from = route.nodeIds[i];
      m.set(e.id, { i, reversed: e.source !== from });
    });
    return m;
  }, [route]);

  const neighboursOf = useCallback(
    (id: string | null) => {
      if (!id) return null;
      const s = new Set([id]);
      for (const b of bridges) {
        if (b.source === id) s.add(b.target);
        if (b.target === id) s.add(b.source);
      }
      return s;
    },
    [bridges],
  );
  const neighbours = useMemo(() => neighboursOf(hoverId), [hoverId, neighboursOf]);
  const nearSelected = useMemo(() => neighboursOf(selectedId), [selectedId, neighboursOf]);

  const nodes = useMemo<ArtistFlowNode[]>(
    () =>
      artists.map((a) => ({
        id: a.id,
        type: 'artist',
        position: a.initialPos ?? { x: 0, y: 0 },
        draggable: false,
        connectable: false,
        selectable: false,
        ariaLabel: `${a.name}${a.isHomeBase ? ', home base' : ''}${a.id === nowId ? ', now playing' : ''}`,
        data: {
          artistId: a.id,
          dimmed: (neighbours ? !neighbours.has(a.id) : false) || (!matches(a) && !routeSteps.has(a.id)),
          routeStep: routeSteps.get(a.id) ?? null,
          routeLen: route?.nodeIds.length ?? 0,
          nearSelected: !!nearSelected?.has(a.id) && !route,
          hovered: hoverId === a.id,
        },
        zIndex: a.id === nowId ? 20 : routeSteps.has(a.id) || hoverId === a.id ? 10 : 1,
      })),
    [artists, neighbours, nearSelected, matches, routeSteps, route, hoverId, nowId],
  );

  // Which hop is playing (its pill gets an accent ring).
  const playingStep = current ? (current.routeStep ?? (route?.nodeIds.indexOf(current.artistId) ?? -1)) : -1;
  const playingHop = route && playingStep > 0 ? playingStep - 1 : -1;
  const routeKey = route?.id ?? '';

  // Route pills: one per hop, placed in order (the playing hop first) clear of stops, cluster names and each other.
  // A pill that can't find clear space is left out rather than drawn over something.
  const zq = Math.round(zoom * 50) / 50;
  const pills = useMemo(() => {
    const out = new Map<string, { x: number; y: number }>();
    const byId = atlas.byId;
    const obst = mapObstacles(artists, theme);
    const routeIds = new Set(route?.nodeIds ?? []);
    // every panel, in flow coordinates, so a pill never sits under the rail, card, dock, tray, zoom controls or top bar
    const vp = rf.getViewport();
    const m = 10;
    const panelBoxes: Box[] = [layout.left, layout.card, layout.dock, layout.tray, layout.zoom, layout.topBar]
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => ({ x0: (r.x - m - vp.x) / vp.zoom, y0: (r.y - m - vp.y) / vp.zoom, x1: (r.x + r.w + m - vp.x) / vp.zoom, y1: (r.y + r.h + m - vp.y) / vp.zoom }));
    const placeFor = (ids: string[], centredFor: (id: string) => boolean, scaleFor: (id: string) => number, nodeFilter: (id: string) => boolean, must: Set<string>) => {
      const boxes: Box[] = obst
        .filter((o) => o.kind === 'label' || nodeFilter(o.id ?? ''))
        .map((o) => obstacleBox(o, zq, dark, o.kind === 'node' && routeIds.has(o.id ?? '')));
      boxes.push(...panelBoxes);
      for (const eid of ids) {
        const b = bridges.find((x) => x.id === eid);
        if (!b) continue;
        const s = byId.get(b.source)?.initialPos, t = byId.get(b.target)?.initialPos;
        if (!s || !t) continue;
        const r = routeEdgeIndex.get(eid);
        const c = edgeCurve(eid, s.x, s.y, t.x, t.y, r?.reversed ?? false);
        const at = placePill(c, b.short ?? b.reason, scaleFor(eid), zq, dark, boxes, centredFor(eid));
        if (at.cost > 0 && !must.has(eid)) continue;
        out.set(eid, { x: at.x, y: at.y });
        boxes.push(at.box);
      }
    };
    if (route) {
      const order = route.edges.map((e, i) => ({ id: e.id, i })).sort((a, b) => (a.i === playingHop ? -1 : b.i === playingHop ? 1 : a.i - b.i));
      const must = new Set(playingHop >= 0 ? [route.edges[playingHop]?.id] : route.edges.length ? [route.edges[0].id] : []);
      placeFor(order.map((o) => o.id), () => false, () => routeMarkScale(zq), (id) => routeIds.has(id), must);
    }
    if (hoverId && zq >= HOVER_PILL_ZOOM) {
      const ids = bridges.filter((b) => (b.source === hoverId || b.target === hoverId) && !routeEdgeIndex.has(b.id)).map((b) => b.id);
      placeFor(ids, () => true, () => 1, (id) => !route || routeIds.has(id) || id === hoverId, new Set());
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atlas.byId, artists, theme, route, routeEdgeIndex, bridges, zq, dark, playingHop, hoverId, panQ, layout]);

  const edges = useMemo<BridgeFlowEdge[]>(
    () =>
      bridges.flatMap((b) => {
        const r = routeEdgeIndex.get(b.id);
        const touchesHover = !!hoverId && (b.source === hoverId || b.target === hoverId);
        const touchesSelected = !!selectedId && (b.source === selectedId || b.target === selectedId) && !route;
        let mode: 'route' | 'normal' | 'spot' | 'hidden';
        if (r) mode = 'route';
        else if (touchesHover || touchesSelected) mode = 'spot';
        else if (route || overview) mode = 'hidden';
        else mode = 'normal';
        // hidden bridges aren't mounted at all: with ~330 bridges this keeps overview and route mode light
        if (mode === 'hidden') return [];
        return [{
          id: b.id,
          source: b.source,
          target: b.target,
          type: 'bridge',
          selectable: false,
          focusable: false,
          zIndex: r ? 5 : 0,
          data: {
            short: b.short ?? b.reason,
            reason: b.reason,
            mode,
            dimmed: !!hoverId && !touchesHover && !r,
            routeIndex: r ? r.i : null,
            routeLen: route?.nodeIds.length ?? 0,
            reversed: r?.reversed ?? false,
            routeKey,
            pill: pills.get(b.id) ?? null,
            playing: !!r && r.i === playingHop,
          },
        }];
      }),
    [bridges, routeEdgeIndex, hoverId, selectedId, route, routeKey, overview, pills, playingHop],
  );


  /**
   * Fit a set of flow points into the free screen area (between every panel), leaving `mx`/`my` screen
   * pixels around them for names and pills. Done by hand rather than with fitView so the result only
   * depends on the layout model.
   */
  /** The user has panned or zoomed since the last overview fit (programmatic moves don't count). */
  const userMoved = useRef(false);
  const fitPoints = useCallback(
    (pts: { x: number; y: number }[], mx: number | { l: number; r: number }, myTop: number, myBottom: number, maxZoom: number, duration: number, minZoom = MIN_ZOOM, area?: Rect) => {
      if (!pts.length) return;
      const f = area ?? layout.free;
      const ml = typeof mx === 'number' ? mx : mx.l, mr = typeof mx === 'number' ? mx : mx.r;
      const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x));
      const y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
      const aw = Math.max(80, f.w - ml - mr), ah = Math.max(80, f.h - myTop - myBottom);
      const z = Math.max(minZoom, Math.min(maxZoom, aw / Math.max(1, x1 - x0), ah / Math.max(1, y1 - y0)));
      const cx = f.x + ml + aw / 2, cy = f.y + myTop + ah / 2;
      return rf.setViewport({ x: cx - ((x0 + x1) / 2) * z, y: cy - ((y0 + y1) / 2) * z, zoom: z }, { duration: motionMs(duration) });
    },
    [rf, layout.free],
  );
  const posOf = useCallback((ids?: string[]) => (ids ? ids.map((id) => atlas.byId.get(id)) : artists).flatMap((a) => (a?.initialPos ? [a.initialPos] : [])), [atlas.byId, artists]);
  const fitAll = useCallback(
    // the whole map is an overview (dots, portraits and territory names only), so the margins are only what keeps
    // it clear of the toolbar row, the legend and the zoom controls (the layout script assumes the same margins)
    // With the video tray showing, fit either above it or beside it, whichever leaves the map larger, rather than
    // giving up a whole column for it (desktop; on a phone the tray sits under the top bar and free already allows for it).
    (duration = 600) => {
      userMoved.current = false;
      const pts = posOf();
      const t = layout.tray, m = layout.mapFree;
      if (!t || layout.mode === 'phone' || !pts.length) return fitPoints(pts, FIT_MARGIN, FIT_MARGIN.t, FIT_MARGIN.b, 1.1, duration, FIT_ALL_MIN_ZOOM);
      const gap = 10;
      const above: Rect = { x: m.x, y: m.y, w: m.w, h: Math.max(80, t.y - gap - m.y + FIT_MARGIN.b) };
      const beside: Rect = { x: Math.max(m.x, t.x + t.w + gap - FIT_MARGIN.l), y: m.y, w: m.x + m.w - Math.max(m.x, t.x + t.w + gap - FIT_MARGIN.l), h: m.h };
      const zoomIn = (a: Rect) => {
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        const aw = a.w - FIT_MARGIN.l - FIT_MARGIN.r, ah = a.h - FIT_MARGIN.t - FIT_MARGIN.b;
        return Math.min(aw / Math.max(1, Math.max(...xs) - Math.min(...xs)), ah / Math.max(1, Math.max(...ys) - Math.min(...ys)));
      };
      const best = zoomIn(above) >= zoomIn(beside) ? above : beside;
      return fitPoints(pts, FIT_MARGIN, FIT_MARGIN.t, FIT_MARGIN.b, 1.1, duration, FIT_ALL_MIN_ZOOM, best);
    },
    [fitPoints, posOf, layout.tray, layout.mapFree, layout.mode],
  );
  // the tray appearing or going: re-frame the overview, unless the user has moved the map themselves since the last fit
  const trayKey = layout.tray ? `${layout.tray.x},${layout.tray.y}` : '';
  const prevTray = useRef(trayKey);
  useEffect(() => {
    if (prevTray.current === trayKey) return;
    prevTray.current = trayKey;
    if (!route && !userMoved.current) void fitAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trayKey]);
  /**
   * Route fit (A2): every stop, with its own name label, lands inside the free area and left of the zoom
   * controls. Each stop's extent is measured from the DOM, turned into a zoom-independent size, and the
   * largest zoom that still fits everything is found by bisection (labels grow as you zoom out, so a
   * single fixed margin cut long names like "Stan Getz & João Gilberto" short).
   */
  const fitRoute = useCallback(() => {
    if (!route) return fitAll();
    const labelK = (z: number) => z * (dark ? darkLabelScale(z) : lightRouteStopScale(z));
    const k0 = labelK(rf.getZoom());
    const items = route.nodeIds.flatMap((id) => {
      const a = atlas.byId.get(id);
      if (!a?.initialPos) return [];
      // fallback when the node isn't in the DOM yet: a guess from the name length (sizes at labelK = 1)
      let e = { l: a.name.length * 4.6 + 34, r: a.name.length * 4.6 + 34, t: 60, b: 85 };
      const el = document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
      if (el) {
        const nr = el.getBoundingClientRect();
        const cx = nr.left + nr.width / 2, cy = nr.top + nr.height / 2;
        const rs = [nr, ...[...el.querySelectorAll('*')].map((x) => x.getBoundingClientRect())].filter((r) => r.width > 0 && r.height > 0);
        e = {
          l: (cx - Math.min(...rs.map((r) => r.left))) / k0,
          r: (Math.max(...rs.map((r) => r.right)) - cx) / k0,
          t: (cy - Math.min(...rs.map((r) => r.top))) / k0,
          b: (Math.max(...rs.map((r) => r.bottom)) - cy) / k0,
        };
      }
      return [{ p: a.initialPos, e }];
    });
    if (!items.length) return;
    const f = layout.free;
    const pad = dark ? 22 : 26; // breathing room for badges and the hop pills near the edge
    // keep clear of the zoom column in the bottom-right corner
    const zoomCut = Math.max(0, right(f) - layout.zoom.x + 10);
    const W = f.w - zoomCut, H = f.h;
    const span = (z: number) => {
      const k = labelK(z);
      const xs0 = Math.min(...items.map((i) => i.p.x * z - i.e.l * k)) - pad;
      const xs1 = Math.max(...items.map((i) => i.p.x * z + i.e.r * k)) + pad;
      const ys0 = Math.min(...items.map((i) => i.p.y * z - i.e.t * k)) - pad;
      const ys1 = Math.max(...items.map((i) => i.p.y * z + i.e.b * k)) + pad;
      return { xs0, xs1, ys0, ys1 };
    };
    const fits = (z: number) => { const s = span(z); return s.xs1 - s.xs0 <= W && s.ys1 - s.ys0 <= H; };
    let lo = MIN_ZOOM, hi = 1.05; // the 200-artist map is wide: Wild routes can need zooms below 0.2
    if (fits(hi)) lo = hi;
    else for (let n = 0; n < 24; n++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
    const s = span(lo);
    const x = f.x + (W - (s.xs1 - s.xs0)) / 2 - s.xs0;
    const y = f.y + (H - (s.ys1 - s.ys0)) / 2 - s.ys0;
    return rf.setViewport({ x, y, zoom: lo }, { duration: motionMs(700) });
  }, [route, fitAll, rf, atlas.byId, layout.free, layout.zoom, dark]);

  /** Route fit plus one correction pass once the camera has settled, when every stop is drawn at its final size. */
  const settleTimer = useRef(0);
  const fitRouteSettled = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    const r = fitRoute();
    settleTimer.current = window.setTimeout(() => {
      const f = layout.free;
      const zr = layout.zoom;
      const out = (route?.nodeIds ?? []).some((id) => {
        const el = document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
        if (!el) return false;
        const rs = [el, ...el.querySelectorAll('*')].map((x) => x.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
        const x0 = Math.min(...rs.map((b) => b.left)), x1 = Math.max(...rs.map((b) => b.right));
        const y0 = Math.min(...rs.map((b) => b.top)), y1 = Math.max(...rs.map((b) => b.bottom));
        const underZoom = x1 > zr.x && y1 > zr.y;
        return x0 < f.x || y0 < f.y || x1 > f.x + f.w || y1 > f.y + f.h || underZoom;
      });
      if (out) void fitRoute();
    }, 760);
    return r;
  }, [fitRoute, route, layout.free, layout.zoom]);
  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  // fit on route change / explicit requests
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void (route ? fitRouteSettled() : fitAll());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitTick]);

  // a panel opening or closing changes the free area: keep the route (or the whole map) in view
  const prevInsets = useRef(insets);
  useEffect(() => {
    const p = prevInsets.current;
    prevInsets.current = insets;
    if (p.left === insets.left && p.right === insets.right && p.top === insets.top && p.bottom === insets.bottom) return;
    if (route) void fitRouteSettled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insets]);

  // window resize: refit so nothing ends up under a panel
  useEffect(() => {
    let t = 0;
    const on = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => void (route ? fitRouteSettled() : fitAll(0)), 150);
    };
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('resize', on);
      window.clearTimeout(t);
    };
  }, [route, fitRouteSettled, fitAll]);

  useEffect(() => {
    if (!focusTick) return;
    const a = atlas.byId.get(focusTick.id);
    if (!a?.initialPos) return;
    // A stop on the current route: keep the whole route framed rather than zooming onto one stop.
    if (route?.nodeIds.includes(a.id)) return void fitRouteSettled();
    const z = Math.max(rf.getZoom(), 0.85);
    const f = layout.free;
    void rf.setViewport({ x: f.x + f.w / 2 - a.initialPos.x * z, y: f.y + f.h / 2 - a.initialPos.y * z, zoom: z }, { duration: motionMs(600) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  // Overview hover: point at a territory to see its names, or at a bundle to see how many bridges it carries and why.
  const shapes = useMemo(() => clusterShapes(artists, theme), [artists, theme]);
  const bundles = useMemo(() => bundlesFor(artists, bridges, theme), [artists, bridges, theme]);
  const onMove = (e: React.MouseEvent) => {
    if (!overview) {
      if (hoverCluster) setHoverCluster(null);
      if (hoverBundle) setHoverBundle(null);
      return;
    }
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const c = clusterAt(shapes, p.x, p.y);
    if (c !== hoverCluster) setHoverCluster(c);
    let best: { key: string; d: number } | null = null;
    for (const b of bundles) {
      if (!visibleBundle(b, selectedId ? null : c)) continue;
      const d = bundleDistance(b, p.x, p.y);
      if (d * zoom < 9 && (!best || d < best.d)) best = { key: b.key, d };
    }
    if (best && !(e.target as HTMLElement).closest('.react-flow__node')) setHoverBundle({ key: best.key, x: e.clientX, y: e.clientY });
    else if (hoverBundle) setHoverBundle(null);
  };
  const bundleInfo = hoverBundle ? bundles.find((b) => b.key === hoverBundle.key) : null;
  const label = (id: string) => CLUSTERS.find((c) => c.id === id)?.[dark ? 'label' : 'lightLabel'] ?? id;

  return (
    <div
      className="absolute inset-0"
      role="region"
      aria-label="Music mindmap"
      onMouseMove={onMove}
      onMouseLeave={() => {
        setHoverCluster(null);
        setHoverBundle(null);
      }}
      // Map content never draws over the top bar: fade the canvas out underneath it.
      style={{
        isolation: 'isolate',
        zIndex: 0,
        WebkitMaskImage: `linear-gradient(to bottom, transparent 0, transparent ${layout.topBar.y + layout.topBar.h - 6}px, #000 ${layout.topBar.y + layout.topBar.h + 14}px)`,
        maskImage: `linear-gradient(to bottom, transparent 0, transparent ${layout.topBar.y + layout.topBar.h - 6}px, #000 ${layout.topBar.y + layout.topBar.h + 14}px)`,
      }}
    >
      <ReactFlow<ArtistFlowNode, BridgeFlowEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodeOrigin={nodeOrigin}
        forceColorMode={theme}
        onInit={() => void (route ? fitRouteSettled() : fitAll(0))}
        onMoveStart={(e) => { if (e) userMoved.current = true; }}
        minZoom={MIN_ZOOM}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        edgesFocusable={false}
        zoomOnDoubleClick={false}
        onNodeClick={(_, n) => select(n.id)}
        onNodeMouseEnter={(_, n) => setHoverId(n.id)}
        onNodeMouseLeave={() => setHoverId(null)}
        onPaneClick={(e) => {
          setHoverId(null);
          // Overview: clicking inside a territory zooms into it, where names and bridges show.
          if (!overview || selectedId) return;
          const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
          const c = clusterAt(shapes, p.x, p.y);
          // at least the zoom where names show; big territories then pan rather than fit whole
          if (c) void fitPoints(artists.filter((a) => clusterOf(a) === c).flatMap((a) => (a.initialPos ? [a.initialPos] : [])), dark ? 90 : 130, 70, dark ? 90 : 60, 0.9, 650, OVERVIEW_ZOOM + 0.04);
        }}
        onlyRenderVisibleElements={false}
        proOptions={{ hideAttribution: false }}
      >
        <ClusterBackdrop hoverBundle={hoverBundle?.key ?? null} />
      </ReactFlow>
      {bundleInfo && hoverBundle && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-40 max-w-[300px] rounded-xl px-3 py-2"
          style={{ left: hoverBundle.x + 14, top: hoverBundle.y + 14, background: 'var(--panel)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }}
        >
          <div className="text-[14px]" style={{ fontWeight: 600 }}>{label(bundleInfo.a)} ↔ {label(bundleInfo.b)}</div>
          <div className="text-[12.5px] text-ink-2">
            {bundleInfo.count} bridge{bundleInfo.count > 1 ? 's' : ''} · {bundleInfo.shorts.join(', ')}
          </div>
        </div>
      )}
      <NowPlayingPointer />
      {overview && !layout.left && !layout.tray && layout.mode !== 'phone' && <Legend />}
      <MapControls onFit={() => void fitAll()} onRecenter={() => void (route ? fitRouteSettled() : fitAll())} />
    </div>
  );
}

function Legend() {
  const { theme } = useAtlas();
  const layout = useLayout();
  const dark = theme === 'dark';
  const item = 'flex items-center gap-1.5';
  return (
    <div
      className="absolute z-20 flex items-center gap-3.5 rounded-full px-3.5 py-1.5 text-[12px] text-ink-2"
      style={{ left: 24, bottom: layout.insets.bottom + 14, background: dark ? 'color-mix(in srgb, var(--panel) 80%, transparent)' : 'var(--panel)', border: '1px solid var(--border)' }}
      aria-label="Map key"
    >
      <span className={item}><span className="h-3 w-3 rounded-full" style={{ boxShadow: `inset 0 0 0 2px var(--accent)` }} />Home base</span>
      <span className={item}><span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--text-2)' }} />Not heard</span>
      <span className={item}><span className="h-2.5 w-2.5 rounded-full" style={{ boxShadow: 'inset 0 0 0 1.5px var(--text-2)' }} />Heard</span>
      <span className={item}><span className="h-[3px] w-4 rounded-full" style={{ background: 'var(--edge-strong)' }} />Bridges</span>
    </div>
  );
}

function MapControls({ onFit, onRecenter }: { onFit: () => void; onRecenter: () => void }) {
  const rf = useReactFlow();
  const { theme, route } = useAtlas();
  const layout = useLayout();
  const z = layout.zoom;
  const btn = 'grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:text-ink transition-colors focus-square';
  return (
    <div
      className="absolute z-20 flex flex-col gap-1 p-1"
      data-zoom-controls
      style={{
        left: z.x,
        top: z.y,
        borderRadius: 999,
        background: theme === 'dark' ? 'color-mix(in srgb, var(--panel) 85%, transparent)' : 'var(--panel)',
        border: '1px solid var(--border)',
        boxShadow: theme === 'light' ? 'var(--shadow)' : undefined,
      }}
    >
      <button className={btn} aria-label="Zoom in" title="Zoom in" onClick={() => void rf.zoomIn({ duration: motionMs(250) })}><Plus size={16} /></button>
      <button className={btn} aria-label="Zoom out" title="Zoom out" onClick={() => void rf.zoomOut({ duration: motionMs(250) })}><Minus size={16} /></button>
      <button className={btn} aria-label="Fit whole map" title="Fit whole map" onClick={onFit}><Maximize2 size={15} /></button>
      <button className={btn} aria-label={route ? 'Recenter on route' : 'Recenter'} title={route ? 'Recenter on route' : 'Recenter'} onClick={onRecenter}><LocateFixed size={15} /></button>
    </div>
  );
}

/** Camera moves jump instead of gliding when the system asks for reduced motion. */
/**
 * "Now playing: <artist>" chip at the edge of the free map area when the playing artist is off-screen, pointing
 * towards it; clicking pans (and zooms in a little) to it. It never moves the camera on its own. Only this small
 * component follows the viewport, so panning doesn't re-render the canvas.
 */
const transformSel = (s: { transform: [number, number, number] }) => s.transform;
function NowPlayingPointer() {
  const now = useNowPlaying();
  const { byId, theme } = useAtlas();
  const layout = useLayout();
  const rf = useReactFlow();
  const [tx, ty, z] = useViewportStore(transformSel);
  const a = now.id ? byId.get(now.id) : undefined;
  if (!a?.initialPos) return null;
  const f = layout.free;
  const sx = a.initialPos.x * z + tx, sy = a.initialPos.y * z + ty;
  const m = 16;
  if (sx >= f.x + m && sx <= f.x + f.w - m && sy >= f.y + m && sy <= f.y + f.h - m) return null;
  // place the chip on the free area's edge, on the line from its centre towards the artist
  const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
  const dx = sx - cx, dy = sy - cy;
  const k = Math.min(Math.abs((f.w / 2 - 90) / (dx || 1e-6)), Math.abs((f.h / 2 - 28) / (dy || 1e-6)));
  const px = cx + dx * Math.min(1, k), py = cy + dy * Math.min(1, k);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const go = () => {
    const zz = Math.max(rf.getZoom(), OVERVIEW_ZOOM + 0.12); // past overview, so the full node (portrait, name) shows
    void rf.setViewport({ x: cx - a.initialPos!.x * zz, y: cy - a.initialPos!.y * zz, zoom: zz }, { duration: motionMs(600) });
  };
  return (
    <button
      data-now-playing-pointer
      onClick={go}
      aria-label={`Now playing: ${a.name}. Show on the map`}
      title={`Show ${a.name} on the map`}
      className="absolute z-20 flex h-9 items-center gap-2 whitespace-nowrap rounded-full pl-2.5 pr-3.5 text-[13px]"
      style={{ left: px, top: py, transform: 'translate(-50%, -50%)', background: 'var(--dock-bg)', color: 'var(--dock-text)', border: '1.5px solid var(--np-ring)', boxShadow: theme === 'dark' ? '0 8px 22px rgba(0,0,0,.45)' : '0 8px 22px rgba(26,43,35,.22)' }}
    >
      <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full" style={{ background: 'var(--np-ring)', color: 'var(--dock-bg)', transform: `rotate(${angle}deg)`, fontSize: 11 }}>➜</span>
      <span>Now playing: <b style={{ fontWeight: 600 }}>{a.name}</b></span>
    </button>
  );
}

const motionMs = (ms: number) => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);

export function MindmapCanvas() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}
