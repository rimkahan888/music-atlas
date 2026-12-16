import { X } from 'lucide-react';
import { usePlayer } from '../player/PlayerContext.tsx';
import { useLayout } from '../state/LayoutContext.tsx';

/** Short note above the dock when a track couldn't play and was skipped (removed, private, or blocked here). */
export function SkipNotice() {
  const { skipped, dismissSkip, current } = usePlayer();
  const layout = useLayout();
  const then = !skipped ? '' : skipped.then === 'alt' ? `playing “${current?.track.title ?? 'the next track'}” instead` : skipped.then === 'next' ? 'moved on to the next one' : 'nothing left to play';
  return (
    <div aria-live="polite" role="status" className="pointer-events-none absolute z-40 flex justify-center" style={{ left: layout.dock.x, width: layout.dock.w, top: layout.dock.y - 52 }}>
      {skipped && (
        <div data-skip-note className="pointer-events-auto flex max-w-[92%] items-center gap-2 rounded-full px-4 py-2 text-[13px]" style={{ background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }}>
          <span className="truncate">Skipped “{skipped.title}” by {skipped.artistName}: it won’t play here · {then}</span>
          <button onClick={dismissSkip} aria-label="Dismiss" title="Dismiss" className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}
