import { useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePlayer } from '../player/PlayerContext.tsx';
import { setTrayCollapsed, useActiveSlot, usePlayerSlot, useTrayCollapsed } from '../player/PlayerSurface.tsx';
import { TRAY } from '../layout.ts';

/**
 * A place for the video inside a page-like view (Compass, Passport), so the floating tray isn't needed there and
 * the view never shifts to make room for it. It ranks above the tray and below an open artist card; when a card
 * holds the video this slot steps aside. The one player moves over it (the iframe is never re-created).
 */
export function ViewPlayerSlot({ id }: { id: string }) {
  const player = usePlayer();
  const collapsed = useTrayCollapsed();
  const active = useActiveSlot();
  const ref = useRef<HTMLDivElement>(null);
  const show = !!player.current && !collapsed && active !== 'card';
  usePlayerSlot(id, ref, 5, show);
  if (!show) return null;
  return (
    <div className="shrink-0 overflow-hidden" data-view-player={id} style={{ borderRadius: 14, background: 'var(--dock-bg)' }}>
      <div className="flex items-center justify-between pl-3 pr-1 text-[11px] uppercase tracking-[0.12em]" style={{ height: TRAY.head, color: 'var(--dock-text-2)', fontFamily: 'var(--font-ui)' }}>
        <span>Now playing</span>
        <button
          className="grid h-6 w-6 place-items-center rounded-full hover:text-[var(--dock-text)]"
          onClick={() => { player.pause(); setTrayCollapsed(true); }}
          aria-label="Fold video away (pauses)"
          title="Fold video away (pauses)"
        >
          <ChevronDown size={14} />
        </button>
      </div>
      <div ref={ref} style={{ width: '100%', height: TRAY.video }} />
    </div>
  );
}
