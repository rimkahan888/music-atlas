import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Compass, Dice5, Home, ListMusic, Map as MapIcon, Pause, Play, Plus, Route as RouteIcon, SkipForward, Stamp, User } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { usePlayer } from '../player/PlayerContext.tsx';
import { useActiveSlot } from '../player/PlayerSurface.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { PHONE_TOP_H, PHONE_SHEET_MIN, bottom } from '../layout.ts';
import { Portrait } from './Portrait.tsx';
import { InspectorBody, RadioButton } from './ArtistDrawer.tsx';
import { RouteRail } from './LeftColumn.tsx';
import { RadioStrip } from './Radio.tsx';

const CompassView = lazy(() => import('./CompassView.tsx'));
const PassportView = lazy(() => import('./PassportView.tsx'));
import { ProgressChip } from './CanvasToolbar.tsx';
import { useQuickStart } from './PlayerDock.tsx';

type Tab = 'map' | 'artist' | 'route' | 'queue' | 'compass' | 'passport';
const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'map', label: 'Map', icon: <MapIcon size={18} /> },
  { id: 'artist', label: 'Artist', icon: <User size={18} /> },
  { id: 'route', label: 'Route', icon: <RouteIcon size={18} /> },
  { id: 'queue', label: 'Queue', icon: <ListMusic size={18} /> },
  { id: 'compass', label: 'Compass', icon: <Compass size={18} /> },
  { id: 'passport', label: 'Passport', icon: <Stamp size={18} /> },
];

/** Phone (≤ 480 px, A6): the map on top and one bottom sheet with a mini player above five tabs, instead of stacked panels. */
export function PhoneSheet({ onAddArtist, onChangeHomes }: { onAddArtist: () => void; onChangeHomes: () => void }) {
  const atlas = useAtlas();
  const layout = useLayout();
  const { selectedId, byId, route, theme } = atlas;
  const light = theme === 'light';
  const [tab, setTab] = useState<Tab>('map');
  const tray = useActiveSlot() === 'tray';

  // Picking an artist on the map opens its tab; a new route opens the Route tab.
  const prevSel = useRef(selectedId);
  useEffect(() => {
    if (selectedId && selectedId !== prevSel.current) setTab('artist');
    if (!selectedId && prevSel.current && tab === 'artist') setTab('map');
    prevSel.current = selectedId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  const prevRoute = useRef(route?.id);
  useEffect(() => {
    if (route && route.id !== prevRoute.current) setTab('route');
    prevRoute.current = route?.id;
  }, [route]);

  const open = tab !== 'map';
  const top = tray && layout.tray ? bottom(layout.tray) + 8 : PHONE_TOP_H + 120;
  const a = selectedId ? byId.get(selectedId) : undefined;

  return (
    <section
      aria-label="Phone panel"
      data-phone-sheet
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col"
      style={{
        top: open ? top : undefined,
        height: open ? undefined : PHONE_SHEET_MIN,
        background: 'var(--panel)',
        borderTop: '1px solid var(--border)',
        borderRadius: '20px 20px 0 0',
        boxShadow: '0 -12px 30px rgba(0,0,0,.25)',
      }}
    >
      {open && (
        <>
          <button className="mx-auto grid h-11 w-16 shrink-0 place-items-center" aria-label="Fold the panel down" title="Fold the panel down" onClick={() => setTab('map')}>
            <span aria-hidden className="block h-1.5 w-10 rounded-full" style={{ background: 'var(--border)' }} />
          </button>
          <div className="scroll-quiet flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-0 pb-3 [overflow-anchor:none]" role="tabpanel" data-slot-clip>
            {tab === 'artist' &&
              (a ? (
                <>
                  <InspectorBody a={a} compactHeader />
                  <div className="mt-4 flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => {
                        atlas.setRouteConfig({ startMode: 'selected' });
                        atlas.generate({ startId: a.id, startMode: 'selected' });
                      }}
                      className="h-11 min-w-0 flex-1 rounded-full text-[15px]"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}
                    >
                      Start a route from {a.name.length > 16 ? 'here' : a.name}
                    </button>
                    {/* same as the card's radio button: keeps going from this artist */}
                    <RadioButton name={a.name} radius={999} onClick={() => atlas.startRadio({ kind: 'artist', label: a.name, pool: atlas.artists.filter((x) => x.tracks.length).map((x) => x.id), onlyNew: false, first: a.id })} />
                  </div>
                </>
              ) : (
                <p className="text-[14px] text-ink-2">Tap an artist on the map to see their starter tracks.</p>
              ))}
            {tab === 'route' && <RouteRail />}
            {tab === 'queue' && <Queue />}
            {(tab === 'compass' || tab === 'passport') && (
              <Suspense fallback={<p className="text-[14px] text-ink-2" role="status">Loading…</p>}>
                {tab === 'compass' ? <CompassView embedded /> : (
                  <>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <ProgressChip compact />
                      <div className="flex gap-1.5">
                        <button onClick={onChangeHomes} className="flex h-11 items-center gap-1.5 rounded-full px-3 text-[13px]" style={{ border: '1px solid var(--border)' }}><Home size={14} /> Home bases</button>
                        <button onClick={onAddArtist} className="flex h-11 items-center gap-1.5 rounded-full px-3 text-[13px]" style={{ border: '1px solid var(--border)' }}><Plus size={14} /> Add artist</button>
                      </div>
                    </div>
                    <PassportView embedded />
                  </>
                )}
              </Suspense>
            )}
          </div>
        </>
      )}
      <RadioStrip inline />
      <MiniPlayer />
      <nav role="tablist" aria-label="Sections" className="flex shrink-0 items-stretch" style={{ borderTop: '1px solid var(--border)', height: 'calc(58px + env(safe-area-inset-bottom))', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(tab === t.id && t.id !== 'map' ? 'map' : t.id)}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[11.5px]"
            style={{ color: tab === t.id ? (light ? 'var(--accent)' : 'var(--accent)') : 'var(--text-2)', fontWeight: tab === t.id ? 600 : 400 }}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
    </section>
  );
}

function MiniPlayer() {
  const p = usePlayer();
  const { byId } = useAtlas();
  const { homes, playArtist, surprise } = useQuickStart();
  const item = p.current;
  const artist = item ? byId.get(item.artistId) : undefined;
  const progress = p.duration ? p.time / p.duration : 0;
  if (!item)
    return (
      <div className="flex h-[64px] shrink-0 items-center gap-2 px-3" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="scroll-quiet flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="group" aria-label="Play a home base">
          {homes.map((h) => (
            <button key={h.id} onClick={() => playArtist(h)} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px]" style={{ border: '1px solid var(--border)' }}>
              <Play size={10} fill="var(--accent-2)" color="var(--accent-2)" strokeWidth={0} /> {h.name}
            </button>
          ))}
        </div>
        <button onClick={surprise} aria-label="Surprise me" title="Surprise me" className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink)' }}>
          <Dice5 size={17} />
        </button>
      </div>
    );
  return (
    <div className="relative flex h-[64px] shrink-0 items-center gap-3 px-3" style={{ borderTop: '1px solid var(--border)' }} aria-label="Player">
      <div className="absolute inset-x-0 top-0 h-[2px]" aria-hidden style={{ background: 'var(--border)' }}>
        <div className="h-full" style={{ width: `${progress * 100}%`, background: 'var(--accent-2)' }} />
      </div>
      {artist && <Portrait artist={artist} size={40} shape="square" radius={6} trackIndex={Math.max(0, artist.tracks.findIndex((t) => t.id === item.track.id))} />}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px]" style={{ fontWeight: 600 }}>{item.track.title}</div>
        <div className="truncate text-[12.5px] text-ink-2">{p.error !== null ? 'Won’t play here' : item.artistName}</div>
      </div>
      <button onClick={p.toggle} aria-label={p.playing ? 'Pause' : 'Play'} title={p.playing ? 'Pause' : 'Play'} className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink)' }}>
        {p.playing ? <Pause size={16} fill="currentColor" strokeWidth={0} /> : <Play size={16} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
      </button>
      <button onClick={p.next} disabled={p.index >= p.queue.length - 1} aria-label="Next" title="Next" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 disabled:opacity-40">
        <SkipForward size={18} fill="currentColor" />
      </button>
    </div>
  );
}

function Queue() {
  const p = usePlayer();
  const { byId } = useAtlas();
  if (!p.queue.length) return <p className="text-[14px] text-ink-2">Nothing queued. Play an artist or a route and its tracks line up here.</p>;
  return (
    <ol aria-label="Queue">
      {p.queue.map((q, i) => {
        const a = byId.get(q.artistId);
        const now = i === p.index;
        return (
          <li key={q.track.id + i}>
            <button onClick={() => p.playQueue(p.queue, i, { route: p.isRoute })} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left" style={{ background: now ? 'var(--chip)' : undefined }} aria-current={now ? 'true' : undefined}>
              <span className="w-5 text-center font-mono text-[12px] text-ink-2">{now && p.playing ? '♪' : i + 1}</span>
              {a && <Portrait artist={a} size={34} shape="square" radius={5} trackIndex={Math.max(0, a.tracks.findIndex((t) => t.id === q.track.id))} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px]">{q.track.title}</span>
                <span className="block truncate text-[12px] text-ink-2">{q.artistName}{q.routeStep !== undefined ? ` · stop ${q.routeStep + 1}` : ''}</span>
              </span>
              <span className="font-mono text-[12px] text-ink-2">{q.track.duration}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
