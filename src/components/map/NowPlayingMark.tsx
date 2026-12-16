/**
 * The now-playing mark: an outer ring with a gap (the non-colour cue, and different from the tight selection ring),
 * a soft static glow, a pulse ring while playing, and a small "♪ name" tag. Everything is sized in screen pixels:
 * `s` is how many screen px one CSS px of the parent element covers (zoom × any scale on the node), so the mark
 * reads the same at overview and zoomed in. The pulse animates transform and opacity only (compositor), and the
 * reduced-motion rule turns it off, leaving the static ring and glow.
 */
export function NowPlayingMark({ s, round, paused, label }: { s: number; round: boolean; paused: boolean; label: string | null }) {
  const g = 6 / s; // gap between the node and the ring
  const bw = 2.5 / s;
  const radius = round ? '50%' : 999;
  const ring = { inset: -g - bw, borderRadius: radius, border: `${bw}px solid var(--np-ring)` } as const;
  return (
    <>
      <span aria-hidden data-np-ring className="pointer-events-none absolute" style={{ ...ring, boxShadow: `0 0 ${16 / s}px ${4 / s}px var(--np-glow)` }} />
      {!paused && <span aria-hidden data-np-pulse className="np-pulse pointer-events-none absolute" style={ring} />}
      {label && (
        <span
          data-np-label
          className="pointer-events-none absolute left-1/2 flex items-center gap-1 whitespace-nowrap rounded-full"
          style={{
            bottom: `calc(100% + ${g + bw + 5 / s}px)`,
            transform: `translateX(-50%) scale(${1 / s})`,
            transformOrigin: 'bottom center',
            padding: '3px 9px 3px 7px',
            fontFamily: 'var(--font-ui)',
            fontSize: 12.5,
            fontWeight: 600,
            lineHeight: 1.2,
            background: 'var(--dock-bg)',
            color: 'var(--dock-text)',
            border: '1.5px solid var(--np-ring)',
            boxShadow: '0 4px 12px rgba(0,0,0,.25)',
          }}
        >
          <span aria-hidden style={{ color: 'var(--np-ring)' }}>{paused ? '❚❚' : '♪'}</span>
          {label}
        </span>
      )}
    </>
  );
}
