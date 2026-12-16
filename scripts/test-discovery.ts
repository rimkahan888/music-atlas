// Checks the round-3 discovery logic without a browser: compass layout, radio picks, For you.
//   node --experimental-strip-types scripts/test-discovery.ts
import { SEED_ARTISTS, SEED_BRIDGES, CLUSTER_LABEL, clusterOf } from '../src/data/seedGraph.ts';
import { compassLayout, forYou, inSpot, nextRadioArtist, spotPresets } from '../src/utils/discovery.ts';
import { mulberry32 } from '../src/utils/routeGenerator.ts';

const errors: string[] = [];
const ok = (c: boolean, m: string) => { if (!c) errors.push(m); };

// Compass: deterministic, every artist placed, no two dots overlap at the smallest plot the app draws
for (const [W, H] of [[760, 420], [340, 300]]) {
  const aspect = W / H;
  const a = compassLayout(SEED_ARTISTS), b = compassLayout(SEED_ARTISTS);
  ok(a.size === SEED_ARTISTS.length, `compass places ${a.size}/${SEED_ARTISTS.length}`);
  ok([...a].every(([id, p]) => b.get(id)!.x === p.x && b.get(id)!.y === p.y), 'compass layout is not deterministic');
  const pts = [...a.values()].map((p) => ({ x: p.x * W, y: p.y * H }));
  const dot = W < 500 ? 7 : 10;
  let minD = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) minD = Math.min(minD, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  ok(minD >= dot, `compass ${W}×${H}: closest dots ${minD.toFixed(1)}px apart (< ${dot}px dot)`);
  console.log(`compass ${W}×${H}: closest pair ${minD.toFixed(1)}px apart`);
  for (const pre of spotPresets(SEED_ARTISTS)) {
    const n = [...a.values()].filter((p) => inSpot(p, pre.spot, aspect)).length;
    ok(n >= 6, `preset ${pre.label} holds only ${n} artists at ${W}×${H}`);
    if (W === 760) console.log(`  preset ${pre.label}: ${n} artists`);
  }
}

// Radio: no artist repeats until the pool is used up, for every wander setting, over two full cycles
for (const wander of ['close', 'balanced', 'wild'] as const) {
  const rand = mulberry32(7);
  const pool = SEED_ARTISTS.filter((x) => clusterOf(x) === 'jazz-bossa').map((x) => x.id);
  const played: string[] = [pool[0]];
  for (let i = 0; i < pool.length * 2 - 1; i++) {
    const n = nextRadioArtist({ artists: SEED_ARTISTS, bridges: SEED_BRIDGES, pool, played, queued: [], wander, rand });
    ok(!!n, `radio ${wander}: ran dry after ${played.length}`);
    if (!n) break;
    played.push(n);
  }
  const first = played.slice(0, pool.length);
  ok(new Set(first).size === pool.length, `radio ${wander}: repeated an artist before the pool of ${pool.length} was used (${new Set(first).size} distinct)`);
  ok(played.every((id, i) => i === 0 || id !== played[i - 1]), `radio ${wander}: the same artist twice in a row`);
  ok(played.every((id) => pool.includes(id)), `radio ${wander}: left its territory pool`);
  // whole-atlas radio from an artist: wander changes how far it roams
  const all = SEED_ARTISTS.map((x) => x.id);
  const walk = ['laufey'];
  for (let i = 0; i < 12; i++) walk.push(nextRadioArtist({ artists: SEED_ARTISTS, bridges: SEED_BRIDGES, pool: all, played: walk, queued: [], wander, rand })!);
  const terr = new Set(walk.map((id) => clusterOf(SEED_ARTISTS.find((x) => x.id === id)!))).size;
  console.log(`radio ${wander}: 13 artists from Laufey cross ${terr} territories`);
}

// For you: three picks, none heard, one opening an unvisited territory, each with a reason and a phrase
{
  const heard = ['laufey', 'norah-jones', 'getz-gilberto', 'khruangbin', 'cero'];
  const picks = forYou({
    artists: SEED_ARTISTS, bridges: SEED_BRIDGES, favorites: ['laufey'], heard,
    history: [{ trackId: 'khruangbin--1', artistId: 'khruangbin', at: 3 }, { trackId: 'khruangbin--2', artistId: 'khruangbin', at: 2 }, { trackId: 'khruangbin--3', artistId: 'khruangbin', at: 1 }],
    fallbackSources: ['nujabes'], territoryLabel: (c) => CLUSTER_LABEL[c as keyof typeof CLUSTER_LABEL] ?? c,
  });
  ok(picks.length === 3, `For you gave ${picks.length} picks`);
  ok(picks.every((p) => !heard.includes(p.id) && p.reason && p.phrase), 'For you: a pick is heard or lacks a reason/phrase');
  ok(picks.filter((p) => p.opensTerritory).length === 1, 'For you: no pick opens a new territory');
  for (const p of picks) console.log(`for you: ${p.id} · ${p.reason} · ${p.phrase}`);
  // a brand-new listener still gets three, from the home bases
  const fresh = forYou({ artists: SEED_ARTISTS, bridges: SEED_BRIDGES, favorites: [], heard: [], history: [], fallbackSources: ['nujabes', 'norah-jones'], territoryLabel: (c) => c });
  ok(fresh.length === 3, `For you (new listener) gave ${fresh.length}`);
}

if (errors.length) { console.error(`\nFAIL (${errors.length})\n- ` + errors.join('\n- ')); process.exit(1); }
console.log('PASS discovery');
