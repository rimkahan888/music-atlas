import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Track } from '../types/music.ts';
import { loadYouTubeApi, type YTPlayer } from './youtube.ts';

export interface QueueItem {
  track: Track;
  artistId: string;
  artistName: string; // performing artist shown in the dock
  routeStep?: number; // 0-based index into the active route
  /** Other tracks by the same artist to try, in order, if this one can't play (removed, private, embedding or region blocked). */
  alts?: Track[];
  /** Played by the radio (one track per artist, the next artist chosen as it goes). */
  radio?: true;
}

/** A track that failed at runtime and was skipped, for the short note in the dock. */
export interface SkipNote {
  title: string;
  artistName: string;
  /** What happened next: another of the artist's tracks, the next stop/track, or nothing left. */
  then: 'alt' | 'next' | 'end';
  at: number;
}

interface PlayerState {
  queue: QueueItem[];
  index: number;
  current: QueueItem | null;
  playing: boolean;
  buffering: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  error: number | null;
  isRoute: boolean;
  skipped: SkipNote | null;
}

interface PlayerApi extends PlayerState {
  play: (item: QueueItem, context?: QueueItem[]) => void;
  playQueue: (items: QueueItem[], start?: number, opts?: { route?: boolean }) => void;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  dismissSkip: () => void;
  /** Element the YouTube iframe lives in. Mounted once by <PlayerSurface>. */
  hostRef: React.RefObject<HTMLDivElement | null>;
  /** Set by radio mode: called when the last queue item ends or fails. */
  onQueueEnd: React.RefObject<(() => void) | null>;
}

const Ctx = createContext<PlayerApi | null>(null);

/** Just who is playing and whether it is playing: changes on track change and play/pause only, never on the 400 ms
 *  progress ticks, so the ~200 map nodes, compass dots and grid cards can follow playback without re-rendering. */
export interface NowPlaying { id: string | null; playing: boolean }
const NowCtx = createContext<NowPlaying>({ id: null, playing: false });
export const useNowPlaying = () => useContext(NowCtx);

export function usePlayer() {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePlayer outside PlayerProvider');
  return c;
}

/** How long a failed track's note shows before playback moves on (long enough to read, short enough not to stall). */
const ERROR_SKIP_MS = 1200;
const SKIP_NOTE_MS = 7000;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const creating = useRef<Promise<YTPlayer> | null>(null);
  const [s, setS] = useState<PlayerState>({
    queue: [], index: -1, current: null, playing: false, buffering: false,
    time: 0, duration: 0, volume: 80, muted: false, error: null, isRoute: false, skipped: null,
  });
  const stateRef = useRef(s);
  stateRef.current = s;
  const skipTimer = useRef<number | undefined>(undefined);

  const goTo = useRef<(i: number) => void>(() => {});

  const ensurePlayer = useCallback((firstId: string): Promise<YTPlayer> => {
    if (playerRef.current) return Promise.resolve(playerRef.current);
    if (creating.current) return creating.current;
    creating.current = loadYouTubeApi().then(
      (YT) =>
        new Promise<YTPlayer>((resolve) => {
          const host = hostRef.current!;
          host.replaceChildren();
          const target = document.createElement('div'); // YT replaces this node with the iframe
          host.appendChild(target);
          new YT.Player(target, {
            width: '100%',
            height: '100%',
            videoId: firstId,
            playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, origin: window.location.origin, enablejsapi: 1 },
            events: {
              onReady: (e) => {
                playerRef.current = e.target;
                e.target.setVolume(stateRef.current.volume);
                if (stateRef.current.muted) e.target.mute();
                const want = stateRef.current.current?.track.youtubeId;
                if (want && want !== firstId) e.target.loadVideoById(want);
                else e.target.playVideo();
                resolve(e.target);
              },
              onStateChange: (e) => {
                const st = e.data;
                if (st === 1) setS((p) => ({ ...p, playing: true, buffering: false, error: null, duration: e.target.getDuration() || p.duration }));
                else if (st === 2) setS((p) => ({ ...p, playing: false, buffering: false }));
                else if (st === 3) setS((p) => ({ ...p, buffering: true }));
                else if (st === 0) {
                  setS((p) => ({ ...p, playing: false }));
                  const { index, queue } = stateRef.current;
                  if (index < queue.length - 1) goTo.current(index + 1);
                  else onQueueEnd.current?.();
                }
              },
              onError: (e) => {
                // A track that can't play never stalls a route or radio: try the artist's next track, then the next item.
                setS((p) => ({ ...p, error: e.data, playing: false, buffering: false }));
                window.clearTimeout(skipTimer.current);
                skipTimer.current = window.setTimeout(() => recover.current(), ERROR_SKIP_MS);
              },
            },
          });
        }),
    );
    return creating.current;
  }, []);

  const recover = useRef<() => void>(() => {});
  recover.current = () => {
    const { queue, index, current } = stateRef.current;
    if (!current) return;
    const [alt, ...rest] = current.alts ?? [];
    const note = (then: SkipNote['then']) => ({ title: current.track.title, artistName: current.artistName, then, at: Date.now() });
    if (alt) {
      // same place in the queue, the artist's next track
      const item: QueueItem = { ...current, track: alt, alts: rest };
      const q = queue.slice();
      q[index] = item;
      stateRef.current = { ...stateRef.current, queue: q };
      setS((p) => ({ ...p, queue: q, skipped: note('alt') }));
      goTo.current(index);
    } else if (index < queue.length - 1) {
      setS((p) => ({ ...p, skipped: note('next') }));
      goTo.current(index + 1);
    } else {
      setS((p) => ({ ...p, skipped: note('end') }));
      onQueueEnd.current?.();
    }
  };
  /** Called when the queue runs out (radio uses it to append the next artist). */
  const onQueueEnd = useRef<(() => void) | null>(null);

  goTo.current = (i: number) => {
    const { queue } = stateRef.current;
    const item = queue[i];
    if (!item) return;
    window.clearTimeout(skipTimer.current);
    setS((p) => ({ ...p, index: i, current: item, error: null, time: 0, duration: 0, buffering: true }));
    if (playerRef.current) playerRef.current.loadVideoById(item.track.youtubeId);
    else void ensurePlayer(item.track.youtubeId);
  };

  const playQueue = useCallback((items: QueueItem[], start = 0, opts?: { route?: boolean }) => {
    if (!items.length) return;
    stateRef.current = { ...stateRef.current, queue: items, isRoute: !!opts?.route };
    setS((p) => ({ ...p, queue: items, isRoute: !!opts?.route }));
    goTo.current(Math.max(0, Math.min(start, items.length - 1)));
  }, []);

  const playQueueRef = useRef(playQueue);
  playQueueRef.current = playQueue;

  const play = useCallback(
    (item: QueueItem, context?: QueueItem[]) => {
      const list = context?.length ? context : [item];
      const i = Math.max(0, list.findIndex((q) => q.track.id === item.track.id));
      playQueue(list, i);
    },
    [playQueue],
  );

  const toggle = useCallback(() => {
    const p = playerRef.current;
    const st = stateRef.current;
    if (!st.current) return;
    if (!p) return void ensurePlayer(st.current.track.youtubeId);
    if (st.playing) p.pauseVideo();
    else p.playVideo();
  }, [ensurePlayer]);

  const pause = useCallback(() => playerRef.current?.pauseVideo(), []);

  const next = useCallback(() => {
    const { index, queue } = stateRef.current;
    if (index < queue.length - 1) goTo.current(index + 1);
  }, []);
  const prev = useCallback(() => {
    const { index } = stateRef.current;
    const p = playerRef.current;
    if (p && p.getCurrentTime() > 4) return p.seekTo(0, true);
    if (index > 0) goTo.current(index - 1);
  }, []);
  const seek = useCallback((sec: number) => {
    playerRef.current?.seekTo(sec, true);
    setS((p) => ({ ...p, time: sec }));
  }, []);
  const setVolume = useCallback((v: number) => {
    playerRef.current?.setVolume(v);
    if (v > 0) playerRef.current?.unMute();
    setS((p) => ({ ...p, volume: v, muted: v === 0 ? p.muted : false }));
  }, []);
  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    setS((st) => {
      if (st.muted) p?.unMute();
      else p?.mute();
      return { ...st, muted: !st.muted };
    });
  }, []);

  // progress polling while playing
  useEffect(() => {
    if (!s.playing) return;
    const t = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      setS((st) => ({ ...st, time: p.getCurrentTime() || 0, duration: p.getDuration() || st.duration }));
    }, 400);
    return () => window.clearInterval(t);
  }, [s.playing]);

  useEffect(() => () => window.clearTimeout(skipTimer.current), []);
  useEffect(() => {
    if (!s.skipped) return;
    const t = window.setTimeout(() => setS((p) => (p.skipped === s.skipped ? { ...p, skipped: null } : p)), SKIP_NOTE_MS);
    return () => window.clearTimeout(t);
  }, [s.skipped]);
  const dismissSkip = useCallback(() => setS((p) => ({ ...p, skipped: null })), []);

  // Dev-only handle for verification scripts (seek near the end, read the iframe identity).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __atlasPlayer: unknown }).__atlasPlayer = {
      get yt() { return playerRef.current; },
      get state() { return stateRef.current; },
      playQueue: (items: QueueItem[], start?: number, opts?: { route?: boolean }) => playQueueRef.current(items, start, opts),
    };
  }, []);

  const api = useMemo<PlayerApi>(
    () => ({ ...s, play, playQueue, toggle, pause, next, prev, seek, setVolume, toggleMute, dismissSkip, hostRef, onQueueEnd }),
    [s, play, playQueue, toggle, pause, next, prev, seek, setVolume, toggleMute, dismissSkip],
  );
  const nowId = s.current?.artistId ?? null;
  const now = useMemo<NowPlaying>(() => ({ id: nowId, playing: s.playing }), [nowId, s.playing]);
  return (
    <Ctx.Provider value={api}>
      <NowCtx.Provider value={now}>{children}</NowCtx.Provider>
    </Ctx.Provider>
  );
}
