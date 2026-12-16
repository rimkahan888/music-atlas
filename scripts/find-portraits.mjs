// Build-time portrait finder (B1, extended in round 3 to every artist). Run by hand: npm run find-portraits
//
// Page lookup: an exact title from PAGES below when one is listed (null = deliberately no portrait); otherwise the
// artist's name is tried as "Name (band)", "Name (musician)", "Name (singer)", "Name (rapper)",
// "Name". A page only counts as a match when its short description reads like a music page AND its
// opening paragraph mentions one of the artist's genres, a track title or its full name, so a namesake (a film, a
// footballer, another band) is rejected. Rejections are listed in the report.
//
// For each artist with a known English Wikipedia page it reads the page's lead image, then asks
// Wikimedia Commons for that file's licence. Only freely licensed files hosted on Commons are kept
// (CC0, CC BY, CC BY-SA, public domain); non-free lead images (album covers, fair use) are skipped.
// Kept images are downloaded into public/portraits/ so the app never calls Wikimedia at runtime,
// and their credit, licence and source page go into src/data/portraits.generated.json.
// Artists with no page ("90s Pop", "Indie") or no free image keep the YouTube thumbnail.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_ARTISTS } from '../src/data/seedGraph.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// PORTRAIT_OUT=<dir> writes public/portraits and portraits.generated.json under that folder instead (dry run)
const OUT_ROOT = process.env.PORTRAIT_OUT ?? ROOT;
const OUT_DIR = join(OUT_ROOT, 'public', 'portraits');
const OUT_JSON = join(OUT_ROOT, 'src', 'data', 'portraits.generated.json');
// Generic client name, no contact details (Wikimedia asks for a descriptive User-Agent).
const UA = 'MusicAtlasPortraitBuild/1.0 (local build script)';

// Exact page titles, so ambiguous names ("Lamp", "Air", "cero") can't resolve to the wrong thing.
const PAGES = {
  nujabes: 'Nujabes',
  'norah-jones': 'Norah Jones',
  laufey: 'Laufey (singer)',
  'getz-gilberto': null, // a duo of two people: no single portrait
  'bruno-major': 'Bruno Major',
  'olivia-dean': 'Olivia Dean',
  'gretchen-parlato': 'Gretchen Parlato',
  khruangbin: 'Khruangbin',
  'uyama-hiroto': 'Uyama Hiroto',
  'hermanos-gutierrez': 'Hermanos Gutiérrez',
  badbadnotgood: 'BadBadNotGood',
  'tom-misch': 'Tom Misch',
  lamp: 'Lamp (band)',
  'tatsuro-yamashita': 'Tatsuro Yamashita',
  cero: 'Cero (band)',
  'ichiko-aoba': 'Ichiko Aoba',
  cornelius: 'Cornelius (musician)',
  'leon-bridges': 'Leon Bridges',
  'anderson-paak': 'Anderson .Paak',
  'cleo-sol': 'Cleo Sol',
  'lianne-la-havas': 'Lianne La Havas',
  'michael-kiwanuka': 'Michael Kiwanuka',
  limperatrice: "L'Impératrice",
  parcels: 'Parcels (band)',
  phoenix: 'Phoenix (French band)',
  air: 'Air (French band)',
  'polo-pan': null, // its lead image is a dark wide stage shot: unreadable at portrait size
  '90s-pop': null, // genre anchors, not people
  indie: null,
  'men-i-trust': 'Men I Trust',
  clairo: 'Clairo',
  beabadoobee: 'Beabadoobee',
  'faye-webster': 'Faye Webster',
  'mac-demarco': 'Mac DeMarco',
};

const MUSIC_WORDS = /(musician|singer|band|duo|group|rapper|producer|composer|guitarist|songwriter|artist|DJ|trio|record)/i;
const FREE = /^(CC0|CC BY(-SA)? ?\d|CC BY(-SA)?$|Public domain|PD)/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchRetry(url) {
  for (let i = 0; i < 10; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (res.status !== 429) return res;
    const wait = Number(res.headers.get('retry-after')) * 1000 || 5000 * (i + 1);
    await sleep(wait); // be polite when rate limited
  }
  throw new Error(`429 after retries ${url}`);
}
async function getJson(url) {
  const res = await fetchRetry(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const SUFFIXES = [' (band)', ' (musician)', ' (singer)', ' (rapper)', ''];
const artists = SEED_ARTISTS.filter((a) => !a.isCustom);
const candidates = new Map(); // id -> titles to try, in order
for (const a of artists) {
  if (a.id in PAGES) candidates.set(a.id, PAGES[a.id] ? [PAGES[a.id]] : []);
  else candidates.set(a.id, SUFFIXES.map((s) => a.name + s));
}

// 1) batched Wikipedia queries (50 titles each): page props + lead image name
const pages = new Map(); // asked title -> page
const allTitles = [...new Set([...candidates.values()].flat())];
for (const part of chunk(allTitles, 50)) {
  const wq = await getJson(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageimages|pageprops&piprop=name&titles=${encodeURIComponent(part.join('|'))}`,
  );
  const norm = new Map((wq.query.normalized ?? []).map((n) => [n.from, n.to]));
  const redir = new Map((wq.query.redirects ?? []).map((n) => [n.from, n.to]));
  const got = new Map(wq.query.pages.map((p) => [p.title, p]));
  for (const t of part) {
    const n = norm.get(t) ?? t;
    const p = got.get(redir.get(n) ?? n);
    if (p && !p.missing && !p.invalid) pages.set(t, p);
  }
  await sleep(1500);
}

// 2) choose a page per artist: a music short description first, then the intro must mention the artist
const chosen = new Map(); // id -> page
const rejected = new Map(); // id -> reasons
const pending = new Map(); // id -> candidate pages with a music description
for (const a of artists) {
  const list = [];
  for (const t of candidates.get(a.id)) {
    const p = pages.get(t);
    if (!p) continue;
    const desc = p.pageprops?.['wikibase-shortdesc'] ?? '';
    if ('disambiguation' in (p.pageprops ?? {})) { (rejected.get(a.id) ?? rejected.set(a.id, []).get(a.id)).push(`"${p.title}" is a disambiguation page`); continue; }
    if (!MUSIC_WORDS.test(desc)) { (rejected.get(a.id) ?? rejected.set(a.id, []).get(a.id)).push(`"${p.title}" is not a music page ("${desc}")`); continue; }
    if (!list.some((x) => x.title === p.title)) list.push(p);
  }
  pending.set(a.id, list);
}
const introTitles = [...new Set([...pending.values()].flat().map((p) => p.title))];
const intros = new Map();
for (const part of chunk(introTitles, 20)) {
  const eq = await getJson(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts&exintro=1&explaintext=1&exlimit=20&titles=${encodeURIComponent(part.join('|'))}`,
  );
  for (const p of eq.query.pages) intros.set(p.title, (p.extract ?? '').toLowerCase());
  await sleep(1500);
}
const fold = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
for (const a of artists) {
  const keys = [
    ...a.genres.map(fold).filter((g) => g.length >= 4),
    ...a.tracks.map((t) => fold(t.title)).filter((t) => t.length >= 6),
  ];
  for (const p of pending.get(a.id) ?? []) {
    const intro = fold(intros.get(p.title) ?? '');
    const hit = keys.find((k) => intro.includes(k)) ?? (a.id in PAGES ? '(listed by hand)' : undefined);
    // genre words are short and common: also accept the page when the intro names a genre word and the artist's name
    const loose = !hit && intro.includes(fold(a.name)) && a.genres.some((g) => fold(g).split(/[\s-]+/).some((w) => w.length >= 4 && intro.includes(w)));
    if (hit || loose) { chosen.set(a.id, { page: p, why: hit ?? 'name and a genre word' }); break; }
    (rejected.get(a.id) ?? rejected.set(a.id, []).get(a.id)).push(`"${p.title}" intro doesn't mention ${a.name}'s genres or tracks`);
  }
}

// 3) batched Commons queries for every chosen lead image: licence, author, thumbnail
const files = [...new Set([...chosen.values()].map((c) => c.page.pageimage).filter(Boolean))];
const cpages = new Map();
const cnorm = new Map();
for (const part of chunk(files, 50)) {
  const cq = await getJson(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&titles=${encodeURIComponent(part.map((f) => 'File:' + f).join('|'))}`,
  );
  for (const n of cq.query.normalized ?? []) cnorm.set(n.from, n.to);
  for (const p of cq.query.pages) cpages.set(p.title, p);
  await sleep(1500);
}
const commonsFor = (f) => cpages.get(cnorm.get('File:' + f) ?? 'File:' + f.replace(/_/g, ' '));

const out = {};
const report = [];
const tally = { ok: 0, noPage: 0, nullListed: 0, noImage: 0, notPhoto: 0, notFree: 0, error: 0 };
for (const a of artists) {
  const id = a.id;
  if (id in PAGES && !PAGES[id]) {
    report.push(`${id}: skipped (listed as null)`);
    tally.nullListed++;
    continue;
  }
  const c = chosen.get(id);
  if (!c) {
    report.push(`${id}: no matching page${rejected.has(id) ? ' · rejected ' + rejected.get(id).join('; ') : ''}`);
    tally.noPage++;
    continue;
  }
  const page = c.page;
  try {
    const file = page.pageimage;
    if (!file) {
      report.push(`${id}: "${page.title}" has no lead image`);
      tally.noImage++;
      continue;
    }
    if (!/\.(jpe?g|png)$/i.test(file) || /(sig|signature|logo|autograph|album|cover|poster)/i.test(file)) {
      report.push(`${id}: lead image ${file} is not a photo (signature/logo/cover), skipped`);
      tally.notPhoto++;
      continue;
    }
    const cp = commonsFor(file);
    const info = cp?.imageinfo?.[0];
    if (!info) {
      report.push(`${id}: lead image ${file} is not on Commons (likely non-free), skipped`);
      tally.notFree++;
      continue;
    }
    const meta = info.extmetadata ?? {};
    const license = strip(meta.LicenseShortName?.value);
    if (!FREE.test(license) || /fair use|non-free/i.test(license)) {
      report.push(`${id}: ${file} licence "${license}" is not free, skipped`);
      tally.notFree++;
      continue;
    }
    await sleep(500);
    const img = await fetchRetry(info.thumburl);
    if (!img.ok) throw new Error(`image ${img.status}`);
    const ext = (info.thumburl.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    await mkdir(OUT_DIR, { recursive: true });
    await writeFile(join(OUT_DIR, `${id}.${ext}`), Buffer.from(await img.arrayBuffer()));
    out[id] = {
      src: `portraits/${id}.${ext}`,
      credit: strip(meta.Artist?.value).slice(0, 120) || 'Unknown author',
      license,
      licenseUrl: strip(meta.LicenseUrl?.value) || undefined,
      source: info.descriptionurl,
      page: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    };
    report.push(`${id}: ok "${page.title}" (${c.why}) ${file} (${license})`);
    tally.ok++;
  } catch (e) {
    report.push(`${id}: error ${e.message}`);
    tally.error++;
  }
}
await mkdir(dirname(OUT_JSON), { recursive: true });
await writeFile(OUT_JSON, JSON.stringify(out, null, 2) + '\n');
console.log(report.join('\n'));
console.log(`\ncoverage: ${tally.ok} of ${artists.length} artists have a free Wikimedia portrait · ${JSON.stringify(tally)}`);
console.log(`written to ${OUT_JSON}`);
