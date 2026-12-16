import { useMemo } from 'react';
import { Play } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { usePlayer } from '../player/PlayerContext.tsx';
import { CLUSTER_LABEL } from '../data/seedGraph.ts';
import { forYou, type ForYouPick } from '../utils/discovery.ts';
import { Portrait } from './Portrait.tsx';

/** For you (A3): three next artists from favourites and plays, worked out in the browser. */
export function useForYou(): ForYouPick[] {
  const { artists, bridges, user, homes } = useAtlas();
  return useMemo(
    () =>
      forYou({
        artists, bridges, favorites: user.favorites, history: user.history, heard: user.heard,
        fallbackSources: homes.map((h) => h.id), territoryLabel: (c) => CLUSTER_LABEL[c as keyof typeof CLUSTER_LABEL] ?? c,
      }),
    [artists, bridges, user.favorites, user.history, user.heard, homes],
  );
}

/** The three picks: full cards with reason and bridge phrase, or compact chips for the empty dock. */
export function ForYouList({ picks, compact = false, onDark = false }: { picks: ForYouPick[]; compact?: boolean; onDark?: boolean }) {
  const atlas = useAtlas();
  const player = usePlayer();
  const play = (id: string) => {
    const a = atlas.byId.get(id);
    if (!a) return;
    const q = atlas.queueForArtist(a);
    if (!q.length) return;
    player.play(q[0], q);
    atlas.markHeard(a.id);
  };
  return (
    <ul className={`flex ${compact ? 'min-w-0 gap-1.5 overflow-hidden' : 'flex-col gap-2'}`} aria-label="For you" data-for-you>
      {picks.map((p) => {
        const a = atlas.byId.get(p.id);
        if (!a) return null;
        if (compact)
          return (
            <li key={p.id} className="min-w-0">
              <button
                onClick={() => play(p.id)}
                title={`${p.reason} · ${p.phrase}`}
                aria-label={`Play ${a.name}: ${p.reason}`}
                data-pick={p.id}
                className="flex h-9 max-w-full items-center gap-1.5 rounded-full pl-1 pr-3 text-[13px]"
                style={onDark ? { boxShadow: 'inset 0 0 0 1px rgba(250,251,250,.22)', color: 'var(--dock-text)' } : { border: '1px solid var(--border)', color: 'var(--text)' }}
              >
                <Portrait artist={a} size={26} />
                <span className="max-w-[112px] truncate">{a.name}</span>
              </button>
            </li>
          );
        return (
          <li key={p.id} data-pick={p.id} data-opens={p.opensTerritory ? '' : undefined} className="rounded-xl p-3" style={{ background: 'var(--chip)' }}>
            <div className="flex items-center gap-3">
              <Portrait artist={a} size={44} />
              <button className="min-w-0 flex-1 text-left" onClick={() => atlas.select(a.id)}>
                <div className="truncate font-display text-[19px] leading-tight">{a.name}</div>
                <div className="text-[12.5px] leading-snug text-ink-2">{p.reason}</div>
              </button>
              <button onClick={() => play(p.id)} aria-label={`Play ${a.tracks[0]?.title} by ${a.name}`} title={`Play ${a.tracks[0]?.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
                <Play size={15} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />
              </button>
            </div>
            <span className="mt-2 inline-block max-w-full truncate rounded-full px-2.5 py-0.5 font-mono text-[11px]" style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>{p.phrase}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Light theme: the empty dock is a narrow pill full of home bases, so For you sits in a small strip just above it
 * (where the radio strip goes), only while nothing plays.
 */
