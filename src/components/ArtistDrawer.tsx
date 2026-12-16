import { useEffect, useRef } from 'react';
import { Check, ExternalLink, Heart, Pause, Play, Radio, Route as RouteIcon, Trash2, X } from 'lucide-react';
import { useLayout } from '../state/LayoutContext.tsx';
import { useAtlas } from '../state/AtlasContext.tsx';
import { usePlayer } from '../player/PlayerContext.tsx';
import { usePlayerSlot } from '../player/PlayerSurface.tsx';
import { Portrait, portraitFor } from './Portrait.tsx';
import { MOODS, clusterOf } from '../data/seedGraph.ts';
import { spotifySearch, ytMusicSearch, ytThumb } from '../player/youtube.ts';
import type { ArtistNode, Level } from '../types/music.ts';

const moodLabel = (m: string) => MOODS.find((x) => x.id === m)?.label ?? m;

function Meter({ label, value }: { label: string; value: Level }) {
  return (
    <div className="flex items-center gap-2" aria-label={`${label} ${value} of 5`}>
      <span className="text-[12px] text-ink-2">{label}</span>
      <span className="flex gap-[3px]" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="h-1.5 w-3 rounded-full" style={{ background: i <= value ? 'var(--accent-2)' : 'var(--border)' }} />
        ))}
      </span>
    </div>
  );
}

function useArtistActions(a: ArtistNode) {
  const atlas = useAtlas();
  const player = usePlayer();
  const queue = atlas.queueForArtist(a);
  const playTrack = (i: number) => {
    const isCurrent = player.current?.track.id === a.tracks[i].id;
    if (isCurrent) return player.toggle();
    player.play(queue[i], queue);
    atlas.markHeard(a.id);
  };
  const startRoute = () => {
    atlas.setRouteConfig({ startMode: 'selected' });
    atlas.generate({ startId: a.id, startMode: 'selected' });
  };
  // radio from here: this artist first, then onward across the whole atlas along bridges
  const startRadio = () => atlas.startRadio({ kind: 'artist', label: a.name, pool: atlas.artists.filter((x) => x.tracks.length).map((x) => x.id), onlyNew: false, first: a.id });
  return { atlas, player, playTrack, startRoute, startRadio };
}

/** "Where to go next" (B4): the three best neighbours, each with the bridge's one-line reason. Unheard and close ones first. */
export function NextSteps({ a }: { a: ArtistNode }) {
  const { bridges, byId, select, focusNode, isHeard, theme } = useAtlas();
  const list = bridges
    .filter((b) => b.source === a.id || b.target === a.id)
    .map((b) => ({ b, other: byId.get(b.source === a.id ? b.target : b.source)! }))
    .filter((x) => x.other)
    .map((x) => ({ ...x, score: x.b.distance + (isHeard(x.other.id) ? 1.5 : 0) + (x.other.isHomeBase ? 0.5 : 0) }))
    .sort((x, y) => x.score - y.score)
    .slice(0, 3);
  if (!list.length) return null;
  return (
    <ul className="flex flex-col">
      {list.map(({ b, other }) => (
        <li key={b.id}>
          <button
            title={b.reason}
            onClick={() => {
              select(other.id);
              focusNode(other.id);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-[var(--chip)]"
          >
            <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: theme === 'dark' ? `var(--c-${clusterOf(other)})` : `color-mix(in srgb, var(--c-${clusterOf(other)}) 100%, #8aa598 35%)` }} aria-hidden />
            <span className="shrink-0 text-[14px]" style={{ fontWeight: 600 }}>{other.name}</span>
            <span className="min-w-0 flex-1 truncate text-right text-[12.5px] text-ink-2">{b.short}</span>
            {isHeard(other.id) && <Check size={12} className="shrink-0 text-ink-2" aria-label="Heard" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

function TrackLinks({ q }: { q: string }) {
  return (
    <span className="flex gap-2 text-[11px] text-ink-2">
      <a href={spotifySearch(q)} target="_blank" rel="noreferrer" className="hover:text-ink" title="Open in Spotify">Spotify</a>
      <a href={ytMusicSearch(q)} target="_blank" rel="noreferrer" className="hover:text-ink" title="Open in YouTube Music">YT Music</a>
    </span>
  );
}

export function ArtistDrawer({ narrow }: { narrow: boolean }) {
  const { selectedId, byId, theme } = useAtlas();
  const a = selectedId ? byId.get(selectedId) : undefined;
  if (!a) return null;
  return theme === 'dark' ? <DarkInspector key={a.id} a={a} narrow={narrow} /> : <LightCard key={a.id} a={a} narrow={narrow} />;
}

function Shell({ children, narrow, light, label }: { children: React.ReactNode; narrow: boolean; light: boolean; label: string }) {
  const { select } = useAtlas();
  const layout = useLayout();
  const c = layout.card;
  return (
    <>
      {narrow && <div className="fixed inset-0 z-40 bg-black/30" onClick={() => select(null)} aria-hidden />}
      <aside
        aria-label={label}
        data-card
        className={`rise flex flex-col overflow-hidden ${narrow ? 'fixed inset-y-0 right-0 z-50 w-[min(360px,100vw)]' : 'absolute z-20'}`}
        style={
          narrow
            ? { background: 'var(--panel)', boxShadow: '0 0 40px rgba(0,0,0,.3)' }
            : light
              ? { left: c?.x, top: c?.y, height: c?.h, width: c?.w, background: 'var(--panel)', borderRadius: 22, border: '1px solid #e3e9e4', boxShadow: '0 18px 44px rgba(26,43,35,.10), 0 2px 8px rgba(26,43,35,.05)' }
              : { left: c?.x, top: c?.y, height: c?.h, width: c?.w, background: 'var(--panel)', borderRadius: 12, border: '1px solid var(--border)', boxShadow: '0 20px 50px rgba(0,0,0,.35)' }
        }
      >
        {children}
      </aside>
    </>
  );
}

function RoundBtn({ label, onClick, pressed, children, accent }: { label: string; onClick: () => void; pressed?: boolean; children: React.ReactNode; accent?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className="grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors hover:text-ink"
      style={{ border: '1px solid var(--border)', color: accent ? 'var(--accent-2)' : 'var(--text-2)', background: accent ? 'color-mix(in srgb, var(--accent-2) 12%, transparent)' : undefined }}
    >
      {children}
    </button>
  );
}

/** Favourite, Heard and Close as three small round buttons (A4), found without scrolling. */
function HeaderTools({ a, showFav = true }: { a: ArtistNode; showFav?: boolean }) {
  const { select, isHeard, toggleHeard, deleteArtist, isFavorite, toggleFavorite } = useAtlas();
  const heard = isHeard(a.id);
  const fav = isFavorite(a.id);
  return (
    <div className="flex shrink-0 items-center gap-1">
      {showFav && (
        <RoundBtn label={fav ? `Unfavourite ${a.name}` : `Favourite ${a.name}`} onClick={() => toggleFavorite(a.id)} pressed={fav} accent={fav}>
          <Heart size={14} fill={fav ? 'currentColor' : 'none'} />
        </RoundBtn>
      )}
      <RoundBtn label={heard ? 'Heard · click to mark as not heard' : 'Mark as heard'} onClick={() => toggleHeard(a.id)} pressed={heard} accent={heard}>
        <Check size={14} />
      </RoundBtn>
      {a.isCustom && (
        <RoundBtn label="Delete custom artist" onClick={() => deleteArtist(a.id)}>
          <Trash2 size={13} />
        </RoundBtn>
      )}
      <RoundBtn label="Close" onClick={() => select(null)}>
        <X size={15} />
      </RoundBtn>
    </div>
  );
}

/** Starter tracks: play button, title, one-line reason to listen, duration. All three fit without scrolling. */
function StarterTracks({ a, playTrack }: { a: ArtistNode; playTrack: (i: number) => void }) {
  const atlas = useAtlas();
  const player = usePlayer();
  return (
    <ul className="flex flex-col gap-0.5">
      {a.tracks.map((t, i) => {
        const isCur = player.current?.track.id === t.id;
        const tf = atlas.isFavTrack(t.id);
        return (
          <li key={t.id} className="group flex items-center gap-2.5 rounded-xl px-2 py-[6px]" style={{ background: isCur ? 'var(--chip)' : undefined }} data-track-row>
            <button
              onClick={() => playTrack(i)}
              aria-label={isCur && player.playing ? `Pause ${t.title}` : `Play ${t.title}`}
              title={isCur && player.playing ? `Pause ${t.title}` : `Play ${t.title}`}
              className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full transition-colors"
              style={isCur ? { background: 'var(--accent-2)', color: 'var(--accent-2-ink)' } : { background: 'var(--chip)', color: 'var(--text)' }}
            >
              {isCur && player.playing ? <Pause size={12} fill="currentColor" strokeWidth={0} /> : <Play size={12} fill="currentColor" strokeWidth={0} style={{ marginLeft: 1 }} />}
            </button>
            <button onClick={() => playTrack(i)} className="min-w-0 flex-1 text-left" title={t.vibeNote ?? `Play ${t.title}`}>
              <span className="block truncate text-[15px]" style={{ color: 'var(--text)', fontWeight: 500 }}>{t.title}</span>
              <span className="block truncate text-[12.5px] text-ink-2">{t.artist ? `${t.artist}${t.vibeNote ? ` · ${t.vibeNote}` : ''}` : (t.vibeNote ?? a.genres[0])}</span>
            </button>
            <button onClick={() => atlas.toggleFavTrack(t.id)} aria-label={tf ? 'Unfavourite track' : 'Favourite track'} title={tf ? 'Unfavourite track' : 'Favourite track'} aria-pressed={tf} className={`h-7 w-7 shrink-0 place-items-center rounded-full ${tf ? 'grid' : 'hidden group-hover:grid group-focus-within:grid'}`} style={{ color: tf ? 'var(--accent-2)' : 'var(--text-2)' }}>
              <Heart size={13} fill={tf ? 'currentColor' : 'none'} />
            </button>
            <span className="font-mono text-[13px] tabular text-ink-2">{t.duration}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Attribution for a Wikimedia Commons portrait (required by its CC licence). */
function PhotoCredit({ a }: { a: ArtistNode }) {
  const p = portraitFor(a.id);
  if (!p) return null;
  return (
    <p className="mt-4 text-[11px] leading-snug text-ink-2">
      Photo: <a href={p.source} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{p.credit}</a>,{' '}
      {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{p.license}</a> : p.license}, via Wikimedia Commons
    </p>
  );
}

/** Compact inspector body shared by the dark inspector and the phone sheet. */
/** The single player's slot inside an inspector, shown only while this artist is the one playing. */
function InlineVideo({ a }: { a: ArtistNode }) {
  const player = usePlayer();
  const slotRef = useRef<HTMLDivElement>(null);
  const on = player.current?.artistId === a.id;
  usePlayerSlot('card', slotRef, 10, on);
  // when the video appears, show the card from the top so the video and every starter track are in view
  // (the click that started playback can leave the panel scrolled once the video pushes the rows down)
  useEffect(() => {
    if (!on) return;
    const clip = slotRef.current?.closest<HTMLElement>('[data-slot-clip]');
    if (!clip) return;
    clip.scrollTop = 0;
    const t = window.setTimeout(() => { clip.scrollTop = 0; }, 250);
    return () => window.clearTimeout(t);
  }, [on, a.id]);
  if (!on) return null;
  return (
    <div className="relative mt-3 shrink-0 overflow-hidden rounded-[10px]" style={{ height: 200, background: '#0b0e14' }} data-inline-video>
      <div ref={slotRef} className="absolute inset-0" />
    </div>
  );
}

export function InspectorBody({ a, compactHeader = false }: { a: ArtistNode; compactHeader?: boolean }) {
  const { atlas, playTrack, player } = useArtistActions(a);
  const light = atlas.theme === 'light';
  // While this artist plays, the video sits under the header (mockup 3); the blurb shortens and the
  // meters move below the tracks so all three starter tracks stay in view without scrolling.
  const playing = player.current?.artistId === a.id;
  const meters = (
    <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
      <Meter label="Energy" value={a.energy} />
      <Meter label="Lightness" value={a.lightness} />
    </div>
  );
  return (
    <>
      <div className="flex items-start gap-3.5">
        <Portrait artist={a} size={playing ? 48 : compactHeader ? 56 : 64} shape="square" radius={light ? 12 : 6} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 font-display leading-[1.05] tracking-[-0.01em]" style={{ fontSize: a.name.length > 14 ? 21 : compactHeader || playing ? 25 : 29, fontWeight: light ? 400 : 500 }}>{a.name}</h2>
            <HeaderTools a={a} />
          </div>
          {/* while playing the dock shows the genre, so the card drops it to keep every track in view */}
          {!playing && <p className="mt-1 truncate text-[13px] text-ink-2">{a.genres.slice(0, 2).join(' · ')}</p>}
          <p className={`${playing ? 'mt-1 ' : ''}truncate text-[12.5px]`} style={{ color: light ? 'var(--accent)' : `var(--c-${clusterOf(a)})` }}>
            {a.isHomeBase ? 'Home base · ' : ''}{a.moods.slice(0, 3).map(moodLabel).join(' · ')}
          </p>
        </div>
      </div>
      {!playing && <p className="mt-3 text-[14.5px] leading-[1.45]" style={{ color: 'var(--text)', opacity: 0.92 }}>{a.blurb}</p>}
      {!playing && meters}
      <InlineVideo a={a} />
      {playing ? <h3 className="sr-only">Starter tracks</h3> : <h3 className="mt-4 mb-1 text-[15px]" style={{ fontWeight: 600 }}>Starter tracks</h3>}
      {playing && <div className="h-2" />}
      <StarterTracks a={a} playTrack={playTrack} />
      {playing && meters}
      <h3 className="mt-4 mb-1 text-[15px]" style={{ fontWeight: 600 }}>Where to go next</h3>
      <NextSteps a={a} />
      <PhotoCredit a={a} />
    </>
  );
}

function DarkInspector({ a, narrow }: { a: ArtistNode; narrow: boolean }) {
  const { startRoute, startRadio } = useArtistActions(a);
  return (
    <Shell narrow={narrow} light={false} label={`${a.name} inspector`}>
      <div key={a.id} className="scroll-quiet flex-1 overflow-y-auto px-5 pt-5 pb-3 [overflow-anchor:none]" data-slot-clip>
        <InspectorBody a={a} />
      </div>
      <div className="flex gap-2 px-4 pb-4 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
        <RadioButton name={a.name} onClick={startRadio} radius={10} />
        <button
          onClick={startRoute}
          className="flex h-[44px] min-w-0 flex-1 items-center justify-center rounded-[10px] text-[15.5px] transition-transform active:scale-[.98]"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600, boxShadow: '0 0 20px color-mix(in srgb, var(--accent) 25%, transparent)' }}
        >
          Start a route from {a.name.length > 18 ? 'here' : a.name}
        </button>
      </div>
    </Shell>
  );
}


function LightCard({ a, narrow }: { a: ArtistNode; narrow: boolean }) {
  const { atlas, player, playTrack, startRoute, startRadio } = useArtistActions(a);
  const slotRef = useRef<HTMLDivElement>(null);
  const isPlayingArtist = player.current?.artistId === a.id;
  usePlayerSlot('card', slotRef, 10, isPlayingArtist);
  const fav = atlas.isFavorite(a.id);
  const step = atlas.route?.nodeIds.indexOf(a.id) ?? -1;
  const t0 = a.tracks.find((t) => t.id === player.current?.track.id) ?? a.tracks[0];
  return (
    <Shell narrow={narrow} light label={`Now exploring ${a.name}`}>
      <div className="scroll-quiet flex-1 overflow-y-auto px-[20px] pt-5 pb-4 [overflow-anchor:none]" data-slot-clip>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12px] uppercase tracking-[0.1em] text-ink-2">
            {step >= 0 && atlas.route ? `Stop ${step + 1} of ${atlas.route.nodeIds.length}` : 'Now exploring'}
          </span>
          <HeaderTools a={a} showFav={false} />
        </div>
        <div className="mt-2 flex items-center gap-3.5">
          <Portrait artist={a} size={56} shape="square" radius={12} />
          <div className="min-w-0">
            <h2 className="font-display leading-[1.05] tracking-[-0.015em]" style={{ fontSize: a.name.length > 16 ? 25 : a.name.length > 10 ? 28 : 32, fontWeight: 400 }}>{a.name}</h2>
            <p className="mt-0.5 truncate text-[13px] text-ink-2">{a.genres.slice(0, 2).join(' · ')}{a.isHomeBase ? ' · Home base' : ''}</p>
          </div>
        </div>
        <p className="mt-2.5 line-clamp-2 text-[14px] leading-[1.4]" style={{ color: 'var(--text)' }} title={a.blurb}>{a.blurb}</p>

        {/* video slot: the single player surface sits here when this artist is playing */}
        <div className="relative mt-3 overflow-hidden rounded-[14px]" style={{ height: 200, background: '#0f1a15' }}>
          <div ref={slotRef} className="absolute inset-0" />
          {!isPlayingArtist && (
            <button onClick={() => playTrack(0)} className="group absolute inset-0 focus-square" aria-label={`Play ${a.tracks[0]?.title}`} title={`Play ${a.tracks[0]?.title}`}>
              {a.tracks[0] && <img src={ytThumb(a.tracks[0].youtubeId)} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ transform: 'scale(1.34)' }} />}
              <span className="absolute inset-0" style={{ background: 'linear-gradient(transparent 40%, rgba(0,0,0,.45))' }} />
              <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-transform group-hover:scale-105" style={{ background: 'rgba(250,251,250,.82)', color: '#1a2b23', backdropFilter: 'blur(4px)' }}>
                <Play size={22} fill="currentColor" strokeWidth={0} style={{ marginLeft: 3 }} />
              </span>
              <span className="absolute bottom-2.5 left-3 text-[13px] text-white">{t0?.title}</span>
            </button>
          )}
        </div>

        <h3 className="mt-2.5 mb-0.5 text-[12px] uppercase tracking-[0.1em] text-ink-2">Starter tracks</h3>
        <StarterTracks a={a} playTrack={playTrack} />
        <div className="mt-1 flex items-center justify-between px-2">
          <TrackLinks q={`${t0?.artist ?? a.name} ${t0?.title ?? ''}`} />
          {t0 && <a href={`https://www.youtube.com/watch?v=${t0.youtubeId}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[11px] text-ink-2 hover:text-ink">YouTube <ExternalLink size={10} /></a>}
        </div>

        <h3 className="mt-4 mb-1 text-[12px] uppercase tracking-[0.1em] text-ink-2">Where to go next</h3>
        <NextSteps a={a} />

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
          <Meter label="Energy" value={a.energy} />
          <Meter label="Lightness" value={a.lightness} />
        </div>
        <PhotoCredit a={a} />
      </div>
      <div className="flex gap-2.5 px-[20px] pb-4 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
        <button
          onClick={() => atlas.toggleFavorite(a.id)}
          aria-pressed={fav}
          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-[15px]"
          style={{ border: '1px solid var(--border)', color: fav ? 'var(--accent-2)' : 'var(--text)' }}
        >
          <Heart size={15} fill={fav ? 'currentColor' : 'none'} /> {fav ? 'Favorited' : 'Favorite'}
        </button>
        <RadioButton name={a.name} onClick={startRadio} radius={999} />
        <button onClick={startRoute} className="flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-full text-[15px]" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 500 }}>
          <RouteIcon size={15} /> Start route here
        </button>
      </div>
    </Shell>
  );
}

/** "Start radio from …": an icon button beside the route button, so the card keeps its height. */
export function RadioButton({ name, onClick, radius }: { name: string; onClick: () => void; radius: number }) {
  return (
    <button onClick={onClick} aria-label={`Start radio from ${name}`} title={`Start radio from ${name}`} className="grid h-11 w-11 shrink-0 place-items-center text-ink-2 hover:text-ink" style={{ border: '1px solid var(--border)', borderRadius: radius }}>
      <Radio size={17} />
    </button>
  );
}
