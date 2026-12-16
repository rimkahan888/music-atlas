import { useEffect, useRef } from 'react';
import { Play, Radio as RadioIcon, SkipForward, X } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { usePlayer, type QueueItem } from '../player/PlayerContext.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { Portrait } from './Portrait.tsx';

/**
 * Radio mode (A2): keeps playing with no fixed length. One track per artist; when it ends (or can't play) the next
 * artist from "Up next" plays and the strip refills. Starting a route or playing something by hand ends the radio.
 */
export function RadioController() {
  const atlas = useAtlas();
  const player = usePlayer();
  const { radio, radioTick } = atlas;
  const itemFor = (id: string): QueueItem | null => {
    const a = atlas.byId.get(id);
    if (!a?.tracks.length) return null;
    // rotate through an artist's tracks across cycles, the others kept as fallbacks if one can't play
    const n = (radio?.played.filter((x) => x === id).length ?? 0) % a.tracks.length;
    const order = [...a.tracks.slice(n), ...a.tracks.slice(0, n)];
    return { track: order[0], artistId: a.id, artistName: a.tracks[n]?.artist ?? a.name, alts: order.slice(1), radio: true };
  };
  const playArtist = (id: string | null) => {
    if (!id) return;
    const item = itemFor(id);
    if (!item) return void atlas.radioAdvance();
    player.playQueue([item], 0);
    atlas.markHeard(id);
  };

  // a start, skip or advance asks for the radio's current artist to play
  const lastTick = useRef(radioTick);
  useEffect(() => {
    if (radioTick === lastTick.current) return;
    lastTick.current = radioTick;
    if (radio?.current) playArtist(radio.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radioTick]);

  // the queue ran out (track ended or every fallback failed): next artist
  // A route played to its last stop counts as walked (passport).
  useEffect(() => {
    player.onQueueEnd.current = () => {
      if (radio && player.current?.radio) atlas.radioAdvance();
      else if (player.isRoute) atlas.markWalked();
    };
  });

  // playing something else by hand (a route, another artist) ends the radio, paused or not
  const cur = player.current;
  useEffect(() => {
    if (radio && cur && !cur.radio) atlas.stopRadio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);
  return null;
}

/** "Up next" strip above the dock: three artists, each removable; skip plays the next one now. */
export function RadioStrip({ inline = false }: { inline?: boolean }) {
  const atlas = useAtlas();
  const player = usePlayer();
  const layout = useLayout();
  const { radio, theme } = atlas;
  if (!radio) return null;
  const light = theme === 'light';
  const paused = !player.current?.radio;
  const phone = layout.mode === 'phone';
  return (
    <div
      data-radio-strip
      role="region"
      aria-label={`Radio: ${radio.label}`}
      className={`${inline ? 'relative shrink-0' : 'absolute z-30 rounded-full'} flex items-center gap-2 overflow-x-auto px-2 py-1.5 scroll-quiet`}
      style={inline ? { borderTop: '1px solid var(--border)' } : {
        left: phone ? 8 : layout.dock.x + (light ? 24 : 16),
        maxWidth: phone ? 'calc(100% - 16px)' : Math.min(layout.dock.w - 32, 860),
        top: layout.dock.y - 52,
        background: light ? 'var(--panel)' : 'color-mix(in srgb, var(--panel) 92%, transparent)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow)',
      }}
    >
      <span className="flex shrink-0 items-center gap-1.5 pl-1.5 text-[13px]" style={{ fontWeight: 600 }}>
        <RadioIcon size={15} style={{ color: 'var(--accent-2)' }} />
        <span className="max-w-[180px] truncate">Radio · {radio.label}</span>
      </span>
      {paused && radio.current && (
        <button onClick={() => atlas.radioResume()} className="flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px]" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }} aria-label="Resume radio">
          <Play size={12} fill="currentColor" strokeWidth={0} /> Resume
        </button>
      )}
      <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-wider text-ink-2">Up next</span>
      <ol className="flex items-center gap-1.5" aria-label="Up next">
        {radio.upNext.map((id) => {
          const a = atlas.byId.get(id);
          if (!a) return null;
          return (
            <li key={id} data-up-next={id} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full pl-1 pr-1 text-[13px]" style={{ border: '1px solid var(--border)' }}>
              <Portrait artist={a} size={24} />
              <span className="max-w-[130px] truncate">{a.name}</span>
              <button onClick={() => atlas.radioRemove(id)} aria-label={`Remove ${a.name} from up next`} title="Remove" className="grid h-6 w-6 place-items-center rounded-full text-ink-2 hover:text-ink">
                <X size={13} />
              </button>
            </li>
          );
        })}
      </ol>
      <button onClick={() => atlas.radioAdvance()} aria-label="Skip to the next artist" title="Skip to the next artist" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink" style={{ border: '1px solid var(--border)' }}>
        <SkipForward size={14} />
      </button>
      <button onClick={() => { atlas.stopRadio(); }} aria-label="Stop radio" title="Stop radio" className="h-8 shrink-0 rounded-full px-3 text-[13px] text-ink-2 hover:text-ink">
        Stop
      </button>
    </div>
  );
}
