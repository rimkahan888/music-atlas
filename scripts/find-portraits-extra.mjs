// Second portrait pass (clean-up round). Run by hand after find-portraits: npm run find-portraits-extra
//
// For artists still without a portrait it looks further, all key-free and all Wikimedia:
//   1. the artist's Wikidata item (from their English Wikipedia page, or a Wikidata name search),
//      accepted only if its label is the artist's name and its description reads like a music entry;
//   2. that item's image (P18);
//   3. the lead image of the artist's page in other languages (ja, pt, fr, de, es, it, ko, sv, nl, pl, is);
//   4. photos in the artist's Commons category (P373) whose file name names the artist.
// Every candidate file must be freely licensed on Commons (CC0, CC BY, CC BY-SA, FAL, public domain) and its own
// Commons description, title or categories must name the artist, so a photo is never taken on a name match alone.
// Kept images go to public/portraits/, and their credit/licence/source are merged into portraits.generated.json
// (existing entries are never changed). PORTRAIT_OUT=<dir> writes a dry run there instead.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_ARTISTS } from '../src/data/seedGraph.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ROOT = process.env.PORTRAIT_OUT ?? ROOT;
const OUT_DIR = join(OUT_ROOT, 'public', 'portraits');
const IN_JSON = join(ROOT, 'src', 'data', 'portraits.generated.json');
const OUT_JSON = join(OUT_ROOT, 'src', 'data', 'portraits.generated.json');
const UA = 'MusicAtlasPortraitBuild/1.0 (local build script)';

// Deliberately without a portrait: a duo of two people, an unreadable stage shot, and the two genre anchors.
const SKIP = new Set(['getz-gilberto', 'polo-pan', '90s-pop', 'indie']);
// English page titles for names that are ambiguous on their own.
const EN = {
  common: 'Common (rapper)', 'jill-scott': 'Jill Scott (singer)', grouper: 'Grouper (musician)', masego: 'Masego (musician)',
  moonchild: 'Moonchild (band)', cero: 'Cero (band)', her: 'H.E.R.', 'iron-and-wine': 'Iron & Wine', kiefer: 'Kiefer (musician)',
  'boy-pablo': 'Boy Pablo', ceu: 'Céu (singer)', 'j-dilla': 'J Dilla', 'olafur-arnalds': 'Ólafur Arnalds',
};
const LANGS = ['ja', 'pt', 'fr', 'de', 'es', 'it', 'ko', 'sv', 'nl', 'pl', 'is'];
const MUSIC = /(musician|singer|band|duo|group|rapper|producer|composer|guitarist|songwriter|pianist|saxophonist|drummer|keyboardist|multi-instrumentalist|DJ|disc jockey|record|jazz|ensemble|artist|vocalist|bassist|trumpeter)/i;
const FREE = /^(CC0|CC BY(-SA)? ?\d|CC BY(-SA)?$|Public domain|PD|FAL|Free Art License)/i;
const NOT_PHOTO = /(sig|signature|logo|autograph|album|cover|poster|flyer|ticket|label|vinyl|\.svg$|\.gif$)/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let i = 0; i < 8; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (res.status === 429) { await sleep(Number(res.headers.get('retry-after')) * 1000 || 5000 * (i + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    await sleep(700);
    return res.json();
  }
  throw new Error(`429 after retries ${url}`);
}
const strip = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const fold = (s = '') => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9぀-ヿ一-鿿]+/g, ' ').trim();

const existing = JSON.parse(await readFile(IN_JSON, 'utf8'));
const todo = SEED_ARTISTS.filter((a) => !a.isCustom && !existing[a.id] && !SKIP.has(a.id));

async function itemFromEnwiki(title) {
  const q = await getJson(`https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageprops&titles=${encodeURIComponent(title)}`);
  const p = q.query.pages[0];
  return p && !p.missing ? p.pageprops?.wikibase_item : undefined;
}
async function itemsFromSearch(name) {
  const q = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=7&search=${encodeURIComponent(name)}`);
  return (q.search ?? []).map((s) => s.id);
}
async function entities(ids) {
  if (!ids.length) return [];
  const q = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|aliases|descriptions|claims|sitelinks&languages=en|ja|pt|fr&ids=${ids.join('|')}`);
  return Object.values(q.entities ?? {});
}
function names(e) {
  const out = [];
  for (const l of Object.values(e.labels ?? {})) out.push(l.value);
  for (const list of Object.values(e.aliases ?? {})) for (const l of list) out.push(l.value);
  return out.map(fold);
}
const isArtistItem = (e, a) => names(e).includes(fold(a.name)) && MUSIC.test(e.descriptions?.en?.value ?? '');

async function fileInfo(files) {
  const q = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo|categories&cllimit=50&iiprop=url|extmetadata&iiurlwidth=320&titles=${encodeURIComponent(files.map((f) => 'File:' + f.replace(/^File:/, '')).join('|'))}`);
  return q.query.pages ?? [];
}
async function leadImage(lang, title) {
  const q = await getJson(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageimages&piprop=name&titles=${encodeURIComponent(title)}`);
  return q.query.pages[0]?.pageimage;
}
async function categoryFiles(cat) {
  const q = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&list=categorymembers&cmtype=file&cmlimit=50&cmtitle=${encodeURIComponent('Category:' + cat)}`);
  return (q.query.categorymembers ?? []).map((m) => m.title.replace(/^File:/, ''));
}

const out = { ...existing };
const report = [];
let added = 0;
for (const a of todo) {
  try {
    // 1) the Wikidata item
    const ids = [];
    for (const t of [EN[a.id], a.name, `${a.name} (musician)`, `${a.name} (band)`].filter(Boolean)) {
      const id = await itemFromEnwiki(t).catch(() => undefined);
      if (id && !ids.includes(id)) ids.push(id);
      if (ids.length) break;
    }
    for (const id of await itemsFromSearch(a.name)) if (!ids.includes(id)) ids.push(id);
    const item = (await entities(ids.slice(0, 8))).find((e) => isArtistItem(e, a));
    if (!item) { report.push(`${a.id}: no Wikidata item named "${a.name}" with a music description`); continue; }
    const desc = item.descriptions?.en?.value ?? '';

    // 2-4) candidate files with where they came from
    const cands = [];
    for (const c of item.claims?.P18 ?? []) cands.push({ file: c.mainsnak.datavalue?.value, via: `Wikidata ${item.id} image (P18)` });
    for (const lang of LANGS) {
      const sl = item.sitelinks?.[`${lang}wiki`];
      if (!sl) continue;
      const f = await leadImage(lang, sl.title).catch(() => undefined);
      if (f) cands.push({ file: f, via: `${lang}.wikipedia "${sl.title}" lead image` });
    }
    for (const c of item.claims?.P373 ?? []) {
      const cat = c.mainsnak.datavalue?.value;
      if (!cat) continue;
      const files = (await categoryFiles(cat).catch(() => [])).filter((f) => fold(f).includes(fold(a.name)));
      for (const f of files.slice(0, 6)) cands.push({ file: f, via: `Commons category "${cat}"` });
    }
    const seen = new Set();
    const list = cands.filter((c) => c.file && !seen.has(c.file) && seen.add(c.file));
    if (!list.length) { report.push(`${a.id}: ${item.id} ("${desc}") has no image on Wikidata, other-language pages or Commons`); continue; }

    // check each file: photo, free licence, and its own description/title/categories name the artist
    const why = [];
    let kept = null;
    for (const part of [list.slice(0, 25)]) {
      const pages = await fileInfo(part.map((c) => c.file));
      const byTitle = new Map(pages.map((p) => [fold(p.title.replace(/^File:/, '')), p]));
      for (const c of part) {
        if (NOT_PHOTO.test(c.file) || !/\.(jpe?g|png|tiff?)$/i.test(c.file)) { why.push(`${c.file}: not a photo`); continue; }
        const p = byTitle.get(fold(c.file));
        const info = p?.imageinfo?.[0];
        if (!info) { why.push(`${c.file}: not on Commons`); continue; }
        const meta = info.extmetadata ?? {};
        const license = strip(meta.LicenseShortName?.value);
        if (!FREE.test(license) || /fair use|non-free/i.test(license)) { why.push(`${c.file}: licence "${license}"`); continue; }
        const text = fold([strip(meta.ImageDescription?.value), strip(meta.ObjectName?.value), p.title, ...(p.categories ?? []).map((x) => x.title)].join(' '));
        if (!text.includes(fold(a.name))) { why.push(`${c.file}: its description doesn't name ${a.name}`); continue; }
        kept = { c, info, meta, license, described: strip(meta.ImageDescription?.value).slice(0, 140) };
        break;
      }
    }
    if (!kept) { report.push(`${a.id}: ${item.id} candidates rejected · ${why.join('; ')}`); continue; }

    const img = await fetch(kept.info.thumburl, { headers: { 'User-Agent': UA } });
    if (!img.ok) throw new Error(`image ${img.status}`);
    const ext = (kept.info.thumburl.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    await mkdir(OUT_DIR, { recursive: true });
    await writeFile(join(OUT_DIR, `${a.id}.${ext}`), Buffer.from(await img.arrayBuffer()));
    out[a.id] = {
      src: `portraits/${a.id}.${ext}`,
      credit: strip(kept.meta.Artist?.value).slice(0, 120) || 'Unknown author',
      license: kept.license,
      licenseUrl: strip(kept.meta.LicenseUrl?.value) || undefined,
      source: kept.info.descriptionurl,
      page: `https://www.wikidata.org/wiki/${item.id}`,
    };
    added++;
    report.push(`${a.id}: ok via ${kept.c.via} · ${kept.c.file} (${kept.license}) · "${kept.described}"`);
  } catch (e) {
    report.push(`${a.id}: error ${e.message}`);
  }
}
await mkdir(dirname(OUT_JSON), { recursive: true });
await writeFile(OUT_JSON, JSON.stringify(out, null, 2) + '\n');
console.log(report.join('\n'));
const total = SEED_ARTISTS.filter((a) => !a.isCustom).length;
console.log(`\nadded ${added} · coverage now ${Object.keys(out).length} of ${total}`);
console.log(`written to ${OUT_JSON}`);
