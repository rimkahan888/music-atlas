import { Check, Heart, Home, Play, Pause, Radio } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { usePlayer } from '../player/PlayerContext.tsx';
import { Portrait } from './Portrait.tsx';
import { CLUSTERS, clusterOf } from '../data/seedGraph.ts';
import { isArtist, isGenreAnchor } from '../utils/artists.ts';

const MIXES = { id: 'mixes', label: 'Genre mixes', lightLabel: 'Genre mixes' } as const;
import { useLayout } from '../state/LayoutContext.tsx';

export function GridView() {
  const atlas = useAtlas();
  const layout = useLayout();
  const insets = layout.insets;
  // pad by everything that floats over the grid: toolbar, left column / tray, card column, dock
  const padBottom = window.innerHeight - layout.dock.y + 28;
  const player = usePlayer();
  const { artists, matches, theme, select, selectedId, route } = atlas;
  const light = theme === 'light';
  const visible = artists.filter(matches);
  const routeStep = new Map(route?.nodeIds.map((id, i) => [id, i]) ?? []);

  return (
    <div className="scroll-quiet absolute inset-0 overflow-y-auto" data-grid
      style={{ paddingTop: layout.toolbar.y + 56, paddingRight: insets.right + 28, paddingBottom: padBottom, paddingLeft: insets.left + 28 }}>
      {visible.length === 0 && (
        <div className="mt-24 text-center text-ink-2">
          <p className="font-display text-[26px] text-ink">Nothing matches those filters</p>
          <button className="mt-3 underline" onClick={atlas.resetFilters}>Reset filters</button>
        </div>
      )}
      {[...CLUSTERS, MIXES].map((c) => {
        // territories hold artists; the two genre anchors ("90s Pop", "Indie") get their own small section
        const list = c.id === MIXES.id ? visible.filter(isGenreAnchor) : visible.filter((a) => isArtist(a) && clusterOf(a) === c.id);
        if (!list.length) return null;
        return (
          <section key={c.id} className="mb-8" aria-label={c.label}>
            <h2 className="mb-3 flex items-center gap-2.5" style={{ fontFamily: light ? 'var(--font-display)' : 'var(--font-ui)', fontSize: light ? 26 : 18, fontWeight: light ? 400 : 500 }}>
              <span className="h-3 w-3 rounded-full" style={{ background: c.id === MIXES.id ? 'var(--accent)' : `var(--c-${c.id})`, boxShadow: light ? 'inset 0 0 0 1px rgba(26,43,35,.15)' : undefined }} />
              {light ? c.lightLabel : c.label}
              <span className="font-mono text-[12px] text-ink-2">{list.length}</span>
              {c.id !== MIXES.id && <button
                onClick={() => atlas.startRadio({ kind: 'territory', label: light ? c.lightLabel : c.label, pool: atlas.artists.filter((a) => isArtist(a) && clusterOf(a) === c.id).map((a) => a.id), onlyNew: false })}
                aria-label={`Start radio from ${light ? c.lightLabel : c.label}`}
                title={`Start radio from ${light ? c.lightLabel : c.label}`}
                className="ml-1 flex h-8 items-center gap-1.5 rounded-full px-3 font-[var(--font-ui)] text-[12.5px] text-ink-2 hover:text-ink"
                style={{ border: '1px solid var(--border)', fontFamily: 'var(--font-ui)', fontWeight: 400 }}
              >
                <Radio size={13} /> Radio
              </button>}
            </h2>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
              {list.map((a) => {
                const isPlaying = player.current?.artistId === a.id;
                const fav = atlas.isFavorite(a.id);
                const heard = atlas.isHeard(a.id);
                const step = routeStep.get(a.id);
                const queue = atlas.queueForArtist(a);
                return (
                  <article
                    key={a.id}
                    data-now-playing={isPlaying ? (player.playing ? 'playing' : 'paused') : undefined}
                    aria-current={isPlaying ? 'true' : undefined}
                    className="group relative flex gap-3 p-3 transition-colors"
                    style={{
                      // now playing: an outer ring with a gap (selection is the card's own border)
                      outline: isPlaying ? '2.5px solid var(--np-ring)' : undefined,
                      outlineOffset: isPlaying ? 3 : undefined,
                      background: 'var(--panel)',
                      borderRadius: light ? 18 : 12,
                      border: `1px solid ${selectedId === a.id ? 'var(--accent)' : light ? '#e3e9e4' : 'var(--border)'}`,
                      boxShadow: light ? '0 4px 14px rgba(26,43,35,.06)' : undefined,
                    }}
                  >
                    <button onClick={() => select(a.id)} className="absolute inset-0 focus-square" aria-label={`Open ${a.name}${isPlaying ? ', now playing' : ''}`} style={{ borderRadius: 'inherit' }} />
                    {isPlaying && (
                      <span data-np-label className="pointer-events-none absolute -top-3 right-3 z-[1] flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px]" style={{ background: 'var(--dock-bg)', color: 'var(--dock-text)', border: '1.5px solid var(--np-ring)', fontWeight: 600 }}>
                        <span aria-hidden style={{ color: 'var(--np-ring)' }}>{player.playing ? '♪' : '❚❚'}</span> Now playing
                      </span>
                    )}
                    <div className="relative">
                      <Portrait artist={a} size={64} shape={light ? 'square' : 'circle'} radius={12} />
                      {step !== undefined && (
                        <span className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full font-mono text-[12px]" style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink)' }}>{step + 1}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-1.5">
                        <h3 className="line-clamp-2 min-w-0 leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: light ? 'var(--font-display)' : 'var(--font-ui)', fontSize: light ? 21 : 16, fontWeight: light ? 400 : 600 }}>{a.name}</h3>
                        {a.isHomeBase && <Home size={13} className="shrink-0" style={{ color: 'var(--accent)' }} aria-label="Home Base" />}
                        {fav && <Heart size={13} className="shrink-0" fill="currentColor" style={{ color: 'var(--accent-2)' }} aria-label="Favourite" />}
                        {heard && (
                          <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px]" style={{ background: 'var(--chip)', color: 'var(--text-2)' }} aria-label="Heard" title="Heard">
                            <Check size={11} /> heard
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[13px] text-ink-2">{a.genres.join(' · ')}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (isPlaying) return player.toggle();
                            player.play(queue[0], queue);
                            atlas.markHeard(a.id);
                          }}
                          aria-label={isPlaying && player.playing ? `Pause ${a.name}` : `Play ${a.tracks[0]?.title} by ${a.name}`}
                          className="relative z-10 grid h-7 w-7 place-items-center rounded-full"
                          style={{ background: isPlaying ? 'var(--accent-2)' : 'var(--chip)', color: isPlaying ? 'var(--accent-2-ink)' : 'var(--text)' }}
                        >
                          {isPlaying && player.playing ? <Pause size={11} fill="currentColor" strokeWidth={0} /> : <Play size={11} fill="currentColor" strokeWidth={0} style={{ marginLeft: 1 }} />}
                        </button>
                        <span className="truncate text-[13px]">{a.tracks[0]?.title}</span>
                        <button onClick={() => atlas.toggleFavorite(a.id)} aria-label={fav ? `Unfavourite ${a.name}` : `Favourite ${a.name}`} aria-pressed={fav} className="relative z-10 ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink">
                          <Heart size={14} fill={fav ? 'var(--accent-2)' : 'none'} color={fav ? 'var(--accent-2)' : 'currentColor'} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
