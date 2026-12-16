import { clusterOf } from '../data/seedGraph.ts';
// Local discovery logic for round 3: the mood compass layout and spots, radio picks, and "For you".
// Pure functions over the atlas data, so they can be tested without a browser.
import type { ArtistNode, BridgeEdge, HistoryItem, Wander } from '../types/music.ts';
import { isArtist } from './artists.ts';
import { buildAdjacency } from './routeGenerator.ts';

// one rule everywhere: a home base belongs to the territory it leads into (see clusterOf)
const realCluster = (a: ArtistNode): string => clusterOf(a);

// ── Mood compass ───────────────────────────────────────────────────────────

/** Normalised compass position: x = energy (0 calm → 1 energetic), y = 0 bright (top) → 1 moody (bottom). */
export interface CompassPoint { x: number; y: number }

/**
 * Compass axes. Energy and lightness are whole numbers 1–5 and most artists sit in the middle cells, so each
 * column and row gets room in proportion to how many artists it holds (order and direction are kept; nobody
 * moves past a neighbouring level). Returns the cell edges in normalised units and a map from levels to units.
 */
export function compassAxes(artists: ArtistNode[]) {
  const col = [0, 0, 0, 0, 0], row = [0, 0, 0, 0, 0];
  for (const a of artists) { col[a.energy - 1]++; row[a.lightness - 1]++; }
  const edges = (counts: number[]) => {
    const w = counts.map((n) => Math.max(5, Math.pow(n, 0.75)));
    const sum = w.reduce((s, x) => s + x, 0);
    const e = [0];
    for (const x of w) e.push(e[e.length - 1] + x / sum);
    return e;
  };
  const ex = edges(col); // x: energy 1 at the left
  const ly = edges(row).map((v) => 1 - v); // y: lightness 1 at the bottom, 5 at the top
  /** Continuous level (1–5, fractions allowed) → normalised position. */
  const at = (e: number[], level: number) => {
    const i = Math.min(4, Math.max(0, Math.floor(level - 0.5)));
    const f = Math.min(1, Math.max(0, level - 0.5 - i));
    return e[i] + (e[i + 1] - e[i]) * f;
  };
  return { ex, ly, x: (energy: number) => at(ex, energy), y: (lightness: number) => at(ly, lightness) };
}

/**
 * Every artist gets a fixed spot on the compass. Artists that share a cell are spread over an ellipse filling
 * that cell (sunflower order, grouped by territory, then id). No randomness: the same atlas gives the same picture.
 */
export function compassLayout(artists: ArtistNode[]): Map<string, CompassPoint> {
  const ax = compassAxes(artists);
  const cells = new Map<string, ArtistNode[]>();
  for (const a of artists) {
    const k = `${a.energy}:${a.lightness}`;
    cells.set(k, [...(cells.get(k) ?? []), a]);
  }
  const out = new Map<string, CompassPoint>();
  for (const [k, list] of cells) {
    const [e, l] = k.split(':').map(Number);
    const x0 = ax.ex[e - 1], x1 = ax.ex[e], y0 = ax.ly[l], y1 = ax.ly[l - 1];
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) * 0.42, ry = (y1 - y0) * 0.4;
    list.sort((p, q) => realCluster(p).localeCompare(realCluster(q)) || p.id.localeCompare(q.id));
    const n = list.length;
    list.forEach((a, i) => {
      const r = n === 1 ? 0 : Math.sqrt((i + 0.5) / n);
      const th = i * 2.39996323;
      out.set(a.id, { x: cx + Math.cos(th) * r * rx, y: cy + Math.sin(th) * r * ry });
    });
  }
  return out;
}

/** A spot on the compass: centre in normalised units, radius as a fraction of the plot width. */
export interface Spot { x: number; y: number; r: number }

/** One-tap spots for common moments, placed by energy / lightness level. */
export function spotPresets(artists: ArtistNode[]): { id: string; label: string; spot: Spot }[] {
  const ax = compassAxes(artists);
  const at = (e: number, l: number, r: number) => ({ x: ax.x(e), y: ax.y(l), r });
  return [
    { id: 'sunday', label: 'Sunday morning', spot: at(1.9, 4.4, 0.1) },
    { id: 'desk', label: 'Late-night desk', spot: at(2.1, 2.7, 0.1) },
    { id: 'cooking', label: 'Cooking', spot: at(3.2, 3.9, 0.09) },
    { id: 'windows', label: 'Windows down', spot: at(4.2, 4.3, 0.1) },
  ];
}

/**
 * The spot is a circle on a reference plot of this width : height ratio (the desktop compass). On other plots it is
 * drawn as an ellipse, so a preset picks the same artists on a phone as on a laptop.
 */
export const SPOT_ASPECT = 1.75;

/** Is a compass point inside the spot? (Independent of the plot's size.) */
export function inSpot(p: CompassPoint, s: Spot, _aspect?: number) {
  const dx = (p.x - s.x) * SPOT_ASPECT, dy = p.y - s.y;
  return Math.hypot(dx, dy) <= s.r * SPOT_ASPECT;
}

/** A plain name for where the spot sits ("Calm and bright", "Lively and moody", …). */
export function spotName(s: Spot): string {
  const e = s.x < 0.38 ? 'Calm' : s.x > 0.64 ? 'Lively' : 'Easy';
  const l = s.y < 0.38 ? 'bright' : s.y > 0.64 ? 'moody' : 'mellow';
  return `${e} and ${l}`;
}

// ── Radio ──────────────────────────────────────────────────────────────────

export interface RadioPickInput {
  artists: ArtistNode[];
  bridges: BridgeEdge[];
  /** Artists this radio draws from (a spot, a territory, or everyone for "Start radio from …"). */
  pool: string[];
  /** Played so far this cycle, oldest first (the current artist last). */
  played: string[];
  /** Already queued in "Up next" (never picked twice). */
  queued: string[];
  wander: Wander;
  rand?: () => number;
}

/**
 * The next radio artist: a bridge neighbour of the latest artist when one fits, weighted by the wander setting,
 * otherwise anyone left in the pool. Nobody repeats until the whole pool has played; then the cycle starts over
 * (still skipping the last few, so a song never comes straight back).
 */
export function nextRadioArtist(o: RadioPickInput): string | null {
  const rand = o.rand ?? Math.random;
  const byId = new Map(o.artists.map((a) => [a.id, a]));
  const poolSet = new Set(o.pool.filter((id) => byId.has(id)));
  if (!poolSet.size) return null;
  const queued = new Set(o.queued);
  let played = new Set(o.played);
  let left = [...poolSet].filter((id) => !played.has(id) && !queued.has(id));
  if (!left.length) {
    // pool used up: start a new cycle, avoiding the most recent few
    played = new Set(o.played.slice(-Math.min(4, Math.max(0, poolSet.size - 1))));
    left = [...poolSet].filter((id) => !played.has(id) && !queued.has(id));
    if (!left.length) return null;
  }
  const lastId = [...o.queued].reverse()[0] ?? o.played[o.played.length - 1];
  const last = lastId ? byId.get(lastId) : undefined;
  const leftSet = new Set(left);
  if (last) {
    const adj = buildAdjacency(o.bridges);
    const options = (adj.get(last.id) ?? []).filter((x) => leftSet.has(x.to)).map((x) => {
      const next = byId.get(x.to)!;
      const same = realCluster(next) === realCluster(last);
      let w = 1;
      if (o.wander === 'close') w = same ? 6 : 0.3;
      else if (o.wander === 'balanced') w = same ? 2 : 1.5;
      else w = same ? 0.4 : 4;
      w *= x.edge.distance === 1 ? 1.4 : x.edge.distance === 2 ? 1 : o.wander === 'wild' ? 1.6 : 0.6;
      return { id: x.to, w };
    });
    if (options.length) {
      const total = options.reduce((s, x) => s + x.w, 0);
      let r = rand() * total;
      for (const x of options) if ((r -= x.w) <= 0) return x.id;
      return options[options.length - 1].id;
    }
    // no bridge into what's left: prefer the latest artist's territory when staying close, else anywhere in the pool
    if (o.wander === 'close') {
      const near = left.filter((id) => realCluster(byId.get(id)!) === realCluster(last));
      if (near.length) return near[Math.floor(rand() * near.length)];
    }
  }
  return left[Math.floor(rand() * left.length)];
}

// ── For you ────────────────────────────────────────────────────────────────

export interface ForYouPick {
  id: string;
  /** Plain reason, e.g. "Because you favourited Laufey". */
  reason: string;
  /** The bridge phrase from the source artist, e.g. "vocal jazz → Brazilian lilt". */
  phrase: string;
  /** This pick opens a territory you haven't heard anything from yet. */
  opensTerritory: boolean;
  from: string;
}

export interface ForYouInput {
  artists: ArtistNode[];
  bridges: BridgeEdge[];
  favorites: string[];
  history: HistoryItem[];
  heard: string[];
  /** Used when there are no favourites or plays yet. */
  fallbackSources: string[];
  territoryLabel: (cluster: string) => string;
}

/**
 * Three next artists from what you favourited and played: scored by bridge distance (one or two hops) plus shared
 * moods, never something already heard. One of the three always opens a territory you haven't visited while any remain.
 */
export function forYou(o: ForYouInput): ForYouPick[] {
  const byId = new Map(o.artists.map((a) => [a.id, a]));
  const heard = new Set(o.heard);
  const plays = new Map<string, number>();
  for (const h of o.history) plays.set(h.artistId, (plays.get(h.artistId) ?? 0) + 1);
  // sources, strongest first: favourites, then the most played
  const sources: { id: string; why: string; w: number }[] = [];
  for (const id of o.favorites) if (byId.has(id)) sources.push({ id, why: `Because you favourited ${byId.get(id)!.name}`, w: 3 });
  for (const [id, n] of [...plays].sort((a, b) => b[1] - a[1]).slice(0, 8))
    if (byId.has(id) && !o.favorites.includes(id))
      sources.push({ id, why: n > 1 ? `You played ${n} ${byId.get(id)!.name} tracks` : `Because you played ${byId.get(id)!.name}`, w: 1 + Math.min(n, 4) * 0.5 });
  if (!sources.length) for (const id of o.fallbackSources) if (byId.has(id)) sources.push({ id, why: `Close to your home base ${byId.get(id)!.name}`, w: 1 });

  const adj = buildAdjacency(o.bridges.filter((b) => byId.has(b.source) && byId.has(b.target)));
  const visited = new Set([...heard].map((id) => byId.get(id)).filter((a) => a && isArtist(a)).map((a) => realCluster(a!)));
  const score = new Map<string, { s: number; from: string; why: string; phrase: string }>();
  for (const src of sources) {
    const a = byId.get(src.id)!;
    for (const x of adj.get(src.id) ?? []) {
      const add = (to: string, hops: number, phrase: string) => {
        if (heard.has(to) || to === src.id || o.favorites.includes(to)) return;
        const b = byId.get(to)!;
        if (!isArtist(b)) return;
        const shared = b.moods.filter((m) => a.moods.includes(m)).length;
        const s = src.w * (hops === 1 ? 1 : 0.4) * (x.edge.distance === 3 ? 0.7 : 1) + shared * 0.25;
        const cur = score.get(to);
        if (!cur || cur.s < s) score.set(to, { s: (cur?.s ?? 0) * 0.3 + s, from: src.id, why: src.why, phrase });
        else cur.s += s * 0.3;
      };
      const phrase1 = x.edge.short ?? x.edge.reason;
      add(x.to, 1, phrase1);
      for (const y of adj.get(x.to) ?? []) add(y.to, 2, y.edge.short ?? phrase1);
    }
  }
  const ranked = [...score.entries()].sort((p, q) => q[1].s - p[1].s || p[0].localeCompare(q[0]));
  const picks: ForYouPick[] = [];
  const taken = new Set<string>();
  const territoryTaken = new Set<string>();
  const push = (id: string, v: { from: string; why: string; phrase: string }, opens: boolean, why?: string) => {
    picks.push({ id, reason: why ?? v.why, phrase: v.phrase, opensTerritory: opens, from: v.from });
    taken.add(id);
    territoryTaken.add(realCluster(byId.get(id)!));
  };
  // the territory opener first, so it is always there
  const unvisitedLeft = new Set(o.artists.filter(isArtist).map(realCluster).filter((c) => !visited.has(c)));
  if (unvisitedLeft.size) {
    const opener = ranked.find(([id]) => !visited.has(realCluster(byId.get(id)!)));
    if (opener) push(opener[0], opener[1], true, `Opens a new territory: ${o.territoryLabel(realCluster(byId.get(opener[0])!))}`);
    else {
      // nothing scored there yet: walk out from the sources to the nearest unheard artist in an unvisited territory
      const start = sources.map((s) => s.id);
      const seen = new Set(start);
      const q: { id: string; from: string; phrase: string }[] = start.map((id) => ({ id, from: id, phrase: '' }));
      while (q.length) {
        const cur = q.shift()!;
        const ca = byId.get(cur.id)!;
        if (!heard.has(cur.id) && !visited.has(realCluster(ca)) && !start.includes(cur.id)) {
          const src = sources.find((s) => s.id === cur.from)!;
          push(cur.id, { from: cur.from, why: src.why, phrase: cur.phrase }, true, `Opens a new territory: ${o.territoryLabel(realCluster(ca))}`);
          break;
        }
        for (const x of adj.get(cur.id) ?? []) if (!seen.has(x.to)) { seen.add(x.to); q.push({ id: x.to, from: cur.from, phrase: cur.phrase || (x.edge.short ?? x.edge.reason) }); }
      }
    }
  }
  // then the best of the rest, one per territory where possible
  for (const [id, v] of ranked) {
    if (picks.length >= 3) break;
    if (taken.has(id) || territoryTaken.has(realCluster(byId.get(id)!))) continue;
    push(id, v, false);
  }
  for (const [id, v] of ranked) {
    if (picks.length >= 3) break;
    if (!taken.has(id)) push(id, v, false);
  }
  // keep the opener in the last slot, as in the design
  return [...picks.filter((p) => !p.opensTerritory), ...picks.filter((p) => p.opensTerritory)].slice(0, 3);
}

// ── Passport ───────────────────────────────────────────────────────────────

/** Share of a territory heard that earns its "Local" badge. */
export const LOCAL_SHARE = 0.6;
