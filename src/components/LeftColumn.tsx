import { useEffect, useState } from 'react';
import { Bookmark, ChevronDown, Dice5, Heart, Link2, Pause, Play, RotateCw, Trash2, X, ImageDown } from 'lucide-react';
import { useAtlas, type StartMode } from '../state/AtlasContext.tsx';
import { usePlayer } from '../player/PlayerContext.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { Portrait } from './Portrait.tsx';
import type { DiscoveryRoute, Wander } from '../types/music.ts';
import { routeShade } from './map/shade.ts';

export const WANDERS: { id: Wander; label: string; hint: string }[] = [
  { id: 'close', label: 'Close', hint: 'Stays in adjacent genres and moods' },
  { id: 'balanced', label: 'Balanced', hint: 'Crosses one or two genre bridges' },
  { id: 'wild', label: 'Wild Detour', hint: 'Maximum variety, every hop still connected' },
];

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full p-[3px]" style={{ background: 'var(--chip)' }}>
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className="h-8 flex-1 rounded-full px-2 text-[13px] transition-colors"
          style={value === o.id ? { background: 'var(--panel)', color: 'var(--text)', boxShadow: '0 1px 4px rgba(0,0,0,.15)' } : { color: 'var(--text-2)' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const eyebrow = 'text-[11.5px] uppercase tracking-[0.1em] text-ink-2';

/** Copy a share link for a route; shows "Link copied" for a moment. */
function useShare() {
  const { shareUrl } = useAtlas();
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);
  const share = async (r: DiscoveryRoute) => {
    const url = shareUrl(r);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link to share the route', url);
    }
    setCopied(r.id);
  };
  return { share, copied };
}

export function RouteSettings({ onDone }: { onDone?: () => void }) {
  const atlas = useAtlas();
  const { route, routeConfig: cfg, setRouteConfig, byId, selectedId } = atlas;
  const homes = atlas.homes;
  const startMode = cfg.startMode === 'selected' && !selectedId ? 'home' : cfg.startMode;
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <div className={`mb-1.5 ${eyebrow}`}>Start from</div>
        <Segmented<StartMode>
          label="Starting point"
          value={startMode}
          onChange={(v) => setRouteConfig({ startMode: v })}
          options={[
            ...(selectedId ? [{ id: 'selected' as StartMode, label: byId.get(selectedId)?.name.split(' ')[0] ?? 'Selected' }] : []),
            { id: 'home', label: 'Home Base' },
            { id: 'surprise', label: 'Surprise Me' },
          ]}
        />
        {startMode === 'home' && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {homes.map((h) => (
              <button key={h.id} onClick={() => setRouteConfig({ homeId: h.id })} aria-pressed={cfg.homeId === h.id}
                className="rounded-full px-3 py-1 text-[13px]"
                style={cfg.homeId === h.id ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { border: '1px solid var(--border)', color: 'var(--text)' }}>
                {h.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <div className={`mb-1.5 flex items-baseline justify-between ${eyebrow}`}>
          <span>Stops</span><span className="font-mono text-[14px] normal-case tracking-normal text-ink tabular">{cfg.length}</span>
        </div>
        <input type="range" min={3} max={6} step={1} value={cfg.length} onChange={(e) => setRouteConfig({ length: Number(e.target.value) })} aria-label="Route length" className="w-full" />
      </div>
      <div>
        <div className={`mb-1.5 ${eyebrow}`}>Wander distance</div>
        <input type="range" min={0} max={2} step={1} value={WANDERS.findIndex((w) => w.id === cfg.wander)} onChange={(e) => setRouteConfig({ wander: WANDERS[Number(e.target.value)].id })} aria-label="Wander distance" aria-valuetext={WANDERS.find((w) => w.id === cfg.wander)?.label} className="w-full" />
        <div className="mt-0.5 flex justify-between text-[12px]">
          {WANDERS.map((w) => (
            <button key={w.id} onClick={() => setRouteConfig({ wander: w.id })} style={{ color: cfg.wander === w.id ? 'var(--text)' : 'var(--text-2)' }}>{w.label}</button>
          ))}
        </div>
        <p className="mt-1 text-[12px] text-ink-2">{WANDERS.find((w) => w.id === cfg.wander)?.hint}</p>
      </div>
      <label className="flex cursor-pointer items-center justify-between text-[14px]">
        Prefer unexplored artists
        <input type="checkbox" checked={cfg.preferUnexplored} onChange={(e) => setRouteConfig({ preferUnexplored: e.target.checked })} className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} />
      </label>
      <button
        onClick={() => {
          atlas.generate({ startMode });
          onDone?.();
        }}
        className="flex h-10 items-center justify-center gap-2 rounded-full text-[15px]"
        style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}
      >
        <Dice5 size={16} /> {route ? 'New detour' : 'Generate detour'}
      </button>
      {route && onDone && (
        <button onClick={onDone} className="-mt-1 text-[13px] text-ink-2 hover:text-ink">Back to the itinerary</button>
      )}
    </div>
  );
}

/** Slim itinerary for the active route (mockup 2): name, one-line settings with Edit, stops with their bridge reasons. */
export function RouteRail() {
  const atlas = useAtlas();
  const player = usePlayer();
  const { route, byId, theme, routeConfig: cfg } = atlas;
  const light = theme === 'light';
  const [editing, setEditing] = useState(false);
  const [naming, setNaming] = useState(false);
  const { share, copied } = useShare();
  if (!route || editing)
    return route ? (
      <div className="scroll-quiet -mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <RouteSettings onDone={() => setEditing(false)} />
      </div>
    ) : (
      <RouteSettings />
    );
  const playingRoute = player.isRoute && player.queue[0]?.artistId === route.nodeIds[0] && player.queue.length === route.nodeIds.length;
  const step = playingRoute ? (player.current?.routeStep ?? -1) : -1;
  const start = byId.get(route.nodeIds[0]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0">
        <div className={eyebrow}>Your detour</div>
        {naming ? (
          <input
            autoFocus
            defaultValue={route.name}
            aria-label="Route name"
            maxLength={60}
            onBlur={(e) => {
              atlas.renameRoute(e.target.value);
              setNaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setNaming(false);
            }}
            className="mt-0.5 w-full rounded-md bg-transparent font-display text-[26px] leading-tight outline-none"
            style={{ boxShadow: '0 1px 0 var(--accent)' }}
          />
        ) : (
          <button onClick={() => setNaming(true)} className="mt-0.5 block max-w-full truncate text-left font-display text-[26px] leading-tight" title="Rename route" style={{ fontWeight: light ? 400 : 500 }}>
            {route.name}
          </button>
        )}
        <div className="mt-2.5 flex items-center justify-between rounded-full px-3.5 py-1.5 text-[12.5px]" style={{ background: 'var(--chip)' }}>
          <span className="truncate text-ink-2">{start?.name} · {WANDERS.find((w) => w.id === cfg.wander)?.label} · {route.nodeIds.length}</span>
          <button onClick={() => setEditing(true)} className="shrink-0 pl-2" style={{ color: 'var(--accent)', fontWeight: 600 }}>Edit</button>
        </div>
        {(atlas.routeNotice || !atlas.routeComplete) && (
          <p className="mt-2 rounded-lg px-3 py-2 text-[12.5px]" style={{ background: 'var(--chip)', color: 'var(--text-2)' }} role="status">
            {atlas.routeNotice ?? `Only ${route.nodeIds.length} connected stops were possible from here, so this route is shorter.`}
          </p>
        )}
      </div>
      <ol aria-label="Route itinerary" className="scroll-quiet -mx-2 mt-3 min-h-0 flex-1 overflow-y-auto px-2">
        {route.nodeIds.map((id, i) => {
          const a = byId.get(id);
          if (!a) return null;
          const e = route.edges[i];
          const isNow = step === i;
          const t = a.tracks[0];
          return (
            <li key={id}>
              <button
                onClick={() => {
                  atlas.select(id);
                  atlas.focusNode(id);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[var(--chip)]"
                style={isNow ? { background: 'var(--chip)' } : undefined}
                aria-current={isNow ? 'step' : undefined}
              >
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full font-mono text-[12.5px] tabular"
                  style={
                    isNow || !light
                      ? { background: light ? routeShade(i, route.nodeIds.length) : 'var(--accent)', color: light ? '#fff' : 'var(--accent-ink)' }
                      : { boxShadow: `inset 0 0 0 1.5px ${routeShade(i, route.nodeIds.length)}`, color: routeShade(i, route.nodeIds.length) }
                  }
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate" style={{ fontFamily: light ? 'var(--font-display)' : 'var(--font-ui)', fontSize: light ? 18 : 15, fontWeight: light ? 400 : 600 }}>{a.name}</span>
                    {isNow && <span className="shrink-0 text-[11.5px]" style={{ color: 'var(--accent-2)' }}>playing</span>}
                  </span>
                  <span className="flex items-baseline justify-between gap-2 text-[12.5px] text-ink-2">
                    <span className="truncate">{t?.title}</span>
                    <span className="shrink-0 font-mono tabular">{t?.duration}</span>
                  </span>
                </span>
              </button>
              {e && (
                <p className="my-0.5 ml-[21px] border-l py-1 pl-[22px] text-[12.5px] italic leading-snug text-ink-2" style={{ borderColor: 'var(--border)', borderLeftStyle: 'dotted', fontFamily: light ? 'var(--font-display)' : undefined }} title={e.reason}>
                  {e.short}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-3 shrink-0">
        <div className="flex gap-2">
          <button
            onClick={() => {
              if (playingRoute && step >= 0) return player.toggle();
              player.playQueue(atlas.queueForRoute(route), 0, { route: true });
              route.nodeIds.forEach((id) => atlas.markHeard(id));
            }}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-[14px]"
            style={{ background: light ? 'var(--accent)' : 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}
          >
            {playingRoute && step >= 0 && player.playing ? <Pause size={14} fill="currentColor" strokeWidth={0} /> : <Play size={14} fill="currentColor" strokeWidth={0} />}
            {playingRoute && step >= 0 ? (player.playing ? 'Pause route' : 'Resume route') : 'Play route'}
          </button>
          <IconBtn label="Reroll route" onClick={atlas.reroll}><RotateCw size={15} /></IconBtn>
          <IconBtn label={atlas.isRouteSaved ? 'Route saved' : 'Save route'} onClick={atlas.saveRoute} active={atlas.isRouteSaved}>
            <Bookmark size={15} fill={atlas.isRouteSaved ? 'currentColor' : 'none'} />
          </IconBtn>
          <IconBtn label={copied === route.id ? 'Link copied' : 'Copy share link'} onClick={() => void share(route)} active={copied === route.id}>
            <Link2 size={15} />
          </IconBtn>
          <IconBtn label="Download route image" onClick={() => void import('../utils/shareImage.ts').then((m) => m.downloadRouteImage(atlas.byId, route))}>
            <ImageDown size={15} />
          </IconBtn>
        </div>
        <div className="mt-1.5 flex justify-between text-[12px] text-ink-2">
          <span role="status" aria-live="polite">{copied === route.id ? 'Link copied: anyone with it sees this route.' : ''}</span>
          <button onClick={atlas.clearRoute} className="hover:text-ink">Clear route</button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ border: '1px solid var(--border)', color: active ? 'var(--accent-2)' : 'var(--text)' }}>
      {children}
    </button>
  );
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};

/** Saved / History (B6): saved routes, favourite artists and tracks, recently played. */
export function SavedBody() {
  const atlas = useAtlas();
  const player = usePlayer();
  const { user, byId } = atlas;
  const { share, copied } = useShare();
  const tracks = new Map(atlas.artists.flatMap((a) => a.tracks.map((t, i) => [t.id, { a, t, i }] as const)));
  const playTrack = (trackId: string) => {
    const hit = tracks.get(trackId);
    if (!hit) return;
    const q = atlas.queueForArtist(hit.a);
    player.play(q[hit.i], q);
    atlas.markHeard(hit.a.id);
  };
  const favTracks = user.favoriteTracks.map((id) => tracks.get(id)).filter((x) => !!x);
  const history = user.history.filter((h) => tracks.has(h.trackId));
  const empty = !user.savedRoutes.length && !user.favorites.length && !favTracks.length && !history.length;
  const h3 = `mb-1.5 mt-4 first:mt-0 ${eyebrow}`;
  return (
    <div className="flex flex-col">
      {empty && <p className="text-[14px] text-ink-2">Nothing saved yet. Favourite an artist or a track, save a detour, or just play something: it all shows up here.</p>}
      {user.savedRoutes.length > 0 && (
        <section>
          <h3 className={h3}>Saved routes</h3>
          <ul className="flex flex-col gap-1">
            {user.savedRoutes.map((r) => (
              <li key={r.id} className="flex items-center gap-1">
                <button onClick={() => atlas.loadRoute(r)} className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--chip)]" title={r.nodeIds.map((id) => byId.get(id)?.name ?? '?').join(' → ')}>
                  <span className="block truncate text-[14px]">{r.name}</span>
                  <span className="block truncate text-[12px] text-ink-2">{r.nodeIds.map((id) => byId.get(id)?.name ?? '?').join(' → ')}</span>
                </button>
                <button onClick={() => void share(r)} aria-label={`Copy share link for ${r.name}`} title={copied === r.id ? 'Link copied' : 'Copy share link'} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink" style={copied === r.id ? { color: 'var(--accent-2)' } : undefined}><Link2 size={13} /></button>
                <button onClick={() => atlas.deleteRoute(r.id)} aria-label={`Delete saved route ${r.name}`} title="Delete saved route" className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink"><Trash2 size={13} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {user.favorites.length > 0 && (
        <section>
          <h3 className={h3}>Favourite artists</h3>
          <div className="flex flex-wrap gap-1.5">
            {user.favorites.map((id) => byId.get(id)).filter((a) => !!a).map((a) => (
              <button key={a.id} onClick={() => { atlas.select(a.id); atlas.focusNode(a.id); }} className="flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[13px]" style={{ border: '1px solid var(--border)' }}>
                <Portrait artist={a} size={22} /> {a.name}
              </button>
            ))}
          </div>
        </section>
      )}
      {favTracks.length > 0 && (
        <section>
          <h3 className={h3}>Favourite tracks</h3>
          <ul>
            {favTracks.map(({ a, t }) => (
              <li key={t.id}>
                <button onClick={() => playTrack(t.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--chip)]">
                  <Heart size={13} fill="var(--accent-2)" color="var(--accent-2)" className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{t.title} <span className="text-ink-2">· {t.artist ?? a.name}</span></span>
                  <span className="font-mono text-[12px] text-ink-2">{t.duration}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {history.length > 0 && (
        <section>
          <h3 className={`${h3} flex items-center justify-between`}>
            <span>Recently played</span>
            <button onClick={atlas.clearHistory} className="normal-case tracking-normal hover:text-ink">Clear</button>
          </h3>
          <ul>
            {history.slice(0, 15).map((h) => {
              const hit = tracks.get(h.trackId)!;
              return (
                <li key={h.trackId + h.at}>
                  <button onClick={() => playTrack(h.trackId)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--chip)]">
                    <Portrait artist={hit.a} size={26} shape="square" radius={5} trackIndex={hit.i} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px]">{hit.t.title}</span>
                      <span className="block truncate text-[12px] text-ink-2">{hit.t.artist ?? hit.a.name} · {ago(h.at)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Desktop/tablet left column: Detour | Saved, sized by the layout model so it never meets the dock or the video tray. */
export function LeftColumn() {
  const atlas = useAtlas();
  const layout = useLayout();
  const { route, routePanelOpen, setRoutePanelOpen, theme, user } = atlas;
  const light = theme === 'light';
  const top = layout.toolbar.y + 50;
  if (!routePanelOpen || !layout.left) {
    if (!route && user.savedRoutes.length === 0) return null;
    // Compass and Passport put their own header in this spot; the pill would cover it.
    if (atlas.view === 'compass' || atlas.view === 'passport') return null;
    return (
      <button
        onClick={() => (route ? setRoutePanelOpen(true) : atlas.setView('passport'))}
        className="absolute z-20 flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px]"
        style={{ top, left: 28, background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--text)', boxShadow: light ? 'var(--shadow)' : undefined }}
        title={route ? 'Open route panel' : 'Open saved routes in your passport'}
      >
        <span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent-2)' }} />
        {route ? `${route.name} · ${route.nodeIds.length} stops` : `Saved routes · ${user.savedRoutes.length}`}
        <ChevronDown size={14} />
      </button>
    );
  }
  const r = layout.left;
  const panelStyle = light
    ? { background: 'var(--panel)', borderRadius: 22, border: '1px solid #e3e9e4', boxShadow: 'var(--shadow)' }
    : { background: 'var(--panel)', borderRadius: 12, border: '1px solid var(--border)', boxShadow: '0 20px 50px rgba(0,0,0,.35)' };
  return (
    <section
      aria-label="Take a Detour"
      data-left-column
      className="rise absolute z-20 flex flex-col overflow-hidden"
      style={{ left: r.x, top: r.y, width: r.w, height: r.h, ...panelStyle }}
    >
      <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-1">
        <h2 className="px-1 text-[13px]" style={{ fontWeight: 600 }}>{route ? 'Detour' : 'Take a Detour'}</h2>
        <button onClick={() => setRoutePanelOpen(false)} aria-label="Collapse panel" title="Collapse panel" className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={16} /></button>
      </div>
      <div className={`flex min-h-0 flex-1 flex-col px-5 pt-2 pb-4 ${!route ? 'scroll-quiet overflow-y-auto' : ''}`}>
        <RouteRail />
      </div>
    </section>
  );
}
