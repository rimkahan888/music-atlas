import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { usePlayer } from './PlayerContext.tsx';

/**
 * One YouTube iframe, mounted once at the app root in a fixed surface and never re-parented
 * (moving an iframe in the DOM reloads it). Components render empty "slots"; every frame the
 * surface finds the best visible slot and moves itself over it.
 */

interface Slot {
  id: string;
  el: HTMLElement;
  priority: number;
}
const slots = new Map<string, Slot>();
let activeSlot: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// The tray beside the dock can be folded away. Folding pauses (the player may not be hidden while
// it plays); pressing play again unfolds it.
let trayCollapsed = false;
const trayListeners = new Set<() => void>();
export function setTrayCollapsed(v: boolean) {
  if (trayCollapsed === v) return;
  trayCollapsed = v;
  trayListeners.forEach((l) => l());
}
export function useTrayCollapsed() {
  return useSyncExternalStore(
    (l) => (trayListeners.add(l), () => trayListeners.delete(l)),
    () => trayCollapsed,
  );
}

export function useActiveSlot() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => activeSlot,
  );
}

/** Register an element as a place the video may sit. Higher priority wins when it is fully visible. */
export function usePlayerSlot(id: string, ref: RefObject<HTMLElement | null>, priority: number, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    slots.set(id, { id, el, priority });
    return () => {
      if (slots.get(id)?.el === el) slots.delete(id);
    };
  }, [id, ref, priority, enabled]);
}

const MIN = 200;

function visibleRatio(el: HTMLElement, r: DOMRect) {
  // Clip against the nearest container that marks itself as clipping (scrolling cards) and the viewport.
  let left = Math.max(r.left, 0), top = Math.max(r.top, 0);
  let right = Math.min(r.right, window.innerWidth), bottom = Math.min(r.bottom, window.innerHeight);
  const clip = el.closest<HTMLElement>('[data-slot-clip]');
  if (clip) {
    const c = clip.getBoundingClientRect();
    left = Math.max(left, c.left); top = Math.max(top, c.top);
    right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
  }
  const area = Math.max(0, right - left) * Math.max(0, bottom - top);
  return area / Math.max(1, r.width * r.height);
}

export function PlayerSurface() {
  const { hostRef, current, playing } = usePlayer();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const collapsed = useTrayCollapsed();
  const hasTrack = !!current;
  const hidden = collapsed && !playing;
  // Play pressed (space, dock, a track) while the tray is folded: unfold it so the video is visible.
  const wasPlaying = useRef(playing);
  useEffect(() => {
    if (playing && !wasPlaying.current && trayCollapsed) setTrayCollapsed(false);
    wasPlaying.current = playing;
  }, [playing]);

  useEffect(() => {
    if (!hasTrack) return;
    let raf = 0;
    let last = '';
    const tick = () => {
      const sorted = [...slots.values()].sort((a, b) => b.priority - a.priority);
      let chosen: { slot: Slot; r: DOMRect } | null = null;
      for (const slot of sorted) {
        if (!slot.el.isConnected) continue;
        const r = slot.el.getBoundingClientRect();
        if (r.width < MIN - 1 || r.height < MIN - 1) continue;
        if (visibleRatio(slot.el, r) < 0.98) continue;
        chosen = { slot, r };
        break;
      }
      const el = surfaceRef.current;
      if (el) {
        const key = chosen ? `${chosen.slot.id}:${Math.round(chosen.r.left)}:${Math.round(chosen.r.top)}:${Math.round(chosen.r.width)}:${Math.round(chosen.r.height)}` : 'none';
        if (key !== last) {
          last = key;
          if (chosen) {
            const { r } = chosen;
            el.style.transform = `translate3d(${Math.round(r.left)}px, ${Math.round(r.top)}px, 0)`;
            el.style.width = `${Math.round(r.width)}px`;
            el.style.height = `${Math.round(r.height)}px`;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            // The card can live in the narrow slide-over (z-50), so the video must sit above it there.
            el.style.zIndex = chosen.slot.id === 'card' ? '55' : '35';
          } else {
            // Nowhere to sit (only while the tray is folded and the player paused): keep it at its minimum size off to the side, invisible.
            el.style.transform = `translate3d(16px, ${window.innerHeight - MIN - 96}px, 0)`;
            el.style.width = `${MIN}px`;
            el.style.height = `${MIN}px`;
            el.style.zIndex = '35';
          }
          const id = chosen?.slot.id ?? null;
          if (id !== activeSlot) {
            activeSlot = id;
            emit();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hasTrack]);

  return (
    <div
      ref={surfaceRef}
      className="player-surface"
      aria-label="Video player"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        width: MIN,
        height: MIN,
        zIndex: 35,
        borderRadius: 'var(--video-radius, 12px)',
        overflow: 'hidden',
        background: '#000',
        opacity: hasTrack && !hidden ? 1 : 0,
        pointerEvents: hasTrack && !hidden ? 'auto' : 'none',
        visibility: hasTrack && !hidden ? 'visible' : 'hidden',
        transition: 'opacity .25s ease, border-radius .25s ease',
      }}
    >
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
