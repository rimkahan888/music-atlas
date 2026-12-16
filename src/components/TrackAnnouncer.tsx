import { useEffect, useState } from 'react';
import { usePlayer } from '../player/PlayerContext.tsx';

/** Says what started playing, for screen readers (C2). Silent on screen; the dock shows the same thing visually. */
export function TrackAnnouncer() {
  const p = usePlayer();
  const [msg, setMsg] = useState('');
  const c = p.current;
  const key = c ? `${c.track.id}:${p.index}` : '';
  useEffect(() => {
    if (!c) return;
    const where = c.routeStep !== undefined ? `, stop ${c.routeStep + 1} of the route` : c.radio ? ', radio' : '';
    setMsg(`Now playing: ${c.track.title} by ${c.artistName}${where}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-track-announcer>
      {msg}
    </div>
  );
}
