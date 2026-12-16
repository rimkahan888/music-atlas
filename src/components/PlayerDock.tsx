import { useState } from 'react';
import { Bookmark, Dice5, ExternalLink, Heart, Maximize2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { usePlayer } from '../player/PlayerContext.tsx';
import { useAtlas } from '../state/AtlasContext.tsx';
import { Waveform } from './Waveform.tsx';
import { Portrait } from './Portrait.tsx';
import { spotifySearch, ytMusicSearch, ytWatchUrl } from '../player/youtube.ts';
import { setTrayCollapsed, useActiveSlot, useTrayCollapsed } from '../player/PlayerSurface.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { DOCK_DARK_H } from '../layout.ts';
import type { ArtistNode } from '../types/music.ts';

export const DOCK_HEIGHT_DARK = DOCK_DARK_H;

/** Home-base quick starts + Surprise me, used by the empty dock and the phone mini player. */
import { ForYouList, useForYou } from './ForYou.tsx';

export function useQuickStart() {
  const atlas = useAtlas();
  const player = usePlayer();
  const playArtist = (a: ArtistNode) => {
    const q = atlas.queueForArtist(a);
    if (!q.length) return;
    player.play(q[0], q);
    atlas.markHeard(a.id);
  };
  const surprise = () => {
    const a = atlas.surprisePick();
    atlas.select(a.id);
    atlas.focusNode(a.id);
    playArtist(a);
  };
  return { homes: atlas.homes, playArtist, surprise };
}

/** Route stepper: one numbered step per stop, the playing one lit; clicking a step plays from there. */
export function RouteStepper({ light = false, size = 28 }: { light?: boolean; size?: number }) {
  const atlas = useAtlas();
  const p = usePlayer();
  const { route, byId } = atlas;
  if (!route) return null;
  const item = p.current;
  const step = item && p.isRoute ? (item.routeStep ?? -1) : -1;
  return (
    <ol className="flex shrink-0 items-center font-mono tabular" aria-label="Route progress" style={{ fontSize: size * 0.5 }}>
      {route.nodeIds.map((id, i) => (
        <li key={id} className="flex items-center">
          {i > 0 && <span aria-hidden className="h-px w-2.5" style={{ background: light ? 'rgba(250,251,250,.3)' : 'var(--border)' }} />}
          <button
            className="grid place-items-center rounded-full"
            title={`Play stop ${i + 1}: ${byId.get(id)?.name}`}
            aria-label={`Play stop ${i + 1}: ${byId.get(id)?.name}`}
            aria-current={step === i ? 'step' : undefined}
            onClick={() => {
              p.playQueue(atlas.queueForRoute(route), i, { route: true });
              atlas.markHeard(id);
            }}
            style={{
              width: size,
              height: size,
              ...(step === i
                ? { background: 'var(--accent-2)', color: 'var(--accent-2-ink)', boxShadow: '0 0 12px color-mix(in srgb, var(--accent-2) 55%, transparent)' }
                : { color: light ? 'var(--dock-text-2)' : 'var(--text-2)', boxShadow: `inset 0 0 0 1px ${light ? 'rgba(250,251,250,.35)' : 'var(--border)'}` }),
            }}
          >
            {i + 1}
          </button>
        </li>
      ))}
    </ol>
  );
}

function EmptyDock({ light }: { light: boolean }) {
  const { homes, playArtist, surprise } = useQuickStart();
  const picks = useForYou();
  const chip = light
    ? 'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13.5px] transition-colors hover:bg-white/10'
    : 'flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[14.5px] transition-colors hover:border-[var(--accent)]';
  return (
    <>
      {!light && (
        <div className="flex min-w-0 shrink items-center gap-3.5" style={{ width: picks.length ? 560 : 430 }}>
          <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-md" style={{ background: 'var(--panel)', border: '1px solid var(--border)' }} aria-hidden>
            <span className="grid h-5 w-5 place-items-center rounded-full" style={{ boxShadow: 'inset 0 0 0 1.5px var(--text-2)' }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--accent)' }} /></span>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[16px]" style={{ fontWeight: 600 }}>Nothing playing yet</div>
            {picks.length ? (
              <div className="mt-1 flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-wider text-ink-2">For you</span>
                <ForYouList picks={picks} compact />
              </div>
            ) : (
              <div className="truncate text-[13px] text-ink-2">Start from one of your home bases, or let the map pick.</div>
            )}
          </div>
        </div>
      )}
      <div className={`flex min-w-0 flex-1 items-center gap-2 overflow-hidden ${light ? '' : 'justify-center'}`} role="group" aria-label="Play a home base">
        {homes.map((h) => (
          <button key={h.id} className={chip} onClick={() => playArtist(h)} title={`Play ${h.name}`} style={light ? { color: 'var(--dock-text)', boxShadow: 'inset 0 0 0 1px rgba(250,251,250,.22)' } : { border: '1px solid var(--border)', color: 'var(--text)' }}>
            <Play size={light ? 11 : 12} fill="var(--accent-2)" color="var(--accent-2)" strokeWidth={0} />
            {h.name}
          </button>
        ))}
      </div>
      <button
        onClick={surprise}
        className={`flex shrink-0 items-center gap-2 rounded-full ${light ? 'h-10 px-4 text-[14px]' : 'h-11 px-6 text-[15px]'}`}
        style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink)', fontWeight: 600 }}
        title="Play a random artist you haven’t heard yet"
      >
        <Dice5 size={15} /> Surprise me
      </button>
    </>
  );
}

/** Dock thumbnail: shows the artwork; click to bring the video tray back or fold it away (folding pauses). */
function TrayToggle({ size, children }: { size: number; children: React.ReactNode }) {
  const p = usePlayer();
  const collapsed = useTrayCollapsed();
  const slot = useActiveSlot();
  const inCard = slot === 'card';
  const label = inCard ? 'Video is in the artist card' : collapsed ? 'Show video' : 'Fold video away (pauses)';
  return (
    <button
      className="group relative shrink-0 overflow-hidden rounded-md focus-square"
      style={{ width: size, height: size }}
      aria-label={label}
      title={label}
      disabled={inCard}
      onClick={() => {
        if (collapsed) setTrayCollapsed(false);
        else {
          p.pause();
          setTrayCollapsed(true);
        }
      }}
    >
      {children}
      {!inCard && (
        <span className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-sm" style={{ background: 'rgba(0,0,0,.55)', color: '#fff' }} aria-hidden>
          <Maximize2 size={9} />
        </span>
      )}
    </button>
  );
}

const fmt = (s: number) => {
  if (!isFinite(s) || s <= 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

function ErrorNote({ id, compact }: { id: string; compact?: boolean }) {
  const { isRoute, current } = usePlayer();
  const alts = !!current?.alts?.length;
  return (
    <div role="status" className={`flex min-w-0 items-center gap-3 ${compact ? 'text-[13px]' : 'text-sm'}`} style={{ color: 'var(--dock-text-2)' }}>
      <span className="truncate">This one won’t play here · {alts ? 'trying another track' : isRoute ? 'skipping to the next stop' : 'moving on'}.</span>
      <a href={ytWatchUrl(id)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 underline-offset-2 hover:underline" style={{ color: 'var(--accent-2)' }}>
        Open on YouTube <ExternalLink size={13} />
      </a>
    </div>
  );
}

function ListenElsewhere({ q }: { q: string }) {
  const link = 'rounded-full px-2.5 py-1 text-[12px] transition-colors hover:text-[var(--dock-text)]';
  return (
    <div className="flex items-center gap-0.5" style={{ color: 'var(--dock-text-2)' }}>
      <a className={link} href={spotifySearch(q)} target="_blank" rel="noreferrer" title="Open in Spotify">Spotify</a>
      <a className={link} href={ytMusicSearch(q)} target="_blank" rel="noreferrer" title="Open in YouTube Music">YT Music</a>
    </div>
  );
}

export function PlayerDock({ tiny = false }: { tiny?: boolean }) {
  const p = usePlayer();
  const layout = useLayout();
  const { theme, byId, route, isFavTrack, toggleFavTrack, isFavorite, toggleFavorite, select } = useAtlas();
  const item = p.current;
  const artist = item ? byId.get(item.artistId) : undefined;
  const progress = p.duration ? p.time / p.duration : 0;
  const seekFrac = (f: number) => p.duration && p.seek(f * p.duration);
  const [hoverVol, setHoverVol] = useState(false);
  const picks = useForYou();

  const playBtn = (size: number, bg: string, ink: string) => (
    <button
      onClick={p.toggle}
      disabled={!item}
      aria-label={p.playing ? 'Pause' : 'Play'}
      title={p.playing ? 'Pause (Space)' : 'Play (Space)'}
      className="grid shrink-0 place-items-center rounded-full transition-transform active:scale-95 disabled:opacity-50"
      style={{ width: size, height: size, background: bg, color: ink, boxShadow: theme === 'dark' ? '0 0 18px color-mix(in srgb, var(--accent) 35%, transparent)' : '0 4px 14px rgba(232,146,58,.35)' }}
    >
      {p.playing ? <Pause size={size * 0.4} fill="currentColor" strokeWidth={0} /> : <Play size={size * 0.4} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
    </button>
  );
  const title = item ? `${item.artistName} — ${item.track.title}` : 'Pick a track to start listening';
  const routeStep = item && p.isRoute ? (item.routeStep ?? -1) : -1;
  const subline = item ? (routeStep >= 0 && route ? `Stop ${routeStep + 1} of ${route.nodeIds.length} · ${route.name}` : artist?.genres.slice(0, 2).join(' · ')) : '';

  const volume = (
    <div className="relative flex items-center" onMouseEnter={() => setHoverVol(true)} onMouseLeave={() => setHoverVol(false)} onFocus={() => setHoverVol(true)} onBlur={() => setHoverVol(false)}>
      <button onClick={p.toggleMute} aria-label={p.muted ? 'Unmute' : 'Mute'} title={p.muted ? 'Unmute' : 'Mute'} className="grid h-9 w-9 place-items-center rounded-full" style={{ color: 'var(--dock-text-2)' }}>
        {p.muted || p.volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={p.muted ? 0 : p.volume}
        onChange={(e) => p.setVolume(Number(e.target.value))}
        aria-label="Volume"
        className="transition-all"
        style={{ width: hoverVol ? 80 : 0, opacity: hoverVol ? 1 : 0, marginLeft: hoverVol ? 4 : 0 }}
      />
    </div>
  );

  if (theme === 'dark') {
    return (
      <footer
        className={`absolute inset-x-0 bottom-0 z-30 flex items-center ${tiny ? 'gap-3 px-3' : 'gap-5 px-5'}`}
        style={{ height: DOCK_HEIGHT_DARK, background: 'var(--dock-bg)', borderTop: '1px solid var(--border)' }}
        aria-label="Player"
      >
        {!item ? (
          <EmptyDock light={false} />
        ) : (
          <>
            {tiny && (
              <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: 'var(--border)' }} aria-hidden>
                <div className="h-full" style={{ width: `${progress * 100}%`, background: 'var(--accent)' }} />
              </div>
            )}
            <div className={`flex min-w-0 items-center ${tiny ? 'flex-1 gap-2.5' : 'gap-3.5'}`} style={tiny ? undefined : { width: 320 }}>
              {artist && (
                <TrayToggle size={tiny ? 44 : 54}>
                  <Portrait artist={artist} size={tiny ? 44 : 54} shape="square" radius={6} trackIndex={artist.tracks.findIndex((t) => t.id === item.track.id)} />
                </TrayToggle>
              )}
              <button className="min-w-0 text-left focus-square" onClick={() => artist && select(artist.id)} aria-label={artist ? `Open ${artist.name}` : undefined} title={artist ? `Open ${artist.name}` : undefined}>
                <span className={`block truncate ${tiny ? 'text-[15px]' : 'text-[17px]'}`} style={{ fontWeight: 500 }}>{title}</span>
                {!tiny && subline && <span className="block truncate text-[13px] text-ink-2">{subline}</span>}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={p.prev} aria-label="Previous" title="Previous" className="grid h-9 w-9 place-items-center rounded-full text-ink hover:text-accent disabled:opacity-40"><SkipBack size={20} fill="currentColor" /></button>
              {playBtn(46, 'var(--accent)', 'var(--accent-ink)')}
              <button onClick={p.next} disabled={p.index >= p.queue.length - 1} aria-label="Next" title="Next" className="grid h-9 w-9 place-items-center rounded-full text-ink hover:text-accent disabled:opacity-40"><SkipForward size={20} fill="currentColor" /></button>
            </div>
            {tiny ? (p.error !== null && <a href={ytWatchUrl(item.track.youtubeId)} target="_blank" rel="noreferrer" className="shrink-0 text-[12px] underline" style={{ color: 'var(--accent-2)' }}>Won’t play · YouTube</a>) : (<>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {p.error !== null ? (
                  <ErrorNote id={item.track.youtubeId} />
                ) : (
                  <>
                    <span className="font-mono text-[12px] tabular text-ink-2">{fmt(p.time)}</span>
                    <div className="min-w-0 flex-1" style={{ maxWidth: 460 }}>
                      <Waveform seed={item.track.id} progress={progress} onSeek={seekFrac} label="Seek" height={38} bars={84} />
                    </div>
                    <span className="font-mono text-[12px] tabular text-ink-2">{item.track.duration ?? fmt(p.duration)}</span>
                  </>
                )}
              </div>
              <ListenElsewhere q={`${item.artistName} ${item.track.title}`} />
              {volume}
              {route && <RouteStepper />}
            </>)}
          </>
        )}
      </footer>
    );
  }

  // light: centred floating espresso pill
  const favTrack = item ? isFavTrack(item.track.id) : false;
  const favArtist = artist ? isFavorite(artist.id) : false;
  if (!item && picks.length && layout.dock.h > 72) {
    // nothing playing: For you on its own row above the home-base quick starts (like the dark dock), inside the pill
    return (
      <footer className="absolute z-30" aria-label="Player" style={{ left: layout.dock.x, top: layout.dock.y, width: layout.dock.w }}>
        <div className="flex w-full flex-col justify-center gap-1.5 rounded-[30px] px-4 py-[7px]" style={{ height: layout.dock.h, background: 'var(--dock-bg)', color: 'var(--dock-text)', boxShadow: '0 14px 34px rgba(26,43,35,.28)' }}>
          <div className="flex min-w-0 items-center gap-2.5" data-for-you-row>
            <span className="shrink-0 pl-1 font-mono text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--dock-text-2)' }}>For you</span>
            <ForYouList picks={picks} compact onDark />
          </div>
          <div className="flex min-w-0 items-center gap-3"><EmptyDock light /></div>
        </div>
      </footer>
    );
  }
  return (
    <footer className="absolute z-30" aria-label="Player" style={{ left: layout.dock.x, top: layout.dock.y, width: layout.dock.w }}>
      <div
        className={`flex w-full items-center rounded-full py-3 pl-3 ${tiny ? 'gap-1.5 pr-3' : 'gap-3 pr-4'}`}
        style={{ height: 72, background: 'var(--dock-bg)', color: 'var(--dock-text)', boxShadow: '0 14px 34px rgba(26,43,35,.28)' }}
      >
        {!item ? <EmptyDock light /> : <>
        {!tiny && (
          <TrayToggle size={48}>
            <span className={`relative grid h-12 w-12 place-items-center rounded-full vinyl-spin ${p.playing ? '' : 'vinyl-paused'}`} aria-hidden
              style={{ background: 'repeating-radial-gradient(circle, #111 0 1.5px, #262626 1.5px 3px)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
              <span className="absolute h-4 w-4 rounded-full" style={{ background: 'var(--accent-2)' }} />
              <span className="absolute h-1 w-1 rounded-full" style={{ background: '#111' }} />
            </span>
          </TrayToggle>
        )}
        {playBtn(46, 'var(--accent-2)', '#fff')}
        <div className="flex min-w-0 flex-1 flex-col gap-2 pl-1">
          {item && p.error !== null ? (
            <ErrorNote id={item.track.youtubeId} compact />
          ) : (
            <span className="truncate text-[17px]" style={{ fontWeight: 400, color: item ? 'var(--dock-text)' : 'var(--dock-text-2)' }}>{title}</span>
          )}
          <div
            className="relative h-[3px] w-full cursor-pointer rounded-full"
            style={{ background: 'rgba(250,251,250,.22)' }}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seekFrac((e.clientX - r.left) / r.width);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') seekFrac(Math.min(1, progress + 0.03));
              if (e.key === 'ArrowLeft') seekFrac(Math.max(0, progress - 0.03));
            }}
          >
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${progress * 100}%`, background: '#fafbfa' }} />
          </div>
        </div>
        <button onClick={p.prev} disabled={!item} aria-label="Previous" title="Previous" className="grid h-8 w-8 place-items-center rounded-full disabled:opacity-40" style={{ color: 'var(--dock-text-2)' }}><SkipBack size={16} /></button>
        <button onClick={p.next} disabled={!item || p.index >= p.queue.length - 1} aria-label="Next" title="Next" className="grid h-8 w-8 place-items-center rounded-full disabled:opacity-40" style={{ color: 'var(--dock-text-2)' }}><SkipForward size={16} /></button>
        {route && !tiny ? <RouteStepper light size={26} /> : <>
        {!tiny && <div style={{ ['--dock-text-2' as string]: 'rgba(250,251,250,.62)' }}>{volume}</div>}
        <button onClick={() => item && toggleFavTrack(item.track.id)} disabled={!item} aria-label={favTrack ? 'Unfavourite track' : 'Favourite track'} aria-pressed={favTrack} className="grid h-8 w-8 place-items-center rounded-full disabled:opacity-40">
          <Heart size={19} fill={favTrack ? 'var(--accent-2)' : 'none'} color={favTrack ? 'var(--accent-2)' : 'currentColor'} />
        </button>
        <button onClick={() => artist && toggleFavorite(artist.id)} disabled={!artist} aria-label={favArtist ? 'Remove artist bookmark' : 'Bookmark artist'} aria-pressed={favArtist} className="grid h-8 w-8 place-items-center rounded-full disabled:opacity-40">
          <Bookmark size={18} fill={favArtist ? 'var(--accent-2)' : 'none'} color={favArtist ? 'var(--accent-2)' : 'currentColor'} />
        </button>
        </>}
        </>}
      </div>
    </footer>
  );
}
