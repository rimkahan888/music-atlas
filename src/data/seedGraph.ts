import type { ArtistNode, BridgeEdge, ClusterId, Mood, Track } from '../types/music.ts';
import generated from './tracks.generated.json' with { type: 'json' };
import positions from './positions.generated.json' with { type: 'json' };
import { NEW_CLUSTERS, EXPANSION_ARTISTS } from './expansion.ts';
import { EXPANSION_BRIDGES } from './expansionBridges.ts';

/** Track data comes only from scripts/find-tracks.mjs (YouTube search + oEmbed check). */
type GeneratedTrack = { artist: string; title: string; youtubeId: string; duration?: string };
const trackData = generated as Record<string, GeneratedTrack[]>;

export const MOODS: { id: Mood; label: string }[] = [
  { id: 'sunny', label: 'Sunny' },
  { id: 'jazzy', label: 'Jazzy' },
  { id: 'late-night', label: 'Late Night' },
  { id: 'instrumental', label: 'Instrumental' },
  { id: 'upbeat', label: 'Upbeat' },
  { id: 'cozy', label: 'Cozy' },
  { id: 'dreamy', label: 'Dreamy' },
  { id: 'nostalgic', label: 'Nostalgic' },
];

export type RealCluster = Exclude<ClusterId, 'home-base'>;
export const CLUSTERS: { id: RealCluster; label: string; lightLabel: string }[] = [
  { id: 'jazz-bossa', label: 'Jazz & Bossa', lightLabel: 'Jazz & Bossa' },
  { id: 'instrumental-groove', label: 'Instrumental Groove', lightLabel: 'Instrumental Groove' },
  { id: 'city-pop', label: 'City Pop', lightLabel: 'City Pop' },
  { id: 'retro-soul', label: 'Retro Soul', lightLabel: 'Retro Soul' },
  { id: 'french-disco', label: 'French Nu-Disco', lightLabel: 'Sunlit Groove' },
  { id: 'dreamy-indie', label: 'Dreamy Indie', lightLabel: 'Dreamy Indie' },
  ...NEW_CLUSTERS.map((c) => ({ ...c, id: c.id as RealCluster })),
];
export const CLUSTER_LABEL: Record<ClusterId, string> = {
  'home-base': 'Home Base',
  ...Object.fromEntries(CLUSTERS.map((c) => [c.id, c.label])),
} as Record<ClusterId, string>;

type Meta = Omit<ArtistNode, 'tracks'> & { notes?: string[] };

const meta: Meta[] = [
  // ── Home Base anchors ───────────────────────────────────────────
  {
    id: 'nujabes', name: 'Nujabes', cluster: 'home-base', leadsInto: 'instrumental-groove', isHomeBase: true,
    genres: ['Jazzhop', 'Instrumental Hip-Hop'], moods: ['late-night', 'instrumental', 'jazzy', 'cozy'], energy: 2, lightness: 4,
    blurb: 'Rain-soft jazz samples over nodding boom-bap. The quiet heart of late-night listening.',
    initialPos: { x: 683, y: 714 },
    notes: ['The definitive Nujabes mood: a looping jazz line you can live inside.'],
  },
  {
    id: 'norah-jones', name: 'Norah Jones', cluster: 'home-base', leadsInto: 'jazz-bossa', isHomeBase: true,
    genres: ['Jazz-Pop', 'Singer-Songwriter'], moods: ['jazzy', 'cozy', 'late-night'], energy: 2, lightness: 4,
    blurb: 'Velvet piano-jazz songwriting, unhurried and warm as a lamp-lit room.',
    initialPos: { x: 573, y: 189 },
    notes: ['The hushed debut single that made jazz-pop feel like home.'],
  },
  {
    id: '90s-pop', name: '90s Pop', cluster: 'home-base', leadsInto: 'french-disco', isHomeBase: true,
    genres: ['Melodic Pop', 'Nostalgic Pop'], moods: ['nostalgic', 'sunny', 'upbeat'], energy: 3, lightness: 5,
    blurb: 'Big, bright hooks from late-90s radio: the melodic sweet tooth behind the whole map.',
    initialPos: { x: 2135, y: 714 },
    notes: ['Swedish sugar-pop with a wink: pure late-90s sunshine.'],
  },
  {
    id: 'indie', name: 'Indie', cluster: 'home-base', leadsInto: 'dreamy-indie', isHomeBase: true,
    genres: ['Alternative', 'Dreamy Indie'], moods: ['dreamy', 'nostalgic', 'sunny'], energy: 3, lightness: 4,
    blurb: 'Jangly, heart-on-sleeve guitar songs: the alternative side of home.',
    initialPos: { x: 1806, y: 826 },
    notes: ['The song that made a generation fall for quiet indie.'],
  },

  // ── Modern Jazz-Pop & Bossa Nova ───────────────────────────────
  {
    id: 'laufey', name: 'Laufey', cluster: 'jazz-bossa',
    genres: ['Jazz-Pop', 'Bossa Nova'], moods: ['jazzy', 'cozy', 'dreamy'], energy: 2, lightness: 4,
    blurb: 'Warm cello-laced jazz vocals with timeless bossa nova sway.',
    initialPos: { x: 878, y: 327 },
    notes: ['A breezy bossa shuffle about falling for a friend.'],
  },
  {
    id: 'getz-gilberto', name: 'Stan Getz & João Gilberto', cluster: 'jazz-bossa',
    genres: ['Bossa Nova', 'Cool Jazz'], moods: ['jazzy', 'sunny', 'cozy'], energy: 2, lightness: 5,
    blurb: 'The 1964 sessions that carried bossa nova from Rio to the world.',
    initialPos: { x: 366, y: 284 },
    notes: ['Breathy tenor sax and a whispered vocal: bossa nova’s calling card.'],
  },
  {
    id: 'bruno-major', name: 'Bruno Major', cluster: 'jazz-bossa',
    genres: ['Jazz-Pop', 'Soft Soul'], moods: ['cozy', 'late-night', 'jazzy'], energy: 2, lightness: 4,
    blurb: 'Tender, guitar-and-piano love songs written like old standards.',
    initialPos: { x: 781, y: 516 },
    notes: ['A small, perfect love song with Chet Baker softness.'],
  },
  {
    id: 'olivia-dean', name: 'Olivia Dean', cluster: 'jazz-bossa',
    genres: ['Soul-Pop', 'Jazz-Pop'], moods: ['sunny', 'upbeat', 'jazzy'], energy: 3, lightness: 5,
    blurb: 'London soul-pop with a jazz-standard heart and a sunlit smile.',
    initialPos: { x: 512, y: 525 },
    notes: ['Horn-kissed, sunny soul that sounds like a good morning.'],
  },
  {
    id: 'gretchen-parlato', name: 'Gretchen Parlato', cluster: 'jazz-bossa',
    genres: ['Vocal Jazz', 'Brazilian Jazz'], moods: ['jazzy', 'late-night', 'dreamy'], energy: 2, lightness: 4,
    blurb: 'Whisper-close vocal jazz steeped in Brazilian rhythm.',
    initialPos: { x: 281, y: 447 },
    notes: ['Intimate, rhythmic vocal jazz that feels like a secret.'],
  },

  // ── Instrumental Groove & Funk ──────────────────────────────────
  {
    id: 'khruangbin', name: 'Khruangbin', cluster: 'instrumental-groove',
    genres: ['Psych-Funk', 'Thai Funk'], moods: ['instrumental', 'sunny', 'late-night'], energy: 3, lightness: 4,
    blurb: 'Texas trio channelling Thai funk, dub and desert psychedelia into hypnotic grooves.',
    initialPos: { x: 403, y: 757 },
    notes: ['Liquid surf-funk guitar over a bass line you can float on.'],
  },
  {
    id: 'uyama-hiroto', name: 'Uyama Hiroto', cluster: 'instrumental-groove',
    genres: ['Jazzhop', 'Nu-Jazz'], moods: ['instrumental', 'late-night', 'jazzy'], energy: 2, lightness: 4,
    blurb: 'Saxophonist and Nujabes collaborator crafting gentle, sax-laced instrumental hip-hop.',
    initialPos: { x: 830, y: 894 },
    notes: ['Mellow sax lines over soft drums: Nujabes’ sound, carried on.'],
  },
  {
    id: 'hermanos-gutierrez', name: 'Hermanos Gutiérrez', cluster: 'instrumental-groove',
    genres: ['Cinematic Guitar', 'Latin Instrumental'], moods: ['instrumental', 'dreamy', 'late-night'], energy: 2, lightness: 3,
    blurb: 'Two brothers, two guitars: wordless, sun-bleached desert westerns.',
    initialPos: { x: 403, y: 1109 },
    notes: ['Twin reverb guitars painting a slow desert sunset.'],
  },
  {
    id: 'badbadnotgood', name: 'BADBADNOTGOOD', cluster: 'instrumental-groove',
    genres: ['Jazz', 'Instrumental Hip-Hop'], moods: ['instrumental', 'jazzy', 'late-night'], energy: 3, lightness: 3,
    blurb: 'Toronto jazz band that plays hip-hop with the looseness of a late-night session.',
    initialPos: { x: 281, y: 929 },
    notes: ['A slow-burn soul ballad from a jazz band at its most tender.'],
  },
  {
    id: 'tom-misch', name: 'Tom Misch', cluster: 'instrumental-groove',
    genres: ['Jazz-Funk', 'Bedroom Soul'], moods: ['sunny', 'upbeat', 'jazzy'], energy: 3, lightness: 5,
    blurb: 'South London guitarist mixing jazz chords, disco bounce and soft beats.',
    initialPos: { x: 708, y: 1075 },
    notes: ['Bright guitar licks and a lazy groove: pure sunshine funk.'],
  },

  // ── Japanese City Pop & Shibuya-kei ─────────────────────────────
  {
    id: 'lamp', name: 'Lamp', cluster: 'city-pop',
    genres: ['Shibuya-kei', 'Japanese Soft Rock'], moods: ['dreamy', 'cozy', 'nostalgic'], energy: 2, lightness: 4,
    blurb: 'Tokyo trio of hazy bossa, soft AOR and wistful twin vocals.',
    initialPos: { x: 1366, y: 224 },
    notes: ['Gentle bossa-pop with the nostalgia of an old photograph.'],
  },
  {
    id: 'tatsuro-yamashita', name: 'Tatsuro Yamashita', cluster: 'city-pop',
    genres: ['City Pop', 'AOR'], moods: ['sunny', 'upbeat', 'nostalgic'], energy: 4, lightness: 5,
    blurb: 'The architect of 80s city pop: glossy guitars, bright horns and coastal drives.',
    initialPos: { x: 1635, y: 146 },
    notes: ['A sparkling guitar intro that defines city pop.'],
  },
  {
    id: 'cero', name: 'cero', cluster: 'city-pop',
    genres: ['Tokyo Indie', 'Neo City Pop'], moods: ['late-night', 'upbeat', 'dreamy'], energy: 3, lightness: 4,
    blurb: 'Modern Tokyo band folding soul, jazz and city pop into dreamy, restless grooves.',
    initialPos: { x: 1867, y: 249 },
    notes: ['Night-drive neo city pop with a soulful swing.'],
  },
  {
    id: 'ichiko-aoba', name: 'Ichiko Aoba', cluster: 'city-pop',
    genres: ['Japanese Folk', 'Chamber Folk'], moods: ['dreamy', 'cozy', 'late-night'], energy: 1, lightness: 4,
    blurb: 'Nylon-string guitar and a voice like breath on glass: quiet, luminous folk.',
    initialPos: { x: 1440, y: 421 },
    notes: ['Delicate finger-picking and a near-whisper of a voice.'],
  },
  {
    id: 'cornelius', name: 'Cornelius', cluster: 'city-pop',
    genres: ['Shibuya-kei', 'Experimental Pop'], moods: ['dreamy', 'upbeat', 'sunny'], energy: 3, lightness: 4,
    blurb: 'Shibuya-kei pioneer building playful, meticulous pop out of sound and silence.',
    initialPos: { x: 1769, y: 413 },
    notes: ['A sparkling, stereo-panned pop daydream.'],
  },

  // ── Warm Retro-Soul & Acoustic R&B ──────────────────────────────
  {
    id: 'leon-bridges', name: 'Leon Bridges', cluster: 'retro-soul',
    genres: ['Retro Soul', 'Gospel Soul'], moods: ['cozy', 'nostalgic', 'late-night'], energy: 2, lightness: 4,
    blurb: 'Texas crooner reviving the warmth of 60s soul with a modern ache.',
    initialPos: { x: 1122, y: 920 },
    notes: ['A hushed, gospel-tinged prayer of a song.'],
  },
  {
    id: 'anderson-paak', name: 'Anderson .Paak', cluster: 'retro-soul',
    genres: ['Soul', 'Funk', 'R&B'], moods: ['sunny', 'upbeat', 'cozy'], energy: 3, lightness: 4,
    blurb: 'Singing drummer with a raspy grin; here at his mellowest, most soulful.',
    initialPos: { x: 1342, y: 843 },
    notes: ['Smooth, Motown-indebted soul from his gentlest side.'],
  },
  {
    id: 'cleo-sol', name: 'Cleo Sol', cluster: 'retro-soul',
    genres: ['Neo-Soul', 'Acoustic R&B'], moods: ['cozy', 'sunny', 'dreamy'], energy: 2, lightness: 5,
    blurb: 'London neo-soul of rare tenderness: strings, soft drums and healing lyrics.',
    initialPos: { x: 1574, y: 955 },
    notes: ['A warm, string-laced soul hug.'],
  },
  {
    id: 'lianne-la-havas', name: 'Lianne La Havas', cluster: 'retro-soul',
    genres: ['Soul', 'Folk-Soul'], moods: ['cozy', 'jazzy', 'late-night'], energy: 2, lightness: 4,
    blurb: 'Guitar-and-voice soul with jazz phrasing and gospel lift.',
    initialPos: { x: 1464, y: 1135 },
    notes: ['Intimate guitar soul with a voice that blooms.'],
  },
  {
    id: 'michael-kiwanuka', name: 'Michael Kiwanuka', cluster: 'retro-soul',
    genres: ['Psychedelic Soul', 'Folk-Soul'], moods: ['late-night', 'nostalgic', 'cozy'], energy: 2, lightness: 3,
    blurb: 'Searching, widescreen soul with 70s warmth and a folk singer’s heart.',
    initialPos: { x: 1147, y: 1109 },
    notes: ['A slow-building, cinematic soul epic.'],
  },

  // ── French Nu-Disco & Breezy Synth-Pop ──────────────────────────
  {
    id: 'limperatrice', name: 'L’Impératrice', cluster: 'french-disco',
    genres: ['French Nu-Disco', 'Synth-Funk'], moods: ['upbeat', 'sunny', 'dreamy'], energy: 4, lightness: 5,
    blurb: 'Parisian six-piece of silky synths, slinky bass and airy French vocals.',
    initialPos: { x: 2562, y: 327 },
    notes: ['A sleek, sunlit nu-disco glide.'],
  },
  {
    id: 'parcels', name: 'Parcels', cluster: 'french-disco',
    genres: ['Indie-Disco', 'Electro-Funk'], moods: ['sunny', 'upbeat', 'nostalgic'], energy: 4, lightness: 5,
    blurb: 'Sun-drenched electro-funk and warm analog grooves.',
    initialPos: { x: 2294, y: 387 },
    notes: ['A tight, sunny disco-funk groove built for dancing slowly.'],
  },
  {
    id: 'phoenix', name: 'Phoenix', cluster: 'french-disco',
    genres: ['French Indie Pop', 'Synth-Pop'], moods: ['upbeat', 'sunny', 'nostalgic'], energy: 4, lightness: 5,
    blurb: 'Versailles band of glittering guitar-synth hooks and effortless cool.',
    initialPos: { x: 2782, y: 447 },
    notes: ['Glittering synth-guitar pop with a rush of joy.'],
  },
  {
    id: 'air', name: 'Air', cluster: 'french-disco',
    genres: ['French Electronic', 'Space Pop'], moods: ['dreamy', 'late-night', 'instrumental'], energy: 2, lightness: 4,
    blurb: 'Versailles duo of vintage synths and velvet, cinematic daydreams.',
    initialPos: { x: 2684, y: 628 },
    notes: ['A gliding, retro-futurist instrumental classic.'],
  },
  {
    id: 'polo-pan', name: 'Polo & Pan', cluster: 'french-disco',
    genres: ['Tropical Electronic', 'French Pop'], moods: ['sunny', 'dreamy', 'upbeat'], energy: 3, lightness: 5,
    blurb: 'Parisian duo of exotic, sun-dappled electronic pop.',
    initialPos: { x: 2391, y: 602 },
    notes: ['Lush, jungle-tinted electronic pop that feels like a holiday.'],
  },

  // ── Dreamy & Cozy Indie-Pop ─────────────────────────────────────
  {
    id: 'men-i-trust', name: 'Men I Trust', cluster: 'dreamy-indie',
    genres: ['Dream Pop', 'Indie-Pop'], moods: ['dreamy', 'cozy', 'late-night'], energy: 2, lightness: 4,
    blurb: 'Montreal trio of hushed vocals, chorus-soaked guitar and gentle grooves.',
    initialPos: { x: 2013, y: 946 },
    notes: ['A soft, low-lit groove with whispered vocals.'],
  },
  {
    id: 'clairo', name: 'Clairo', cluster: 'dreamy-indie',
    genres: ['Bedroom Pop', 'Soft Rock'], moods: ['dreamy', 'cozy', 'nostalgic'], energy: 2, lightness: 4,
    blurb: 'Diary-honest songwriting that grew from bedroom pop into warm 70s soft rock.',
    initialPos: { x: 2294, y: 877 },
    notes: ['Woozy, vintage-tinted soft pop.'],
  },
  {
    id: 'beabadoobee', name: 'beabadoobee', cluster: 'dreamy-indie',
    genres: ['Indie-Pop', 'Acoustic Indie'], moods: ['cozy', 'dreamy', 'sunny'], energy: 2, lightness: 5,
    blurb: 'Soft-spoken indie songs, here at their gentlest and most acoustic.',
    initialPos: { x: 2538, y: 989 },
    notes: ['A tiny, tender acoustic love song.'],
  },
  {
    id: 'faye-webster', name: 'Faye Webster', cluster: 'dreamy-indie',
    genres: ['Indie Folk', 'Soft Pop'], moods: ['cozy', 'late-night', 'dreamy'], energy: 2, lightness: 4,
    blurb: 'Atlanta songwriter of pedal steel, lazy grooves and wry heartache.',
    initialPos: { x: 2416, y: 1170 },
    notes: ['Pedal steel and a shrug: deliciously laid-back.'],
  },
  {
    id: 'mac-demarco', name: 'Mac DeMarco', cluster: 'dreamy-indie',
    genres: ['Slacker Pop', 'Jangle Pop'], moods: ['dreamy', 'sunny', 'nostalgic'], energy: 2, lightness: 4,
    blurb: 'Wobbly, chorus-drenched guitar pop with a goofy, gentle heart.',
    initialPos: { x: 2123, y: 1135 },
    notes: ['Warbly synths and soft-rock haze: slacker pop at its dreamiest.'],
  },
];

// The expanded atlas (src/data/expansion.ts). Positions for every artist come from scripts/layout-positions.ts.
for (const e of EXPANSION_ARTISTS)
  meta.push({ id: e.id, name: e.name, cluster: e.cluster as RealCluster, genres: e.genres, moods: e.moods, energy: e.energy, lightness: e.lightness, blurb: e.blurb });

/** Where the original 34 were hand-placed; the position script keeps their arrangement. */
export const ANCHORS: Record<string, { x: number; y: number }> = Object.fromEntries(meta.filter((m) => m.initialPos).map((m) => [m.id, m.initialPos!]));
const POS = positions as Record<string, { x: number; y: number }>;

function buildTracks(m: Meta): Track[] {
  const list = (trackData[m.id] ?? []).slice(0, 3);
  return list.map((t, i) => ({
    id: `${m.id}--${i + 1}`,
    title: t.title,
    youtubeId: t.youtubeId,
    duration: t.duration,
    vibeNote: m.notes?.[i],
    artist: m.isHomeBase && t.artist !== m.name ? t.artist : undefined,
  }));
}

const ORIGINAL = new Set(Object.keys(ANCHORS));
/** Expansion artists that ended with fewer than two verified tracks are left out (listed for the report). */
export const DROPPED: string[] = meta.filter((m) => !ORIGINAL.has(m.id) && (trackData[m.id]?.length ?? 0) < 2).map((m) => m.id);
const dropped = new Set(DROPPED);

export const SEED_ARTISTS: ArtistNode[] = meta
  .filter((m) => !dropped.has(m.id))
  .map(({ notes: _notes, ...m }) => ({ ...m, initialPos: POS[m.id] ?? m.initialPos, tracks: buildTracks({ ...m, notes: _notes }) }));

type B = [string, string, 1 | 2 | 3, string, string];
const bridgeRows: B[] = [
  // Home Base outward
  ['norah-jones', 'laufey', 1, 'Warm intimate vocals meet classic bossa nova swing.', 'warm vocals → bossa swing'],
  ['norah-jones', 'getz-gilberto', 1, 'Hushed, late-night jazz phrasing traced back to its bossa nova source.', 'hushed jazz → bossa roots'],
  ['norah-jones', 'bruno-major', 1, 'Piano-led songwriting with the same soft, unhurried warmth.', 'soft piano → tender croon'],
  ['nujabes', 'khruangbin', 2, 'Hypnotic instrumental grooves, trading hip-hop drums for sunny Thai-funk guitar.', 'hip-hop drums → thai-funk guitar'],
  ['nujabes', 'uyama-hiroto', 1, 'Uyama was Nujabes’ closest collaborator: the same sax-laced, rain-soft jazzhop.', 'jazzhop → its co-author'],
  ['nujabes', 'badbadnotgood', 2, 'Sample-based jazzhop to a live band that plays hip-hop like jazz.', 'sampled jazz → live jazz'],
  ['nujabes', 'norah-jones', 2, 'Both turn jazz into something you can rest inside.', 'rainy jazzhop → velvet jazz'],
  ['90s-pop', 'phoenix', 2, 'Big, sunny hooks carried into glittering French indie pop.', '90s hooks → french pop'],
  ['90s-pop', 'clairo', 2, 'Soft-rock melodies that owe plenty to late-90s radio pop.', '90s radio → bedroom pop'],
  ['90s-pop', 'limperatrice', 2, 'Glossy, melodic pop given a dance-floor lift.', 'pop gloss → nu-disco'],
  ['90s-pop', 'anderson-paak', 3, 'Radio-friendly hooks with a warm groove underneath.', 'pop hooks → mellow funk'],
  ['indie', 'men-i-trust', 2, 'Indie’s dreamier side, slowed down and softened.', 'indie → dream pop'],
  ['indie', 'beabadoobee', 1, 'Guitar-led indie with a tender acoustic side.', 'indie → acoustic indie'],
  ['indie', 'cero', 2, 'Inventive guitar-band pop, Tokyo edition.', 'indie rock → tokyo indie'],
  ['indie', 'phoenix', 2, 'Phoenix helped define the sound of 2000s indie pop.', 'indie → french indie'],
  ['indie', '90s-pop', 2, 'Two halves of home: jangly guitars and pop nostalgia.', 'indie → 90s pop'],

  // Jazz & Bossa
  ['laufey', 'getz-gilberto', 1, 'Laufey’s bossa leanings lead straight back to the Getz/Gilberto sessions.', 'modern bossa → the originals'],
  ['laufey', 'bruno-major', 1, 'Two young crooners writing standards-style love songs.', 'new standards → tender croon'],
  ['laufey', 'olivia-dean', 1, 'Retro-minded songwriting with warm soul and sunny horns.', 'warm soul → sunlit groove'],
  ['getz-gilberto', 'gretchen-parlato', 1, 'Breathy, whispered Brazilian phrasing carried into modern jazz.', 'bossa whisper → modern jazz'],
  ['gretchen-parlato', 'olivia-dean', 1, 'Supple vocal jazz meets soulful pop polish.', 'vocal jazz → soul pop'],
  ['olivia-dean', 'bruno-major', 1, 'London soul-pop and bedroom standards share a jazz heart.', 'soul pop → jazz heart'],

  // Jazz & Bossa outward
  ['olivia-dean', 'parcels', 2, 'Feel-good soul-pop sliding into breezy analog disco.', 'soul pop → sunlit disco'],
  ['laufey', 'lamp', 2, 'Wistful chamber-jazz vocals meet Lamp’s bossa-tinged Tokyo softness.', 'chamber jazz → tokyo bossa'],
  ['hermanos-gutierrez', 'getz-gilberto', 3, 'Latin-rooted, nylon-string melancholy, decades apart.', 'desert guitar → bossa guitar'],
  ['lianne-la-havas', 'norah-jones', 2, 'Guitar-and-voice soul with jazz phrasing.', 'jazz soul → velvet jazz'],
  ['cleo-sol', 'olivia-dean', 2, 'Warm British soul with understated grace.', 'velvet soul → soul pop'],

  // Instrumental Groove
  ['khruangbin', 'hermanos-gutierrez', 1, 'Reverb-soaked guitar, wordless and widescreen.', 'thai funk → desert guitar'],
  ['khruangbin', 'badbadnotgood', 1, 'Two trios built on telepathic, laid-back grooves.', 'trio groove → jazz groove'],
  ['badbadnotgood', 'tom-misch', 1, 'Jazz-schooled players crossing into hip-hop and soul.', 'live jazz → bedroom funk'],
  ['tom-misch', 'uyama-hiroto', 1, 'Mellow jazz chords over soft, nodding beats.', 'jazzy beats → sax hush'],
  ['tom-misch', 'cleo-sol', 2, 'South London’s jazz-soul scene, warm and unhurried.', 'london funk → london soul'],
  ['tom-misch', 'parcels', 2, 'Clean, funky guitar lines that bounce.', 'funk guitar → disco guitar'],
  ['khruangbin', 'leon-bridges', 2, 'They recorded the Texas Sun EP together: dusty funk meets velvet soul.', 'thai funk → texas soul'],
  ['uyama-hiroto', 'lamp', 2, 'Japanese acts with a soft, rain-on-window jazz palette.', 'tokyo jazzhop → tokyo bossa'],
  ['lamp', 'khruangbin', 3, 'Hazy, nostalgic Japanese soft rock into psychedelic Thai-funk haze.', 'tokyo haze → thai funk'],

  // City Pop
  ['lamp', 'tatsuro-yamashita', 1, 'Lamp’s floaty AOR descends directly from Yamashita’s city pop.', 'soft AOR → city pop gold'],
  ['tatsuro-yamashita', 'cero', 1, 'Tokyo groove music, forty years apart.', '80s city pop → modern tokyo'],
  ['cero', 'cornelius', 1, 'Playful, genre-hopping Tokyo pop craft.', 'tokyo pop → shibuya-kei'],
  ['cornelius', 'ichiko-aoba', 1, 'Japanese artists who make space and silence part of the song.', 'sound collage → hushed folk'],
  ['ichiko-aoba', 'lamp', 1, 'Whisper-soft vocals and delicate acoustic guitar.', 'hushed folk → soft bossa'],
  ['cornelius', 'air', 2, 'Meticulous, playful studio pop from Tokyo and Versailles.', 'shibuya-kei → french space-pop'],
  ['tatsuro-yamashita', 'parcels', 2, 'Glossy, sun-bright groove pop.', 'city pop → disco funk'],
  ['mac-demarco', 'tatsuro-yamashita', 2, 'Mac’s wobbly soft rock borrows openly from Japan’s 70s–80s pop.', 'slacker pop → city pop'],
  ['men-i-trust', 'lamp', 2, 'Dreamy, low-key grooves with breathy vocals.', 'dream pop → tokyo softness'],

  // French Nu-Disco
  ['parcels', 'limperatrice', 1, 'Shimmering live-band disco with French-touch polish.', 'aussie disco → french disco'],
  ['limperatrice', 'polo-pan', 1, 'Breezy French electronic pop with tropical colour.', 'nu-disco → tropical electro'],
  ['polo-pan', 'air', 1, 'French electronic dreamers with a cinematic streak.', 'tropical electro → space pop'],
  ['air', 'phoenix', 1, 'Both from Versailles: soft-focus French pop.', 'versailles → versailles'],
  ['phoenix', 'parcels', 1, 'Bright, bouncy guitar pop built for summer.', 'french indie → disco pop'],

  // Retro Soul
  ['leon-bridges', 'michael-kiwanuka', 1, 'Vintage soul tones with a modern, searching heart.', 'retro soul → psych soul'],
  ['michael-kiwanuka', 'lianne-la-havas', 1, 'British soul singers with folk and gospel roots.', 'folk soul → guitar soul'],
  ['lianne-la-havas', 'cleo-sol', 1, 'Intimate London neo-soul.', 'guitar soul → velvet soul'],
  ['cleo-sol', 'anderson-paak', 1, 'Warm, live-instrument R&B.', 'velvet soul → mellow funk'],
  ['anderson-paak', 'leon-bridges', 1, 'Two voices reviving classic soul from different angles.', 'mellow funk → classic soul'],
  ['anderson-paak', 'badbadnotgood', 2, 'Drummer-led soul with live-jazz energy.', 'soul funk → live jazz'],

  // Dreamy Indie
  ['men-i-trust', 'clairo', 1, 'Soft-focus bedroom pop with hushed vocals.', 'dream pop → bedroom pop'],
  ['clairo', 'beabadoobee', 1, 'Diary-honest indie songwriters.', 'bedroom pop → acoustic indie'],
  ['beabadoobee', 'faye-webster', 1, 'Gentle, lo-fi guitar confessions.', 'acoustic indie → pedal steel'],
  ['faye-webster', 'mac-demarco', 1, 'Woozy, laid-back guitar pop.', 'lazy steel → slacker pop'],
  ['mac-demarco', 'men-i-trust', 1, 'Chorus-drenched guitar and mellow grooves.', 'slacker pop → dream pop'],
  ['men-i-trust', 'air', 2, 'Dreamy synth textures and breathy vocals.', 'dream pop → space pop'],
  ['michael-kiwanuka', 'men-i-trust', 3, 'Slow-burning, late-night warmth from soul to dream pop.', 'psych soul → dream pop'],
];

export const SEED_BRIDGES: BridgeEdge[] = [...bridgeRows, ...EXPANSION_BRIDGES].filter(([a, b]) => !dropped.has(a) && !dropped.has(b)).map(([source, target, distance, reason, short]) => ({
  id: `${source}__${target}`,
  source,
  target,
  distance,
  reason,
  short,
}));

export function clusterOf(a: ArtistNode): RealCluster {
  return a.cluster === 'home-base' ? (a.leadsInto ?? 'jazz-bossa') : a.cluster;
}
