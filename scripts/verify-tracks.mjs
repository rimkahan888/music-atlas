// Runs the YouTube oEmbed check on every youtubeId that seedGraph.ts ships and prints a pass/fail table.
// Passes only when every track returns 200, the oEmbed title contains the track title as whole words with no
// live/instrumental/remix marker, and the author is the artist (or their label).
//   npm run verify-tracks
import { SEED_ARTISTS } from '../src/data/seedGraph.ts';

// Same matching rules as find-tracks.mjs: whole-word title, studio version (no live/instrumental/remix…), artist or label channel.
import { authorMatches, titleHas, cleanVersion } from './yt-match.mjs';

async function oembed(id) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
      if (r.status !== 200) return { status: r.status };
      const j = await r.json();
      return { status: 200, title: j.title, author: j.author_name };
    } catch {
      await new Promise((ok) => setTimeout(ok, 800));
    }
  }
  return { status: 0 };
}

const rows = [];
const tasks = SEED_ARTISTS.flatMap((a) => a.tracks.map((t) => ({ a, t })));
const results = new Array(tasks.length);
let next = 0;
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (next < tasks.length) {
      const i = next++;
      const { a, t } = tasks[i];
      const o = await oembed(t.youtubeId);
      const artist = t.artist ?? a.name;
      const titleOk = o.status === 200 && titleHas(o.title, t.title) && cleanVersion(o.title, t.title, artist) && authorMatches(o.author, artist);
      results[i] = { node: a.id, artist, title: t.title, id: t.youtubeId, status: o.status, author: o.author ?? '', ytTitle: o.title ?? '', pass: titleOk };
    }
  }),
);
rows.push(...results);

const pad = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n));
console.log(`${pad('RESULT', 7)}${pad('ARTIST', 26)}${pad('TRACK', 28)}${pad('ID', 13)}${pad('HTTP', 5)}${pad('YOUTUBE AUTHOR', 30)}YOUTUBE TITLE`);
for (const r of rows)
  console.log(`${pad(r.pass ? 'PASS' : 'FAIL', 7)}${pad(r.artist, 26)}${pad(r.title, 28)}${pad(r.id, 13)}${pad(String(r.status), 5)}${pad(r.author, 30)}${r.ytTitle}`);
const passed = rows.filter((r) => r.pass).length;
console.log(`\n${passed}/${rows.length} tracks pass the oEmbed check (${((passed / rows.length) * 100).toFixed(1)}%)`);
if (passed !== rows.length) process.exit(1);
