// Dev-only graph sanity check: ids, degree, connectivity, cluster bridges, spacing, tracks.
//   npm run check-graph
import { SEED_ARTISTS, SEED_BRIDGES, DROPPED, clusterOf } from '../src/data/seedGraph.ts';
import { lightBox, darkBoxes, MIN_SPACING } from '../src/data/labelBoxes.ts';

const errors: string[] = [];
const ok = (cond: boolean, msg: string) => {
  if (!cond) errors.push(msg);
};

const ids = SEED_ARTISTS.map((a) => a.id);
ok(new Set(ids).size === ids.length, 'duplicate artist ids');
ok(new Set(SEED_BRIDGES.map((b) => b.id)).size === SEED_BRIDGES.length, 'duplicate bridge ids');
ok(SEED_ARTISTS.length >= 180 && SEED_ARTISTS.length <= 220, `expected 180–220 nodes, got ${SEED_ARTISTS.length}`);

const pairKey = (a: string, b: string) => [a, b].sort().join('|');
const pairs = new Set<string>();
for (const b of SEED_BRIDGES) {
  ok(ids.includes(b.source) && ids.includes(b.target), `bridge ${b.id} points at a missing node`);
  ok(b.source !== b.target, `bridge ${b.id} is a self-loop`);
  ok(!pairs.has(pairKey(b.source, b.target)), `bridge ${b.id} duplicates a pair`);
  pairs.add(pairKey(b.source, b.target));
  ok(b.reason.length > 10 && !!b.short, `bridge ${b.id} needs a reason and a short pill`);
}

const degree = new Map(ids.map((id) => [id, 0]));
const adj = new Map(ids.map((id) => [id, [] as string[]]));
for (const b of SEED_BRIDGES) {
  degree.set(b.source, degree.get(b.source)! + 1);
  degree.set(b.target, degree.get(b.target)! + 1);
  adj.get(b.source)!.push(b.target);
  adj.get(b.target)!.push(b.source);
}
for (const [id, d] of degree) ok(d >= 2, `${id} has degree ${d} (<2)`);

const seen = new Set<string>([ids[0]]);
const queue = [ids[0]];
while (queue.length) for (const n of adj.get(queue.shift()!)!) if (!seen.has(n)) (seen.add(n), queue.push(n));
ok(seen.size === ids.length, `graph is not connected: reached ${seen.size}/${ids.length}`);

const byId = new Map(SEED_ARTISTS.map((a) => [a.id, a]));
const clusterLinks = new Map<string, Set<string>>();
for (const b of SEED_BRIDGES) {
  const ca = clusterOf(byId.get(b.source)!), cb = clusterOf(byId.get(b.target)!);
  if (ca === cb) continue;
  if (!clusterLinks.has(ca)) clusterLinks.set(ca, new Set());
  if (!clusterLinks.has(cb)) clusterLinks.set(cb, new Set());
  clusterLinks.get(ca)!.add(cb);
  clusterLinks.get(cb)!.add(ca);
}
for (const c of new Set(SEED_ARTISTS.map(clusterOf))) ok((clusterLinks.get(c)?.size ?? 0) >= 2, `cluster ${c} links to <2 other clusters`);

let minPair = { d: Infinity, a: '', b: '' };
for (let i = 0; i < SEED_ARTISTS.length; i++)
  for (let j = i + 1; j < SEED_ARTISTS.length; j++) {
    const p = SEED_ARTISTS[i].initialPos!, q = SEED_ARTISTS[j].initialPos!;
    ok(!!p && !!q, `missing initialPos`);
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < minPair.d) minPair = { d, a: SEED_ARTISTS[i].id, b: SEED_ARTISTS[j].id };
    ok(d >= MIN_SPACING, `${SEED_ARTISTS[i].id} and ${SEED_ARTISTS[j].id} are ${d.toFixed(0)}px apart (<${MIN_SPACING})`);
  }

// Label boxes at zoom 1 for both node looks (shared with scripts/layout-positions.ts).
type Box = { x0: number; y0: number; x1: number; y1: number; id: string };
const overlap = (p: Box, q: Box, gap: number) => p.x0 < q.x1 + gap && q.x0 < p.x1 + gap && p.y0 < q.y1 + gap && q.y0 < p.y1 + gap;
const lightBoxes: Box[] = SEED_ARTISTS.map((a) => ({ id: a.id, ...lightBox(a.name, a.initialPos!.x, a.initialPos!.y) }));
const darkBoxList: Box[] = SEED_ARTISTS.flatMap((a) => darkBoxes(a.name, a.initialPos!.x, a.initialPos!.y).map((b) => ({ id: a.id, ...b })));
for (const [theme, boxes, gap] of [['light', lightBoxes, 10], ['dark', darkBoxList, 6]] as const)
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (boxes[i].id !== boxes[j].id && overlap(boxes[i], boxes[j], gap)) errors.push(`${theme}: ${boxes[i].id} label overlaps ${boxes[j].id}`);

// Every territory hangs together on its own (a "Close" route can stay inside it) …
const clusters = [...new Set(SEED_ARTISTS.map(clusterOf))];
for (const c of clusters) {
  const members = SEED_ARTISTS.filter((a) => clusterOf(a) === c).map((a) => a.id);
  const inC = new Set(members);
  const s0 = new Set([members[0]]), q0 = [members[0]];
  while (q0.length) for (const n of adj.get(q0.shift()!)!) if (inC.has(n) && !s0.has(n)) (s0.add(n), q0.push(n));
  ok(s0.size === members.length, `territory ${c} is split: ${s0.size}/${members.length} reachable inside it`);
  ok(members.length >= 10, `territory ${c} has only ${members.length} artists`);
}
// … and every territory is a few hops from a home base.
const hops = new Map<string, number>();
const hq = SEED_ARTISTS.filter((a) => a.isHomeBase).map((a) => a.id);
for (const h of hq) hops.set(h, 0);
while (hq.length) { const n = hq.shift()!; for (const m of adj.get(n)!) if (!hops.has(m)) (hops.set(m, hops.get(n)! + 1), hq.push(m)); }
for (const c of clusters) {
  const nearest = Math.min(...SEED_ARTISTS.filter((a) => clusterOf(a) === c).map((a) => hops.get(a.id) ?? 99));
  ok(nearest <= 4, `territory ${c} is ${nearest} hops from the nearest home base (>4)`);
}

for (const a of SEED_ARTISTS) {
  ok(a.tracks.length >= 2 && a.tracks.length <= 3, `${a.id} has ${a.tracks.length} tracks (need 2–3)`);
  for (const t of a.tracks) ok(/^[A-Za-z0-9_-]{11}$/.test(t.youtubeId), `${t.id} has a malformed youtubeId`);
}

console.log(`nodes ${SEED_ARTISTS.length} · bridges ${SEED_BRIDGES.length} · tracks ${SEED_ARTISTS.reduce((n, a) => n + a.tracks.length, 0)}`);
console.log(`territories ${clusters.length} · dropped (fewer than 2 verified tracks): ${DROPPED.length ? DROPPED.join(', ') : 'none'}`);
console.log(`min degree ${Math.min(...degree.values())} · connected ${seen.size}/${ids.length} · closest pair ${minPair.a}/${minPair.b} ${minPair.d.toFixed(0)}px`);
if (errors.length) {
  console.error(`\nFAIL (${errors.length})\n- ` + errors.join('\n- '));
  process.exit(1);
}
console.log('PASS graph check');
