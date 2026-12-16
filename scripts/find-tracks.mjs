// Finds a YouTube video for every candidate track by searching YouTube,
// prefers the auto-generated "Artist - Topic" upload, then official audio/video,
// confirms each pick with the oEmbed endpoint and writes src/data/tracks.generated.json.
// IDs are never typed by hand: this script is their only source.
//
//   node scripts/find-tracks.mjs lamp cero        # only these node ids (merged into existing output)
//   node scripts/find-tracks.mjs --missing         # every candidate artist with fewer than 3 tracks found
// Running with no ids is refused: re-picking the existing artists would shift track ids that saved
// favourites and history point at. Tracks already found for an artist are kept; only gaps are searched.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { norm, authorMatches, titleHas, cleanVersion } from './yt-match.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const candidates = JSON.parse(readFileSync(join(root, 'scripts/track-candidates.json'), 'utf8'));
const outPath = join(root, 'src/data/tracks.generated.json');
const existing = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : {};
const args = process.argv.slice(2);
const missingMode = args.includes('--missing');
const only = args.filter((a) => !a.startsWith('--'));
if (!only.length && !missingMode) {
  console.error('Pass node ids or --missing. A full re-run would re-pick the existing artists and shift saved track ids.');
  process.exit(1);
}
const MAX = 3;

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

function walk(o, out) {
  if (!o || typeof o !== 'object') return;
  if (o.videoRenderer) out.push(o.videoRenderer);
  for (const v of Object.values(o)) walk(v, out);
}

let emptyParses = 0;
const secs = (l) => l.split(':').reduce((acc, x) => acc * 60 + Number(x), 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function search(q) {
  let html = '';
  for (let attempt = 0; attempt < 4 && !html; attempt++) {
    try {
      const res = await fetch('https://www.youtube.com/results?hl=en&gl=US&search_query=' + encodeURIComponent(q), {
        headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', cookie: 'SOCS=CAI; CONSENT=YES+1' },
      });
      html = await res.text();
    } catch {
      await sleep(1500 * (attempt + 1));
    }
  }
  await sleep(300);
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) {
    emptyParses++;
    return null; // throttled or blocked: not the same as "no results"
  }
  emptyParses = 0;
  const vr = [];
  walk(JSON.parse(m[1]), vr);
  return vr.map((v) => ({
    id: v.videoId,
    title: v.title?.runs?.map((r) => r.text).join('') ?? '',
    channel: v.ownerText?.runs?.[0]?.text ?? '',
    length: v.lengthText?.simpleText ?? '',
  }));
}

export async function oembed(id) {
  let r;
  for (let i = 0; i < 3; i++) { try { r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`); break; } catch { await new Promise((ok) => setTimeout(ok, 1000)); } }
  if (!r) return { status: 0 };
  if (r.status !== 200) return { status: r.status };
  const j = await r.json();
  return { status: 200, title: j.title, author: j.author_name };
}


function score(v, artist, track) {
  const t = norm(v.title), c = norm(v.channel), a = norm(artist), tr = norm(track);
  if (!titleHas(v.title, track)) return -1;
  const firstArtistWord = a.split(' ').filter((w) => w.length > 2)[0] ?? a;
  const artistOk = c.includes(a) || c.includes(firstArtistWord) || t.includes(a) || authorMatches(v.channel, artist);
  if (!artistOk) return -1;
  let s = 10;
  if (/ topic$/.test(c) && c.startsWith(a.split(' ')[0])) s += 30;
  if (/vevo$/.test(c) || c.replace(/ /g, '') === a.replace(/ /g, '')) s += 15;
  if (/official audio/i.test(v.title)) s += 8;
  if (/official (music )?video/i.test(v.title)) s += 5;
  if (!cleanVersion(v.title, track, artist)) s -= 40;
  // shorter titles are closer to the plain track name
  s -= Math.max(0, t.length - tr.length - a.length) / 10;
  return s;
}

const out = { ...existing };
const report = [];
const accept = (o, v, artist, track) =>
  o.status === 200 && titleHas(o.title.replace(new RegExp(artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '), track) &&
  (!v || secs(v.length) >= 90) && authorMatches(o.author, artist) && cleanVersion(o.title, track, artist) && !o.title.includes('@');

async function findOne(nodeId, artist, track, pinnedId, pinnedLength) {
  if (pinnedId) {
    // ID picked by hand from scripts/yt-search.mjs output; still must pass the same checks
    const o = await oembed(pinnedId);
    if (accept(o, null, artist, track)) return { id: pinnedId, length: pinnedLength, oTitle: o.title, oAuthor: o.author };
    return null;
  }
  for (const q of [`${artist} ${track} topic`, `${artist} ${track} official audio`, `${artist} ${track}`]) {
    let results = await search(q);
    for (let wait = 0; results === null && wait < 3; wait++) {
      console.log(`  (search blocked, waiting ${30 * (wait + 1)}s)`);
      await sleep(30000 * (wait + 1));
      results = await search(q);
    }
    if (results === null) throw new Error('YouTube search keeps failing to parse: stopping rather than recording false misses');
    const ranked = results.slice(0, 12).map((v) => ({ v, s: score(v, artist, track) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s);
    for (const { v } of ranked) {
      const o = await oembed(v.id);
      if (accept(o, v, artist, track)) return { ...v, oTitle: o.title, oAuthor: o.author };
    }
  }
  return null;
}

const todo = Object.entries(candidates).filter(([id]) => (only.length ? only.includes(id) : (existing[id]?.length ?? 0) < MAX));
let next = 0;
const save = () => writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
async function worker() {
  while (next < todo.length) {
    const [nodeId, list] = todo[next++];
    const kept = (out[nodeId] ?? []).filter((t) => list.some(([, track]) => track === t.title));
    const found = [...kept];
    for (const [artist, track, pinnedId, pinnedLength] of list) {
      if (found.length >= MAX) break;
      if (found.some((t) => t.title === track)) continue;
      const pick = await findOne(nodeId, artist, track, pinnedId, pinnedLength);
      if (pick) {
        found.push({ artist, title: track, youtubeId: pick.id, duration: pick.length, ytTitle: pick.oTitle, ytChannel: pick.oAuthor });
        report.push(`OK   ${nodeId.padEnd(20)} ${artist} — ${track}  ->  ${pick.id}  [${pick.oAuthor} | ${pick.oTitle}] ${pick.length}`);
      } else report.push(`MISS ${nodeId.padEnd(20)} ${artist} — ${track}`);
      console.log(report.at(-1));
    }
    // keep candidate order so track numbers stay stable
    out[nodeId] = list.map(([, track]) => found.find((t) => t.title === track)).filter(Boolean).slice(0, MAX);
    save();
  }
}
await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 3) }, worker));
const thin = todo.filter(([id]) => (out[id]?.length ?? 0) < 2).map(([id]) => id);
console.log(`\n${report.filter((l) => l.startsWith('OK')).length}/${report.length} found`);
console.log(`artists with fewer than 2 tracks: ${thin.length ? thin.join(', ') : 'none'}`);
