import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AtlasProvider, useAtlas } from './state/AtlasContext.tsx';
import { PlayerProvider, usePlayer } from './player/PlayerContext.tsx';
import { PlayerSurface, useActiveSlot } from './player/PlayerSurface.tsx';
import { LayoutCtx } from './state/LayoutContext.tsx';
import { computeLayout } from './layout.ts';
import { TopBar } from './components/TopBar.tsx';
import { ArtistDrawer } from './components/ArtistDrawer.tsx';
import { LeftColumn } from './components/LeftColumn.tsx';
import { PlayerDock } from './components/PlayerDock.tsx';
import { DockTray } from './components/DockTray.tsx';
import { CanvasToolbar } from './components/CanvasToolbar.tsx';
import { AddArtistModal } from './components/AddArtistModal.tsx';
import { HelpSheet } from './components/HelpSheet.tsx';
import { PhoneSheet } from './components/PhoneSheet.tsx';
import { SkipNotice } from './components/SkipNotice.tsx';
import { RadioController, RadioStrip } from './components/Radio.tsx';
import { Welcome } from './components/Welcome.tsx';
import { TrackAnnouncer } from './components/TrackAnnouncer.tsx';
import { useForYou } from './components/ForYou.tsx';

// The compass and the passport load on first use, so the map opens without them.
const MindmapCanvas = lazy(() => import('./components/MindmapCanvas.tsx').then((m) => ({ default: m.MindmapCanvas })));
const GridView = lazy(() => import('./components/GridView.tsx').then((m) => ({ default: m.GridView })));
const CompassView = lazy(() => import('./components/CompassView.tsx'));
const PassportView = lazy(() => import('./components/PassportView.tsx'));
import type { UserState } from './types/music.ts';

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

function ImportDialog({ incoming, onClose }: { incoming: UserState; onClose: () => void }) {
  const { importState, theme } = useAtlas();
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label="Import backup" className="rise w-[min(420px,100%)] p-6" style={{ background: 'var(--panel)', borderRadius: theme === 'light' ? 24 : 14, border: '1px solid var(--border)' }}>
        <h2 className="font-display text-[24px]">Import backup</h2>
        <p className="mt-2 text-[14px] text-ink-2">
          {incoming.favorites.length} favourites, {incoming.heard.length} heard, {incoming.savedRoutes.length} saved routes, {incoming.customArtists.length} custom artists and {incoming.history.length} recently played.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="h-10 rounded-full px-4 text-[14px]" style={{ border: '1px solid var(--border)' }}>Cancel</button>
          <button onClick={() => { importState(incoming, 'replace'); onClose(); }} className="h-10 rounded-full px-4 text-[14px]" style={{ border: '1px solid var(--border)' }}>Replace mine</button>
          <button onClick={() => { importState(incoming, 'merge'); onClose(); }} className="h-10 rounded-full px-5 text-[14px]" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>Merge</button>
        </div>
      </div>
    </div>
  );
}

/** Keys that belong to whatever has focus: fields, sliders, radio groups, and anything inside an open dialog. */
function ownsKeys(t: HTMLElement) {
  return !!t.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="radiogroup"], [role="dialog"], [role="menu"], [data-owns-keys]');
}

function Shell() {
  const atlas = useAtlas();
  const player = usePlayer();
  const { theme, view, selectedId, route } = atlas;
  const { w, h } = useViewport();
  const tray = useActiveSlot() === 'tray';
  const [adding, setAdding] = useState(false);
  const [incoming, setIncoming] = useState<UserState | null>(null);
  const [help, setHelp] = useState(false);
  const [changingHomes, setChangingHomes] = useState(false);
  // A visitor arriving on a shared route link goes straight to that route.
  const [welcome, setWelcome] = useState(() => !atlas.user.welcomed && !window.location.hash.includes('route='));
  useEffect(() => {
    if (!atlas.user.welcomed && !welcome) atlas.finishWelcome(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Light theme with nothing playing: For you sits in its own row inside the dock pill, and the layout makes room for it
  const forYouPicks = useForYou();
  const forYouRow = theme === 'light' && !player.current && !atlas.radio && forYouPicks.length > 0;
  const layout = useMemo(
    () => computeLayout({ w, h, theme, leftPanel: atlas.routePanelOpen && w > 480, card: !!selectedId && w > 480, tray, forYouRow }),
    [w, h, theme, atlas.routePanelOpen, selectedId, tray, forYouRow],
  );
  const phone = layout.mode === 'phone';

  // Recently played (B6): record each track once it starts.
  const lastLogged = useRef('');
  useEffect(() => {
    const c = player.current;
    if (!c || !player.playing) return;
    const key = `${c.track.id}:${player.index}:${player.queue.length}`;
    if (key === lastLogged.current) return;
    lastLogged.current = key;
    atlas.addHistory(c.track.id, c.artistId);
  }, [player.current, player.playing, player.index, player.queue.length, atlas]);

  // While a route plays, the card follows the stop that is playing (desktop and tablet).
  const lastStep = useRef<string>('');
  useEffect(() => {
    const c = player.current;
    if (!c || !player.isRoute || c.routeStep === undefined || phone) return;
    const key = `${c.artistId}:${c.routeStep}`;
    if (key === lastStep.current) return;
    lastStep.current = key;
    atlas.select(c.artistId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.current, player.isRoute, phone]);

  // Keyboard (B5): Space play/pause · ←/→ previous/next stop or track · / search · ? help · Esc closes the top layer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === 'Escape') {
        if (adding || incoming || welcome || changingHomes) { if (changingHomes) setChangingHomes(false); return; } // modals handle their own Esc
        if (help) return setHelp(false);
        if (selectedId) atlas.select(null);
        else if (atlas.routePanelOpen) atlas.setRoutePanelOpen(false);
        return;
      }
      if (adding || incoming || welcome || changingHomes || e.metaKey || e.ctrlKey || e.altKey) return;
      // "?" also hides the sheet while focus is inside it (its close button)
      if (e.key === '?' && help && t.closest('[aria-label="Keyboard shortcuts"]')) {
        e.preventDefault();
        setHelp(false);
        return;
      }
      if (ownsKeys(t)) return;
      if (e.key === '?') {
        e.preventDefault();
        setHelp((x) => !x);
        return;
      }
      if (help) return;
      if (e.key === '/') {
        const el = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (el) {
          e.preventDefault();
          el.focus();
        }
        return;
      }
      if (e.code === 'Space' && !t.closest('button, a')) {
        if (player.current) {
          e.preventDefault();
          player.toggle();
        }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (t.closest('.react-flow__node')) return;
        const fwd = e.key === 'ArrowRight';
        if (player.current) {
          e.preventDefault();
          if (fwd) player.next();
          else player.prev();
        } else if (route && fwd) {
          e.preventDefault();
          player.playQueue(atlas.queueForRoute(route), 0, { route: true });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [adding, incoming, help, selectedId, atlas, player, route, welcome, changingHomes]);

  const finishWelcome = (ids: string[] | null) => {
    atlas.finishWelcome(ids);
    setWelcome(false);
    // the first home base starts playing straight away
    const first = ids?.[0] ? atlas.byId.get(ids[0]) : atlas.homes[0];
    if (first) {
      const q = atlas.queueForArtist(first);
      if (q.length) { player.play(q[0], q); atlas.markHeard(first.id); }
    }
  };
  // every view loads on first use (code split); the map is fetched straight away as it is the usual first view
  const mainView = (
    <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-ink-2" role="status">Loading the {phone || view === 'map' ? 'map' : view}…</div>}>
      {phone || view === 'map' ? <MindmapCanvas /> : view === 'grid' ? <GridView /> : view === 'compass' ? <CompassView /> : <PassportView />}
    </Suspense>
  );

  const onDetour = () => atlas.generate();

  return (
    <LayoutCtx.Provider value={layout}>
      <div className="relative h-full w-full overflow-hidden" style={{ background: 'var(--bg)' }}>
        {mainView}
        <TopBar onDetour={onDetour} compact={w < 1180} tiny={w < 640} phone={phone} />
        {!phone && (
          <>
            <CanvasToolbar top={layout.toolbar.y} left={layout.toolbar.x} onAddArtist={() => setAdding(true)} onImport={(s) => s && setIncoming(s)} onHelp={() => setHelp(true)} onChangeHomes={() => setChangingHomes(true)} showProgress={w >= 760} iconOnly={w < 1100} />
            <LeftColumn />
            <ArtistDrawer narrow={layout.mode === 'narrow'} />
            <PlayerDock tiny={w < 640} />
          </>
        )}
        <DockTray w={w} h={h} />
        <RadioController />
        <TrackAnnouncer />
        {!phone && <RadioStrip />}
        <SkipNotice />
        {phone && <PhoneSheet onAddArtist={() => setAdding(true)} onChangeHomes={() => setChangingHomes(true)} />}
        {welcome && <Welcome onDone={finishWelcome} />}
        {changingHomes && <Welcome change initial={atlas.user.homeBases ?? []} onCancel={() => setChangingHomes(false)} onDone={(ids) => { atlas.setHomeBases(ids); setChangingHomes(false); }} />}
        {adding && <AddArtistModal onClose={() => setAdding(false)} />}
        {incoming && <ImportDialog incoming={incoming} onClose={() => setIncoming(null)} />}
        {help && <HelpSheet onClose={() => setHelp(false)} />}
      </div>
    </LayoutCtx.Provider>
  );
}

export default function App() {
  return (
    <AtlasProvider>
      <PlayerProvider>
        <Shell />
        {/* Mounted once, outside every theme- or view-dependent subtree, so playback never restarts. */}
        <PlayerSurface />
      </PlayerProvider>
    </AtlasProvider>
  );
}
