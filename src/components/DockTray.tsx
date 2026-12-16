import { useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePlayer } from '../player/PlayerContext.tsx';
import { setTrayCollapsed, useActiveSlot, usePlayerSlot, useTrayCollapsed } from '../player/PlayerSurface.tsx';
import { trayRect, TRAY } from '../layout.ts';
import { useAtlas } from '../state/AtlasContext.tsx';

/**
 * The video's home when no artist card can hold it: a tray attached to the dock.
 * YouTube requires the player to be at least 200×200 and never hidden or covered while it plays,
 * so this is as small as it can honestly get. Folding it pauses playback; pressing play unfolds it.
 * It stays laid out (invisibly) whenever a track is loaded so the player can fall back to it instantly.
 */
export function DockTray({ w, h }: { w: number; h: number }) {
  const { current } = usePlayer();
  const player = usePlayer();
  const { theme } = useAtlas();
  const collapsed = useTrayCollapsed();
  const slotRef = useRef<HTMLDivElement>(null);
  const enabled = !!current && !collapsed;
  usePlayerSlot('tray', slotRef, 1, enabled);
  const active = useActiveSlot() === 'tray';
  if (!enabled) return null;
  const r = trayRect(w, h, theme);
  const light = theme === 'light';
  return (
    <div
      className="absolute z-30"
      data-tray
      style={{ left: r.x, top: r.y, width: r.w, opacity: active ? 1 : 0, pointerEvents: active ? 'auto' : 'none', transition: 'opacity .2s ease' }}
      aria-hidden={!active}
    >
      <div
        className="overflow-hidden"
        style={{
          borderRadius: light ? 18 : 12,
          background: light ? 'var(--dock-bg)' : 'var(--dock-bg)',
          border: `1px solid ${light ? 'transparent' : 'var(--border)'}`,
          boxShadow: light ? '0 14px 34px rgba(26,43,35,.28)' : '0 12px 30px rgba(0,0,0,.45)',
        }}
      >
        <div className="flex items-center justify-between pl-3 pr-1 text-[11px] uppercase tracking-[0.12em]" style={{ height: TRAY.head, color: 'var(--dock-text-2)', fontFamily: 'var(--font-ui)' }}>
          <span>Now playing</span>
          <button
            className="grid h-6 w-6 place-items-center rounded-full hover:text-[var(--dock-text)]"
            onClick={() => {
              player.pause();
              setTrayCollapsed(true);
            }}
            aria-label="Fold video away (pauses)"
            title="Fold video away (pauses)"
            tabIndex={active ? 0 : -1}
          >
            <ChevronDown size={14} />
          </button>
        </div>
        <div ref={slotRef} style={{ width: r.w, height: TRAY.video }} />
      </div>
    </div>
  );
}
