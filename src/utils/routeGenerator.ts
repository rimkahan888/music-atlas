import { clusterOf } from '../data/seedGraph.ts';
import type { ArtistNode, BridgeEdge, DiscoveryRoute, Wander } from '../types/music.ts';

export interface RouteOptions {
  startId: string;
  length: number; // number of stops, 3–6
  wander: Wander;
  preferUnexplored: boolean;
  heard: ReadonlySet<string>;
  rand?: () => number; // injectable for tests
  /** Optional ids to avoid repeating exactly (reroll). */
  avoidSignature?: string;
}

export interface RouteResult {
  route: DiscoveryRoute;
  complete: boolean; // false if a route of the asked length did not exist
}

// one rule everywhere: a home base belongs to the territory it leads into (see clusterOf)
const realCluster = (a: ArtistNode): string => clusterOf(a);

export function buildAdjacency(edges: BridgeEdge[]) {
  const adj = new Map<string, { to: string; edge: BridgeEdge }[]>();
  for (const e of edges) {
    if (!adj.has(e.source)) adj.set(e.source, []);
    if (!adj.has(e.target)) adj.set(e.target, []);
    adj.get(e.source)!.push({ to: e.target, edge: e });
    adj.get(e.target)!.push({ to: e.source, edge: e });
  }
  return adj;
}

/** Weight of stepping along `edge` to `next`, given the clusters already visited. */
function weight(
  wander: Wander,
  edge: BridgeEdge,
  current: ArtistNode,
  next: ArtistNode,
  visitedClusters: Set<string>,
  clusterChanges: number,
  opts: RouteOptions,
): number {
  const sameCluster = realCluster(current) === realCluster(next);
  const newCluster = !visitedClusters.has(realCluster(next));
  let w = 1;
  if (wander === 'close') {
    // stay inside the territory you started in; only leave it when there is no way on
    if (sameCluster) w = edge.distance === 1 ? 6 : edge.distance === 2 ? 2 : 0.5;
    else w = 0.02;
  } else if (wander === 'balanced') {
    // aim for 1–2 territory changes over the whole route
    if (!sameCluster) w = clusterChanges < 2 ? 3 : 0.4;
    else w = clusterChanges < 1 ? 1.5 : 2.5;
    if (edge.distance === 3) w *= 0.5;
  } else {
    // cross as many territories as the route allows, favouring bold bridges
    w = edge.distance === 1 ? 0.6 : edge.distance === 2 ? 3 : 5;
    if (newCluster) w *= 8;
    else if (sameCluster) w *= 0.15;
    else w *= 0.4; // back into a territory already visited
  }
  if (opts.preferUnexplored && opts.heard.has(next.id)) w *= 0.08;
  return w;
}

function pickWeighted<T>(items: { item: T; w: number }[], rand: () => number): T[] {
  // Weighted shuffle (Efraimidis–Spirakis) so backtracking tries every option once.
  return items
    .map(({ item, w }) => ({ item, k: Math.pow(Math.max(rand(), 1e-9), 1 / Math.max(w, 1e-6)) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.item);
}

export function generateRoute(artists: ArtistNode[], edges: BridgeEdge[], opts: RouteOptions): RouteResult {
  const rand = opts.rand ?? Math.random;
  const length = Math.max(3, Math.min(6, Math.round(opts.length)));
  const byId = new Map(artists.map((a) => [a.id, a]));
  const adj = buildAdjacency(edges.filter((e) => byId.has(e.source) && byId.has(e.target)));
  const start = byId.get(opts.startId);
  if (!start) throw new Error(`Unknown start ${opts.startId}`);

  let best: { ids: string[]; edges: BridgeEdge[] } = { ids: [start.id], edges: [] };
  let budget = 4000; // node expansions; keeps worst case bounded

  const walk = (ids: string[], used: BridgeEdge[], clusters: Set<string>, changes: number): boolean => {
    if (ids.length > best.ids.length) best = { ids: [...ids], edges: [...used] };
    if (ids.length === length) {
      if (opts.avoidSignature && ids.join('>') === opts.avoidSignature) return false;
      best = { ids: [...ids], edges: [...used] };
      return true;
    }
    if (--budget <= 0) return false;
    const current = byId.get(ids[ids.length - 1])!;
    const options = (adj.get(current.id) ?? [])
      .filter((o) => !ids.includes(o.to))
      .map((o) => {
        const next = byId.get(o.to)!;
        return { item: o, w: weight(opts.wander, o.edge, current, next, clusters, changes, opts) };
      });
    for (const o of pickWeighted(options, rand)) {
      const next = byId.get(o.to)!;
      const changed = realCluster(next) !== realCluster(current) ? 1 : 0;
      const nextClusters = new Set(clusters).add(realCluster(next));
      if (walk([...ids, o.to], [...used, o.edge], nextClusters, changes + changed)) return true;
    }
    return false;
  };

  const complete = walk([start.id], [], new Set([realCluster(start)]), 0);
  const stops = best.ids.map((id) => byId.get(id)!);
  return {
    complete: complete && best.ids.length === length,
    route: {
      id: `route-${Date.now().toString(36)}-${Math.floor(rand() * 1e6).toString(36)}`,
      name: routeName(stops),
      nodeIds: best.ids,
      edges: best.edges,
      createdAt: Date.now(),
    },
  };
}

export function pickSurpriseStart(artists: ArtistNode[], rand: () => number = Math.random): string {
  return artists[Math.floor(rand() * artists.length)].id;
}

/** Deterministic PRNG for tests. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MOOD_WORD: Record<string, string[]> = {
  sunny: ['Sunlit', 'Golden', 'Summer'],
  'late-night': ['Midnight', 'After-hours', 'Night-bus'],
  jazzy: ['Smoky', 'Blue-note', 'Velvet'],
  instrumental: ['Wordless', 'Slow-motion', 'Instrumental'],
  upbeat: ['Uptempo', 'Bright', 'Dancefloor'],
  cozy: ['Sunday', 'Fireside', 'Rainy-day'],
  dreamy: ['Daydream', 'Hazy', 'Moonlit'],
  nostalgic: ['Rewind', 'Polaroid', 'Old-radio'],
};
const NOUNS = ['drift', 'detour', 'wander', 'loop', 'ramble', 'crossing', 'stroll', 'getaway'];

/** A short, readable name for a route, e.g. "Sunday drift", from the moods its stops share. */
export function routeName(stops: ArtistNode[]): string {
  const count = new Map<string, number>();
  for (const a of stops) for (const m of a.moods) count.set(m, (count.get(m) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'dreamy';
  let h = 0;
  for (const a of stops) for (let i = 0; i < a.id.length; i++) h = (h * 31 + a.id.charCodeAt(i)) | 0;
  h = Math.abs(h);
  const words = MOOD_WORD[top] ?? MOOD_WORD.dreamy;
  return `${words[h % words.length]} ${NOUNS[(h >> 3) % NOUNS.length]}`;
}
