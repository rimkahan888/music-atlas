import type { ArtistNode } from '../types/music.ts';

/**
 * What counts as an artist. "90s Pop" and "Indie" are genre anchors: home bases built from tracks by many different
 * artists (each track names its own artist). They stay on the map and in the dock as places to start, but they are
 * not artists, so every count in the app (progress chip, passport, welcome, grid, compass, map labels) leaves them out.
 */
export const isGenreAnchor = (a: ArtistNode) => a.cluster === 'home-base' && a.tracks.some((t) => !!t.artist);
export const isArtist = (a: ArtistNode) => !isGenreAnchor(a);
