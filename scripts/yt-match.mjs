// Matching rules shared by find-tracks.mjs and verify-tracks.mjs, so a pick that one accepts the other accepts too.
export const norm = (s) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, 'and').replace(/[^a-z0-9぀-ヿ一-鿿]+/g, ' ').trim();

// Words that mark a version other than the studio recording. ("Lyric Video" on the artist's own channel is the studio audio, so only fan-style "Lyrics" is refused.)
export const BAD = /\b(live|acoustic|session|tiny desk|cover|sped|slowed|remix|lyrics|8d|karaoke|reverb|hour|loop|instrumental|reaction|tutorial|lesson|(?<!album |single |original |lp )version|demo|extended mix|nightcore|bass boosted)\b/;

// Official label channels that upload for these artists (checked by hand against the artist's own links).
export const LABELS = ['innovative leisure', 'ekler', 'secretly canadian', 'claire cottrill', 'lamp youtube official channel', 'corneliusofficial', 'polystartube', 'easy eye sound', 'kakubarhythm', 'night time stories', 'dead oceans', 'xl recordings', 'because music', 'aftermath', 'ninja tune', 'columbia', 'warner music japan', 'moon records', 'stones throw', 'brainfeeder', 'warp records', 'ed banger records', 'daptone records', 'big crown records', 'colemine records', 'strut records', 'analog africa', 'erased tapes', 'deutsche grammophon', 'light in the attic', 'mr bongo', 'far out recordings', 'sub pop', 'jagjaguwar', 'domino', '4ad', 'matador records', 'rhino', 'motown', 'atlantic records', 'island records', 'universal music japan', 'sony music japan', 'victor entertainment', 'speedstar records', 'brownswood recordings', 'blue note records', 'impulse records', 'verve records', 'concord', 'nonesuch', 'smalltown supersound', 'hyperdub', 'virgin records', 'xl recordings', 'epitaph', 'dirty hit', 'awal', 'rca records', 'def jam recordings', 'world circuit records', 'gearbox records', 'captured tracks'];

// Official channels whose name doesn't contain the credited artist name (checked by hand).
export const ALIASES = { 'antonio carlos jobim': ['tom jobim oficial', 'tom jobim topic'], grouper: ['liz harris topic'] };

export function authorMatches(author, artist) {
  if ((ALIASES[norm(artist)] ?? []).includes(norm(author))) return true;
  if (/\b(archive|fan|fans|unofficial)\b/.test(norm(author))) return false; // fan and archive channels aren't official uploads
  const sq = (x) => norm(x).replace(/ /g, '');
  if (LABELS.some((l) => sq(l) === sq(author))) return true; // "DaptoneRecords" = "daptone records"
  const c = norm(author).replace(/ /g, ''), a = norm(artist).replace(/ /g, '');
  const first = norm(artist).split(' ').filter((w) => w.length > 2 && w !== 'the')[0] ?? norm(artist);
  const core = c.replace(/topic$|vevo$|official$|music$/, '');
  return c.includes(a) || c.includes(first.replace(/ /g, '')) || (core.length > 3 && a.includes(core));
}

/** Track title appears in the video title as whole words ("Sun" doesn't match "Sunflower"). */
export function titleHas(videoTitle, track) {
  const t = ` ${norm(videoTitle)} `, tr = norm(track);
  if (!tr) return false;
  return t.includes(` ${tr} `);
}

/** Video title is the studio version: no BAD words outside the track name and artist name. */
export function cleanVersion(videoTitle, track, artist) {
  const rest = ` ${norm(videoTitle)} `.replace(` ${norm(track)} `, ' ').replace(norm(artist), ' ');
  return !BAD.test(rest);
}
