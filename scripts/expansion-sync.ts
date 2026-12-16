// Writes the expansion's track search candidates into track-candidates.json (new artists only; existing
// entries are never touched) and the reviewable cluster → artist list in ../artist-expansion.md.
//   node --experimental-strip-types scripts/expansion-sync.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPANSION_ARTISTS, NEW_CLUSTERS } from '../src/data/expansion.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const candPath = join(root, 'scripts/track-candidates.json');
const cand = JSON.parse(readFileSync(candPath, 'utf8'));
let added = 0;
for (const a of EXPANSION_ARTISTS) {
  if (cand[a.id]) continue;
  cand[a.id] = a.tracks.map((t) => [a.searchName, t]);
  added++;
}
writeFileSync(candPath, JSON.stringify(cand, null, 1) + '\n');

const existingClusters: [string, string][] = [
  ['jazz-bossa', 'Jazz & Bossa'], ['instrumental-groove', 'Instrumental Groove'], ['city-pop', 'City Pop'],
  ['retro-soul', 'Retro Soul'], ['french-disco', 'French Nu-Disco'], ['dreamy-indie', 'Dreamy Indie'],
];
const lines = [
  '# Music Atlas: artist expansion (proposal)',
  '',
  'All 34 current artists, their clusters and the four home bases stay as they are. Below are the additions:',
  'each existing territory gets deeper, and eight new territories connect to it. Track titles are search',
  'candidates only. The ids come from `npm run find-tracks` and are checked with `npm run verify-tracks`.',
  'Artists that end with fewer than two verified tracks are dropped (see the report).',
  '',
  `New artists proposed: ${EXPANSION_ARTISTS.length} · total with the current 34: ${EXPANSION_ARTISTS.length + 34}`,
  '',
];
for (const [id, label] of [...existingClusters, ...NEW_CLUSTERS.map((c) => [c.id, c.label] as [string, string])]) {
  const list = EXPANSION_ARTISTS.filter((a) => a.cluster === id);
  const isNew = NEW_CLUSTERS.some((c) => c.id === id);
  lines.push(`## ${label}${isNew ? ' (new)' : ' (existing, deeper)'} · ${list.length} added`, '');
  for (const a of list) lines.push(`- **${a.name}** · ${a.genres.join(', ')} · ${a.moods.join(', ')}: ${a.blurb} _Tracks to look for:_ ${a.tracks.slice(0, 3).join(' · ')}`);
  lines.push('');
}
writeFileSync(join(root, '..', 'artist-expansion.md'), lines.join('\n'));
console.log(`candidates added for ${added} artists · ${EXPANSION_ARTISTS.length} expansion artists · md written`);
