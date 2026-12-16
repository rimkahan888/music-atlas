import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Radio } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { useNowPlaying, usePlayer } from '../player/PlayerContext.tsx';
import { NowPlayingMark } from './map/NowPlayingMark.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { CLUSTER_LABEL, CLUSTERS, clusterOf } from '../data/seedGraph.ts';
import { isArtist } from '../utils/artists.ts';
import { compassLayout, inSpot, spotName, spotPresets, SPOT_ASPECT, type Spot } from '../utils/discovery.ts';
import { Portrait } from './Portrait.tsx';
import { ViewPlayerSlot } from './ViewPlayerSlot.tsx';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Mood compass (Mockup 1): every artist by energy (x) and lightness (y); a draggable, resizable spot picks a mood. */
export default function CompassView({ embedded = false }: { embedded?: boolean }) {
  const atlas = useAtlas();
  const player = usePlayer();
  const layout = useLayout();
  const { artists, theme, isHeard, matches, compassSpot: spot, setCompassSpot: setSpot, compassPreset: preset, setCompassPreset: setPreset } = atlas;
  const light = theme === 'light';
  const phone = layout.mode === 'phone' || embedded;
  const real = useMemo(() => artists.filter(isArtist), [artists]);
  const pos = useMemo(() => compassLayout(real), [real]);
  const now = useNowPlaying();
  const nowArtist = now.id ? real.find((a) => a.id === now.id) : undefined;
  const nowPos = nowArtist ? pos.get(nowArtist.id) : undefined;
  const presets = useMemo(() => spotPresets(real), [real]);
  const plotRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 700, h: 400 });
  const [onlyNew, setOnlyNew] = useState(false);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(200, e.contentRect.width), h: Math.max(160, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const aspect = size.w / size.h;
  const inside = useMemo(
    () => real.filter((a) => pos.has(a.id) && inSpot(pos.get(a.id)!, spot, aspect)).sort((p, q) => Number(isHeard(p.id)) - Number(isHeard(q.id)) || p.name.localeCompare(q.name)),
    [real, pos, spot, aspect, isHeard],
  );
  const pool = onlyNew ? inside.filter((a) => !isHeard(a.id)) : inside;
  const territories = new Set(inside.map(clusterOf)).size;
  const heardN = inside.filter((a) => isHeard(a.id)).length;
  const name = preset ? presets.find((p) => p.id === preset)?.label ?? spotName(spot) : spotName(spot);

  // ── dragging and resizing with the pointer
  const drag = useRef<{ mode: 'move' | 'size'; x0: number; y0: number; s0: Spot } | null>(null);
  const onDown = (mode: 'move' | 'size') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { mode, x0: e.clientX, y0: e.clientY, s0: spot };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x0) / size.w, dy = (e.clientY - d.y0) / size.h;
    setPreset(null);
    if (d.mode === 'move') setSpot({ ...d.s0, x: clamp(d.s0.x + dx, 0, 1), y: clamp(d.s0.y + dy, 0, 1) });
    else setSpot({ ...d.s0, r: clamp(d.s0.r + dx, 0.04, 0.4) });
  };
  const onUp = () => { drag.current = null; };
  // ── keyboard: arrows move, + / − (or [ ]) resize, Shift for bigger steps
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.08 : 0.025;
    let s = spot;
    if (e.key === 'ArrowLeft') s = { ...s, x: clamp(s.x - step, 0, 1) };
    else if (e.key === 'ArrowRight') s = { ...s, x: clamp(s.x + step, 0, 1) };
    else if (e.key === 'ArrowUp') s = { ...s, y: clamp(s.y - step, 0, 1) };
    else if (e.key === 'ArrowDown') s = { ...s, y: clamp(s.y + step, 0, 1) };
    else if (e.key === '+' || e.key === '=' || e.key === ']') s = { ...s, r: clamp(s.r + 0.01, 0.04, 0.4) };
    else if (e.key === '-' || e.key === '_' || e.key === '[') s = { ...s, r: clamp(s.r - 0.01, 0.04, 0.4) };
    else return;
    e.preventDefault();
    setPreset(null);
    setSpot(s);
  };

  const play = (list = pool) => {
    if (!list.length) return;
    atlas.startRadio({ kind: 'spot', label: name, pool: list.map((a) => a.id), onlyNew });
  };

  const top = phone ? (embedded ? 0 : layout.toolbar.y + 8) : layout.toolbar.y + 56;
  const bottomGap = embedded ? 0 : window.innerHeight - layout.dock.y + (phone ? 8 : 18);
  const dotR = phone ? 3.5 : 5.5;
  const cx = spot.x * size.w, cy = spot.y * size.h, r = spot.r * size.w, ry = spot.r * SPOT_ASPECT * size.h;
  const panel = { background: 'var(--panel)', border: `1px solid ${light ? '#e3e9e4' : 'var(--border)'}`, borderRadius: light ? 24 : 14, boxShadow: light ? '0 6px 18px rgba(26,43,35,.07)' : undefined };
  const chip = (on: boolean) => ({ background: on ? (light ? 'var(--chip-active)' : '#343c4c') : light ? 'var(--panel)' : 'color-mix(in srgb, var(--panel) 85%, transparent)', border: '1px solid var(--border)', color: on ? 'var(--text)' : 'var(--text-2)' });
  const listShown = showAll ? inside : inside.slice(0, phone ? 4 : 6);

  return (
    <div
      data-compass
      className={embedded ? 'flex flex-col gap-3' : `absolute flex gap-4 ${phone ? 'scroll-quiet flex-col overflow-y-auto' : ''}`}
      style={embedded ? undefined : { top, bottom: bottomGap, left: layout.viewLeft + (phone ? 10 : 28), right: layout.insets.right + (phone ? 10 : 28) }}
    >
      <section aria-label="Mood compass" className={`relative flex min-w-0 flex-col ${phone ? 'shrink-0' : 'flex-1'}`} style={phone ? { height: embedded ? 390 : 400 } : undefined}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Preset spots">
          {presets.map((p) => (
            <button key={p.id} aria-pressed={preset === p.id} onClick={() => { setPreset(p.id); setSpot(p.spot); }} className="h-8 rounded-full px-3 text-[13px] transition-colors" style={chip(preset === p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="relative flex min-h-0 flex-1">
          {/* y axis */}
          <div className="flex w-14 shrink-0 flex-col justify-between py-1 pr-2 text-right font-mono text-[10.5px] uppercase tracking-wider text-ink-2" aria-hidden>
            <span>Bright</span>
            <span className="normal-case tracking-normal">lightness ↑</span>
            <span>Moody</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div
              ref={plotRef}
              data-compass-plot
              className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
              style={{ ...panel, boxShadow: undefined, background: light ? 'color-mix(in srgb, var(--panel) 70%, transparent)' : 'color-mix(in srgb, var(--panel) 55%, transparent)' }}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerDown={(e) => {
                // tap empty space: move the spot there
                if (e.target !== e.currentTarget && !(e.target as Element).closest('[data-compass-bg]')) return;
                const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setPreset(null);
                setSpot({ ...spot, x: clamp((e.clientX - b.left) / size.w, 0, 1), y: clamp((e.clientY - b.top) / size.h, 0, 1) });
              }}
            >
              <svg width={size.w} height={size.h} className="absolute inset-0" aria-hidden data-compass-bg>
                {[0.25, 0.5, 0.75].map((f) => (
                  <g key={f} stroke="var(--border)" strokeDasharray="2 6">
                    <line x1={f * size.w} x2={f * size.w} y1={0} y2={size.h} />
                    <line y1={f * size.h} y2={f * size.h} x1={0} x2={size.w} />
                  </g>
                ))}
                {/* spot */}
                <ellipse cx={cx} cy={cy} rx={r} ry={ry} fill={light ? 'color-mix(in srgb, var(--accent-2) 10%, transparent)' : 'rgba(10,12,18,.55)'} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="5 5" />
                {artists.map((a) => {
                  const p = pos.get(a.id);
                  if (!p) return null;
                  const on = inSpot(p, spot, aspect);
                  const heard = isHeard(a.id);
                  const c = `var(--c-${clusterOf(a)})`;
                  const dim = !on || !matches(a);
                  return (
                    <circle
                      key={a.id}
                      data-compass-dot={a.id}
                      data-in={on ? '' : undefined}
                      cx={p.x * size.w}
                      cy={p.y * size.h}
                      r={heard ? dotR - 0.6 : dotR}
                      fill={heard ? 'transparent' : c}
                      stroke={heard ? (light ? 'var(--text)' : '#e8ecf3') : 'none'}
                      strokeWidth={heard ? 1.6 : 0}
                      opacity={dim ? 0.22 : 0.95}
                    />
                  );
                })}
              </svg>
              {nowArtist && nowPos && (
                // the playing artist's dot: filled in the now-playing colour, with the same ring, glow and pulse as on the map
                <span
                  data-compass-now={nowArtist.id}
                  data-now-playing={now.playing ? 'playing' : 'paused'}
                  className="pointer-events-none absolute rounded-full"
                  style={{ left: nowPos.x * size.w - dotR - 1.5, top: nowPos.y * size.h - dotR - 1.5, width: 2 * dotR + 3, height: 2 * dotR + 3, background: 'var(--np-ring)' }}
                >
                  <NowPlayingMark s={1} round paused={!now.playing} label={nowArtist.name} />
                </span>
              )}
              {/* the spot itself: drag to move, the knob to resize; arrows / + − with the keyboard */}
              <div
                role="slider"
                tabIndex={0}
                data-owns-keys
                data-spot
                aria-label={`Mood spot: ${name}. Arrow keys move it, plus and minus resize it.`}
                aria-valuetext={`${name}, ${inside.length} artists inside`}
                aria-valuenow={Math.round(spot.x * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                onKeyDown={onKey}
                onPointerDown={onDown('move')}
                className="absolute cursor-grab rounded-full focus-visible:outline-2"
                style={{ left: cx - r, top: cy - ry, width: 2 * r, height: 2 * ry, outlineColor: 'var(--accent)', outlineOffset: 3 }}
              >
                <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px]" style={{ top: -12, background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>
                  Your spot · drag me
                </span>
                <span
                  aria-hidden
                  onPointerDown={onDown('size')}
                  className="absolute grid h-5 w-5 cursor-ew-resize place-items-center rounded-full"
                  style={{ right: -10, top: '50%', marginTop: -10, background: 'var(--panel)', border: '2px solid var(--accent)' }}
                  title="Drag to resize"
                />
              </div>
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[10.5px] uppercase tracking-wider text-ink-2" aria-hidden>
              <span>Calm</span>
              <span className="normal-case tracking-normal">energy →</span>
              <span>Energetic</span>
            </div>
          </div>
        </div>
        {!phone && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 pl-14 text-[11.5px] text-ink-2" aria-label="Territory colours">
            {CLUSTERS.map((c) => (
              <span key={c.id} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: `var(--c-${c.id})` }} />{light ? c.lightLabel : c.label}</span>
            ))}
          </div>
        )}
      </section>

      <aside aria-label="In your spot" data-spot-panel className={`flex shrink-0 flex-col p-4 ${phone ? '' : 'w-[300px]'}`} style={panel}>
        <div className="font-mono text-[10.5px] uppercase tracking-wider text-ink-2">In your spot</div>
        <h2 className="mt-1 font-display text-[26px] leading-tight" aria-live="polite">{name}</h2>
        <p className="text-[13px] text-ink-2" data-spot-counts>{inside.length} artists · {territories} {territories === 1 ? 'territory' : 'territories'} · {heardN} heard</p>
        {!phone && !embedded && <div className="mt-3"><ViewPlayerSlot id="compass" /></div>}
        <ul className={`mt-3 flex flex-col gap-1.5 ${phone ? '' : 'scroll-quiet min-h-0 flex-1 overflow-y-auto'}`} aria-label="Artists in your spot">
          {listShown.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5 rounded-xl p-2" style={{ background: 'var(--chip)' }}>
              <Portrait artist={a} size={34} />
              <button className="min-w-0 flex-1 text-left" onClick={() => atlas.select(a.id)}>
                <div className="truncate text-[14px]" style={{ fontWeight: 600 }}>{a.name}{isHeard(a.id) && <span className="ml-1.5 text-[11px] font-normal text-ink-2">heard</span>}</div>
                <div className="truncate text-[12px] text-ink-2">{CLUSTER_LABEL[clusterOf(a)]} · {a.tracks[0]?.title}</div>
              </button>
              <button
                aria-label={`Play ${a.tracks[0]?.title} by ${a.name}`}
                onClick={() => { const q = atlas.queueForArtist(a); player.play(q[0], q); atlas.markHeard(a.id); }}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
              >
                <Play size={13} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />
              </button>
            </li>
          ))}
          {inside.length === 0 && <li className="text-[13px] text-ink-2">Nobody here yet: move or grow the spot.</li>}
        </ul>
        {inside.length > listShown.length || showAll ? (
          <button className="mt-2 self-start text-[13px] text-ink-2 underline-offset-2 hover:underline" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
            {showAll ? 'Show fewer' : `+${inside.length - listShown.length} more`}
          </button>
        ) : null}
        <div className="mt-3 flex gap-2">
          <button onClick={() => play()} disabled={!pool.length} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-[15px] disabled:opacity-50" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>
            <Radio size={16} /> Play this spot
          </button>
          <button onClick={() => setOnlyNew((v) => !v)} aria-pressed={onlyNew} className="h-11 rounded-full px-4 text-[14px]" style={{ border: `1px solid ${onlyNew ? 'var(--accent)' : 'var(--border)'}`, color: onlyNew ? 'var(--text)' : 'var(--text-2)', background: onlyNew ? 'var(--chip)' : 'transparent' }}>
            Only new
          </button>
        </div>
        {onlyNew && <p className="mt-1.5 text-[12px] text-ink-2">{pool.length} not heard yet</p>}
      </aside>
    </div>
  );
}
