import { useState } from 'react';
import type { ArtistNode } from '../types/music.ts';
import { ytThumb } from '../player/youtube.ts';
import { clusterOf } from '../data/seedGraph.ts';
import portraits from '../data/portraits.generated.json' with { type: 'json' };

export interface PortraitCredit {
  src: string;
  credit: string;
  license: string;
  licenseUrl?: string;
  source: string;
  page: string;
}
const PORTRAITS = portraits as Record<string, PortraitCredit>;
/** Freely licensed artist photo saved at build time by scripts/find-portraits.mjs, if there is one. */
export const portraitFor = (id: string): PortraitCredit | undefined => PORTRAITS[id];

/**
 * Artist portrait: a freely licensed photo (Wikimedia Commons, saved into the build) when there is one,
 * otherwise the first track's YouTube thumbnail, monogram on error. Pass `trackIndex` to show that
 * track's own thumbnail instead (dock, queue, history).
 */
export function Portrait({
  artist,
  size,
  shape = 'circle',
  trackIndex,
  className = '',
  radius,
}: {
  artist: ArtistNode;
  size: number | string;
  shape?: 'circle' | 'square';
  trackIndex?: number;
  className?: string;
  radius?: number;
}) {
  const id = artist.tracks[trackIndex ?? 0]?.youtubeId ?? artist.tracks[0]?.youtubeId;
  const photo = trackIndex === undefined ? portraitFor(artist.id) : undefined;
  const [failed, setFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const r = shape === 'circle' ? '50%' : `${radius ?? 10}px`;
  const initials = artist.name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  const style = { width: size, height: size, borderRadius: r };
  if (!id || failed) {
    return (
      <div
        className={`grid place-items-center shrink-0 font-display ${className}`}
        style={{ ...style, background: `var(--c-${clusterOf(artist)})`, color: 'var(--text)', fontSize: typeof size === 'number' ? size * 0.36 : 16 }}
        aria-hidden
      >
        {initials}
      </div>
    );
  }
  if (photo && !photoFailed) {
    return (
      <div className={`relative shrink-0 overflow-hidden ${className}`} style={{ ...style, background: 'var(--panel-2)' }}>
        <img
          src={`${import.meta.env.BASE_URL}${photo.src}`}
          alt=""
          draggable={false}
          loading="lazy"
          onError={() => setPhotoFailed(true)}
          className="absolute inset-0 h-full w-full"
          style={{ objectFit: 'cover', objectPosition: '50% 22%' }}
        />
      </div>
    );
  }
  // hqdefault is a 4:3 frame holding 16:9 video (bars top and bottom): crop to the centre square of the picture.
  return (
    <div className={`relative shrink-0 overflow-hidden ${className}`} style={{ ...style, background: 'var(--panel-2)' }}>
      <img
        src={ytThumb(id)}
        alt=""
        draggable={false}
        loading="lazy"
        onError={() => setFailed(true)}
        className="absolute max-w-none"
        style={{ height: '133.4%', width: 'auto', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />
    </div>
  );
}
