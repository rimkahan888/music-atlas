// Route generator test with a seeded RNG: every wander setting × lengths 3–6 × many starts.
// Asserts every hop is a real edge, no node repeats, length is met, and rerolls differ.
//   npm run test-routes
import { SEED_ARTISTS, SEED_BRIDGES } from '../src/data/seedGraph.ts';
import { generateRoute, mulberry32 } from '../src/utils/routeGenerator.ts';
import type { Wander } from '../src/types/music.ts';

const pair = new Set(SEED_BRIDGES.flatMap((b) => [`${b.source}|${b.target}`, `${b.target}|${b.source}`]));
const errors: string[] = [];
let runs = 0;
const stats: Record<string, { clusters: number; n: number }> = {};
const clusterOf = new Map(SEED_ARTISTS.map((a) => [a.id, a.cluster === 'home-base' ? a.leadsInto : a.cluster]));

for (const wander of ['close', 'balanced', 'wild'] as Wander[]) {
  for (const length of [3, 4, 5, 6]) {
    for (let s = 0; s < SEED_ARTISTS.length; s++) {
      const rand = mulberry32(s * 97 + length * 13 + wander.length);
      const start = SEED_ARTISTS[s].id;
      const heard = new Set(SEED_ARTISTS.filter((_, i) => i % 3 === 0).map((a) => a.id));
      const { route, complete } = generateRoute(SEED_ARTISTS, SEED_BRIDGES, { startId: start, length, wander, preferUnexplored: s % 2 === 0, heard, rand });
      runs++;
      const ids = route.nodeIds;
      if (!complete || ids.length !== length) errors.push(`${wander}/${length} from ${start}: got ${ids.length} stops`);
      if (ids[0] !== start) errors.push(`${wander}/${length}: does not start at ${start}`);
      if (new Set(ids).size !== ids.length) errors.push(`${wander}/${length} from ${start}: repeats a node`);
      for (let i = 1; i < ids.length; i++) if (!pair.has(`${ids[i - 1]}|${ids[i]}`)) errors.push(`${wander}/${length}: ${ids[i - 1]}→${ids[i]} is not an edge`);
      if (route.edges.length !== ids.length - 1) errors.push(`${wander}/${length}: edges/stops mismatch`);
      for (const k of [`${wander}`, `${wander}/${length}`]) {
        stats[k] ??= { clusters: 0, n: 0 };
        stats[k].clusters += new Set(ids.map((id) => clusterOf.get(id))).size;
        stats[k].n++;
      }
      // reroll must differ
      const again = generateRoute(SEED_ARTISTS, SEED_BRIDGES, { startId: start, length, wander, preferUnexplored: false, heard, rand, avoidSignature: ids.join('>') });
      if (again.route.nodeIds.join('>') === ids.join('>')) errors.push(`${wander}/${length} from ${start}: reroll repeated the route`);
    }
  }
}

console.log(`route runs: ${runs}`);
for (const [w, s] of Object.entries(stats).filter(([k]) => !k.includes('/') || k.endsWith('/6'))) console.log(`  ${w.padEnd(9)} avg distinct clusters per route: ${(s.clusters / s.n).toFixed(2)}`);
const avg = (k: string) => stats[k].clusters / stats[k].n;
if (avg('close') >= avg('wild')) errors.push('wild routes should cross more clusters than close routes');
// The wander slider has a real range on the big atlas: Close stays home, Wild crosses several territories.
if (avg('close/6') > 1.6) errors.push(`close routes of 6 visit ${avg('close/6').toFixed(2)} territories on average (want ≤ 1.6)`);
if (avg('balanced/6') < 2 || avg('balanced/6') > 3.5) errors.push(`balanced routes of 6 visit ${avg('balanced/6').toFixed(2)} territories (want 2–3.5)`);
if (avg('wild/6') < 3.5) errors.push(`wild routes of 6 visit ${avg('wild/6').toFixed(2)} territories on average (want ≥ 3.5)`);
if (errors.length) {
  console.error(`FAIL (${errors.length})\n- ` + errors.slice(0, 30).join('\n- '));
  process.exit(1);
}
console.log('PASS route generator');
