import { useEffect, useRef, useState } from 'react';
import { Compass, Download, Home, Keyboard, LayoutGrid, Map as MapIcon, Moon, MoreHorizontal, Plus, Route as RouteIcon, SlidersHorizontal, Stamp, Sun, Upload } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { CLUSTERS, MOODS, clusterOf } from '../data/seedGraph.ts';
import { isArtist } from '../utils/artists.ts';
import type { Level } from '../types/music.ts';
import { exportState, parseState } from '../utils/storage.ts';

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function RangePick({ label, value, onChange }: { label: string; value: [Level, Level]; onChange: (v: [Level, Level]) => void }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[12px] text-ink-2">
        <span>{label}</span>
        <span className="font-mono tabular">{value[0]}–{value[1]}</span>
      </div>
      <div className="flex gap-1" role="group" aria-label={`${label} range`}>
        {([1, 2, 3, 4, 5] as Level[]).map((n) => {
          const on = n >= value[0] && n <= value[1];
          return (
            <button
              key={n}
              aria-label={`${label} ${n}`}
              aria-pressed={on}
              onClick={() => {
                // click outside range extends it; click an end shrinks it; click inside narrows to that value
                if (n < value[0]) onChange([n, value[1]]);
                else if (n > value[1]) onChange([value[0], n]);
                else if (value[0] === value[1]) onChange([1, 5]);
                else onChange([n, n]);
              }}
              className="h-7 flex-1 rounded-md font-mono text-[12px]"
              style={on ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { background: 'var(--chip)', color: 'var(--text-2)' }}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Progress (B2): how much of the atlas you've heard, and how many territories you've set foot in. */
export function ProgressChip({ compact = false }: { compact?: boolean }) {
  const { artists: all, isHeard, theme } = useAtlas();
  const artists = all.filter(isArtist);
  const heard = artists.filter((a) => isHeard(a.id));
  const territories = new Set(heard.map(clusterOf)).size;
  const frac = artists.length ? heard.length / artists.length : 0;
  const r = 9, c = 2 * Math.PI * r;
  return (
    <div
      className="flex items-center gap-2.5 rounded-full py-1 pl-1.5 pr-3.5"
      data-progress
      title={`${heard.length} of ${artists.length} artists heard · ${territories} of ${CLUSTERS.length} territories`}
      style={theme === 'light' ? { background: 'var(--panel)', border: '1px solid #e3e9e4', boxShadow: '0 6px 18px rgba(26,43,35,.07)' } : { background: 'color-mix(in srgb, var(--panel) 80%, transparent)', border: '1px solid var(--border)' }}
    >
      <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
        <circle cx={12} cy={12} r={r} fill="none" stroke="var(--border)" strokeWidth={3} />
        <circle cx={12} cy={12} r={r} fill="none" stroke="var(--accent-2)" strokeWidth={3} strokeDasharray={`${c * frac} ${c}`} strokeLinecap="round" transform="rotate(-90 12 12)" />
      </svg>
      <span className="leading-tight">
        {!compact && <span className="block text-[10.5px] uppercase tracking-[0.1em] text-ink-2">Your atlas</span>}
        <span className="block text-[13px]" style={{ fontWeight: 600 }}>
          {heard.length} of {artists.length} heard{compact ? '' : ` · ${territories} of ${CLUSTERS.length} territories`}
        </span>
      </span>
    </div>
  );
}

const VIEWS = [
  { id: 'map', label: 'Mindmap', icon: <MapIcon size={14} /> },
  { id: 'grid', label: 'Grid', icon: <LayoutGrid size={14} /> },
  { id: 'compass', label: 'Compass', icon: <Compass size={14} /> },
  { id: 'passport', label: 'Passport', icon: <Stamp size={14} /> },
] as const;

export function CanvasToolbar({ top, left, onAddArtist, onImport, onHelp, onChangeHomes, showProgress = true, iconOnly = false }: { top: number; left: number; onAddArtist: () => void; onImport: (s: ReturnType<typeof parseState>) => void; onHelp: () => void; onChangeHomes: () => void; showProgress?: boolean; iconOnly?: boolean }) {
  const atlas = useAtlas();
  const { theme, setTheme, view, setView, filters, setFilters, filtersActive, resetFilters, user } = atlas;
  const light = theme === 'light';
  const filt = usePopover();
  const more = usePopover();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');

  const surface = light
    ? { background: 'var(--panel)', border: '1px solid #e3e9e4', boxShadow: '0 6px 18px rgba(26,43,35,.07)' }
    : { background: 'color-mix(in srgb, var(--panel) 80%, transparent)', border: '1px solid var(--border)' };
  const iconBtn = 'relative grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:text-ink transition-colors';
  const pop = 'absolute left-0 top-[44px] z-40 rounded-2xl p-4 rise';
  const popStyle = { ...surface, background: 'var(--panel)', boxShadow: light ? 'var(--shadow)' : '0 18px 40px rgba(0,0,0,.45)' };

  return (
    <div className="absolute z-30 flex items-center gap-2" style={{ top, left }}>
      <div className="flex items-center gap-0.5 rounded-full p-[3px]" style={surface} role="group" aria-label="View">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            aria-pressed={view === v.id}
            aria-label={iconOnly ? v.label : undefined}
            title={iconOnly ? v.label : undefined}
            className={`flex h-8 items-center gap-1.5 rounded-full text-[13px] transition-colors ${iconOnly ? 'w-8 justify-center' : 'px-3'}`}
            style={view === v.id ? { background: light ? 'var(--chip-active)' : '#343c4c', color: 'var(--text)' } : { color: 'var(--text-2)' }}
          >
            {v.icon}{!iconOnly && <> {v.label}</>}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-0.5 rounded-full p-[3px]" style={surface}>
        <div ref={filt.ref} className="relative">
          <button className={iconBtn} aria-label="Filters" aria-expanded={filt.open} title="Filters" onClick={() => filt.setOpen((o) => !o)}>
            <SlidersHorizontal size={15} />
            {filtersActive && <span className="absolute right-1 top-1 h-2 w-2 rounded-full" style={{ background: 'var(--accent-2)' }} />}
          </button>
          {filt.open && (
            <div className={`${pop} scroll-quiet w-[330px] overflow-y-auto`} style={{ ...popStyle, maxHeight: 'calc(100vh - 200px)' }} role="dialog" aria-label="Filters">
              <div className="mb-2 text-[12px] uppercase tracking-[0.08em] text-ink-2">Mood</div>
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => {
                  const on = filters.moods.includes(m.id);
                  return (
                    <button key={m.id} aria-pressed={on} onClick={() => setFilters({ moods: on ? filters.moods.filter((x) => x !== m.id) : [...filters.moods, m.id] })}
                      className="rounded-full px-3 py-1 text-[13px]" style={on ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { background: 'var(--chip)', color: 'var(--text)' }}>
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <div className="mb-2 mt-4 text-[12px] uppercase tracking-[0.08em] text-ink-2">Territory</div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Territory">
                {CLUSTERS.map((c) => {
                  const on = filters.clusters.includes(c.id);
                  return (
                    <button key={c.id} aria-pressed={on} onClick={() => setFilters({ clusters: on ? filters.clusters.filter((x) => x !== c.id) : [...filters.clusters, c.id] })}
                      className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px]" style={on ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { background: 'var(--chip)', color: 'var(--text)' }}>
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--c-${c.id})` }} aria-hidden />
                      {theme === 'light' ? c.lightLabel : c.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-col gap-3">
                <RangePick label="Energy" value={filters.energy} onChange={(v) => setFilters({ energy: v })} />
                <RangePick label="Lightness" value={filters.lightness} onChange={(v) => setFilters({ lightness: v })} />
              </div>
              <label className="mt-4 flex cursor-pointer items-center justify-between text-[14px]">
                Unexplored only
                <input type="checkbox" checked={filters.unexploredOnly} onChange={(e) => setFilters({ unexploredOnly: e.target.checked })} className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} />
              </label>
              <button onClick={resetFilters} disabled={!filtersActive} className="mt-3 text-[13px] text-ink-2 hover:text-ink disabled:opacity-40">Reset filters</button>
            </div>
          )}
        </div>
        <button
          className={iconBtn}
          aria-label="Take a Detour panel"
          title="Take a Detour panel"
          aria-pressed={atlas.routePanelOpen && atlas.leftTab === 'detour'}
          onClick={() => {
            const on = atlas.routePanelOpen && atlas.leftTab === 'detour';
            atlas.setLeftTab('detour');
            atlas.setRoutePanelOpen(!on);
          }}
          style={atlas.routePanelOpen && atlas.leftTab === 'detour' ? { color: 'var(--text)' } : undefined}
        >
          <RouteIcon size={15} />
        </button>
        <div ref={more.ref} className="relative">
          <button className={iconBtn} aria-label="More: home bases, add artist, export, import" aria-expanded={more.open} title="More" onClick={() => more.setOpen((o) => !o)}>
            <MoreHorizontal size={16} />
          </button>
          {more.open && (
            <div className={`${pop} w-[240px] p-2`} style={popStyle} role="menu">
              <MenuItem icon={<Home size={15} />} label="Change home bases…" onClick={() => { more.setOpen(false); onChangeHomes(); }} />
              <MenuItem icon={<Plus size={15} />} label="Add artist" onClick={() => { more.setOpen(false); onAddArtist(); }} />
              <MenuItem icon={<Download size={15} />} label="Export my atlas (JSON)" onClick={() => { exportState(user); more.setOpen(false); }} />
              <MenuItem icon={<Upload size={15} />} label="Import from JSON…" onClick={() => fileRef.current?.click()} />
              <MenuItem icon={<Keyboard size={15} />} label="Keyboard shortcuts  ?" onClick={() => { more.setOpen(false); onHelp(); }} />
              {importError && <p className="px-3 py-1 text-[12px]" style={{ color: '#d9776b' }}>{importError}</p>}
              <div className="mx-3 my-1.5 h-px" style={{ background: 'var(--border)' }} />
              <p className="px-3 pb-1 text-[12px] text-ink-2">
                {user.favorites.length} favourites · {user.heard.length} heard · {user.savedRoutes.length} routes · {user.customArtists.length} custom
              </p>
            </div>
          )}
        </div>
        {light && (
          <button className={iconBtn} aria-label="Switch to dark theme" title="Dark theme" onClick={() => setTheme('dark')}>
            <Moon size={15} />
          </button>
        )}
        {!light && (
          <button className={`${iconBtn} md:hidden`} aria-label="Switch to light theme" title="Light theme" onClick={() => setTheme('light')}>
            <Sun size={15} />
          </button>
        )}
      </div>
      {showProgress && <ProgressChip />}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const parsed = parseState(JSON.parse(await f.text()));
            if (!parsed) throw new Error('bad');
            setImportError('');
            more.setOpen(false);
            onImport(parsed);
          } catch {
            setImportError('That file is not a Music Atlas backup.');
          }
        }}
      />
    </div>
  );
}

function MenuItem({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[14px] hover:bg-[var(--chip)]" style={{ color: 'var(--text)' }}>
      <span className="text-ink-2">{icon}</span>
      {label}
    </button>
  );
}
