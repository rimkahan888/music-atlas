import { useMemo, useRef } from 'react';

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Decorative waveform seeded by track id (the iframe exposes no audio data). Click or drag to seek. */
export function Waveform({
  seed,
  progress,
  onSeek,
  bars = 90,
  height = 40,
  label,
}: {
  seed: string;
  progress: number; // 0..1
  onSeek: (fraction: number) => void;
  bars?: number;
  height?: number;
  label: string;
}) {
  const heights = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: bars }, (_, i) => {
      const env = 0.35 + 0.65 * Math.sin((i / bars) * Math.PI) ** 0.7; // fuller in the middle
      const v = 0.18 + r() * 0.82;
      return Math.max(0.12, env * v);
    });
  }, [seed, bars]);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const frac = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const played = Math.round(progress * bars);
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      className="relative flex w-full cursor-pointer items-center justify-between focus-square"
      style={{ height, gap: 'clamp(1px, 0.35vw, 3px)', touchAction: 'none', overflow: 'hidden' }}
      onPointerDown={(e) => {
        dragging.current = true;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        onSeek(frac(e.clientX));
      }}
      onPointerMove={(e) => dragging.current && onSeek(frac(e.clientX))}
      onPointerUp={() => (dragging.current = false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onSeek(Math.min(1, progress + 0.03));
        if (e.key === 'ArrowLeft') onSeek(Math.max(0, progress - 0.03));
      }}
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className="block flex-1 rounded-full"
          style={{
            maxWidth: 2.5,
            minWidth: 1,
            height: `${h * 100}%`,
            background: i < played ? 'var(--accent)' : 'color-mix(in srgb, var(--text-2) 45%, transparent)',
            transition: 'background-color .2s',
          }}
        />
      ))}
    </div>
  );
}
