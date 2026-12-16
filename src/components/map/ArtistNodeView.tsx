import { memo } from 'react';
import { Handle, Position, useViewportStore, type Node, type NodeProps } from '@xyflow/react';
import { Check, Heart, Home } from 'lucide-react';
import { useAtlas } from '../../state/AtlasContext.tsx';
import { useNowPlaying } from '../../player/PlayerContext.tsx';
import { NowPlayingMark } from './NowPlayingMark.tsx';
import { Portrait } from '../Portrait.tsx';
import { clusterOf } from '../../data/seedGraph.ts';
import { routeShade } from './BridgeEdgeView.tsx';
import { COMPACT_ZOOM, OVERVIEW_DOT_PX, darkLabelScale, dotSize, homeOverviewScale, lightPillScale, lightRouteStopScale, nodeLook, isOverview } from './detail.ts';

export type ArtistFlowNode = Node<{ artistId: string; dimmed: boolean; routeStep: number | null; routeLen: number; nearSelected: boolean; hovered: boolean }, 'artist'>;

const zoomSel = (s: { transform: [number, number, number] }) => s.transform[2];
export { COMPACT_ZOOM };

const handleStyle = { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' } as const;

function ArtistNodeViewImpl({ data }: NodeProps<ArtistFlowNode>) {
  const { byId, theme, selectedId, isFavorite, isHeard, hoverCluster } = useAtlas();
  const now = useNowPlaying(); // changes on track change / play-pause only, not on progress ticks
  const zoom = useViewportStore(zoomSel);
  const a = byId.get(data.artistId);
  if (!a) return null;
  const isPlaying = now.id === a.id;
  const paused = !now.playing;
  const npAttr = isPlaying ? (paused ? 'paused' : 'playing') : undefined;
  const selected = selectedId === a.id;
  const fav = isFavorite(a.id);
  const heard = isHeard(a.id);
  const onRoute = data.routeStep !== null;
  const compact = zoom < COMPACT_ZOOM && !(onRoute && theme === 'light');
  const cluster = clusterOf(a);
  const handles = (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} isConnectable={false} />
      <Handle type="source" position={Position.Top} style={handleStyle} isConnectable={false} />
    </>
  );
  // node labels grow a little as you zoom out so they stay legible, then hand over to cluster labels
  const labelScale = darkLabelScale(zoom);
  const pillScale = lightPillScale(zoom);
  const routeActive = data.routeLen > 0;
  const look = nodeLook({
    zoom, isHome: !!a.isHomeBase, routeActive, onRoute, selected, hovered: data.hovered, nearSelected: data.nearSelected,
    inHoverCluster: isOverview(zoom, routeActive) && hoverCluster === cluster, playing: isPlaying,
  });
  const dark = theme === 'dark';
  // the curator's anchors have room kept for a big portrait; a chosen home base grows less so it never covers a name
  const homeGrow = a.isHomeBase && isOverview(zoom, routeActive) ? (a.cluster === 'home-base' ? homeOverviewScale(zoom) : Math.min(1.8, homeOverviewScale(zoom))) : 1;
  if (look !== 'full') {
    // A dot sits in a wrapper the size of the full node so hovering never changes the hit area.
    // overview dots are small and quiet (territory names and bundles lead); route-mode faint dots keep their size
    // the playing artist: a larger accent dot (constant 15 px on screen) with the now-playing mark and its name
    const d = isPlaying ? 15 / zoom : look === 'faint' ? dotSize(zoom) * 0.8 : OVERVIEW_DOT_PX / zoom;
    const box = dark ? { width: 96, height: 96 } : { width: 46 + 11 + a.name.length * 10.8 + 20, height: 52 };
    const tone = look === 'faint' ? (dark ? '#3a4252' : '#b9c4bc') : dark ? `var(--c-${cluster})` : 'var(--text-2)';
    return (
      <div data-territory={cluster} className={`atlas-node relative grid place-items-center ${data.dimmed && !isPlaying ? 'atlas-dim' : ''}`} style={box} title={a.name} data-look={look} data-heard={heard ? '' : undefined} data-now-playing={npAttr}>
        {handles}
        <span
          aria-hidden
          className="relative block rounded-full"
          style={{
            width: d,
            height: d,
            // not heard: a filled dot; heard: a ring (the legend's key), still quiet but easy to tell apart
            background: isPlaying ? 'var(--np-ring)' : heard ? 'transparent' : tone,
            boxShadow: !isPlaying && heard ? `inset 0 0 0 ${Math.max(1.5, 1.7 / zoom)}px ${tone}` : undefined,
            opacity: isPlaying ? 1 : look === 'faint' ? 0.75 : heard ? 0.95 : 0.6,
          }}
        >
          {isPlaying && <NowPlayingMark s={zoom} round paused={paused} label={a.name} />}
        </span>
      </div>
    );
  }

  if (dark) {
    const ring = onRoute || selected ? 'var(--accent)' : a.isHomeBase ? 'color-mix(in srgb, var(--accent) 55%, transparent)' : '#2a3140';
    return (
      <div
        data-territory={cluster} className={`atlas-node relative ${data.dimmed ? 'atlas-dim' : ''}`}
        style={{ width: 96, height: 96, transform: homeGrow > 1 ? `scale(${homeGrow})` : undefined }}
        title={a.name}
        data-now-playing={npAttr}
      >
        {handles}
        {/* ambient cluster glow */}
        <div
          aria-hidden
          className="absolute rounded-full pointer-events-none"
          style={{
            inset: -46,
            background: `radial-gradient(circle, color-mix(in srgb, var(--c-${cluster}) ${onRoute || isPlaying ? 34 : 18}%, transparent) 0%, transparent 68%)`,
          }}
        />
        {/* vinyl disc */}
        <div
          className="node-focus relative grid place-items-center rounded-full"
          style={{
            width: 96,
            height: 96,
            background: 'repeating-radial-gradient(circle, #151922 0 2px, #1d2230 2px 4px)',
            boxShadow: `0 0 0 ${onRoute || selected ? 2 : 1.5}px ${ring}, ${onRoute ? '0 0 28px color-mix(in srgb, var(--accent) 45%, transparent),' : ''} 0 10px 24px rgba(0,0,0,.45)`,
            filter: heard && !onRoute && !isPlaying ? 'saturate(.55)' : undefined,
          }}
        >
          {a.isHomeBase && (
            <div aria-hidden className="absolute rounded-full" style={{ inset: 5, boxShadow: '0 0 0 1.5px color-mix(in srgb, var(--accent) 70%, transparent)' }} />
          )}
          <Portrait artist={a} size={66} />
          {isPlaying && <NowPlayingMark s={zoom * homeGrow} round paused={paused} label={!compact || (a.isHomeBase && zoom >= 0.28) ? 'Now playing' : a.name} />}
        </div>
        {onRoute && (
          <span
            className="route-badge absolute grid place-items-center rounded-full font-mono text-[13px] font-medium tabular"
            style={{ left: 8, top: -6, width: 26, height: 26, background: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: '0 0 0 3px var(--bg), 0 0 14px color-mix(in srgb, var(--accent) 60%, transparent)', animationDelay: `${(data.routeStep ?? 0) * 0.18 + 0.2}s`, transform: `scale(${Math.max(1, 0.85 / zoom)})` }}
          >
            {(data.routeStep ?? 0) + 1}
          </span>
        )}
        <div className="absolute flex gap-1" style={{ right: 2, top: -2 }}>
          {a.isHomeBase && <Badge label="Home Base"><Home size={11} /></Badge>}
          {fav && <Badge label="Favourite"><Heart size={11} fill="currentColor" /></Badge>}
          {heard && <Badge label="Heard"><Check size={11} /></Badge>}
        </div>
        {(!compact || (a.isHomeBase && zoom >= 0.28)) && (
          <div
            className="absolute left-1/2 whitespace-nowrap text-center"
            style={{
              top: 104,
              transform: `translateX(-50%) scale(${labelScale})`,
              transformOrigin: 'top center',
              fontFamily: 'var(--font-ui)',
              fontSize: 17,
              fontWeight: 500,
              letterSpacing: '0.005em',
              color: 'var(--text)',
              textShadow: '0 2px 10px rgba(0,0,0,.6)',
            }}
          >
            {a.name}
          </div>
        )}
      </div>
    );
  }

  // light: chalk pill
  const ring = (onRoute && data.routeStep === data.routeLen - 1) || selected ? 'var(--accent-2)' : null;
  const pillK = onRoute ? lightRouteStopScale(zoom) : pillScale * homeGrow;
  return (
    <div data-territory={cluster} className={`atlas-node relative ${data.dimmed ? 'atlas-dim' : ''}`} title={a.name} style={{ transform: `scale(${pillK})` }} data-now-playing={npAttr}>
      {handles}
      <div
        className="node-focus relative flex items-center whitespace-nowrap"
        style={{
          height: compact ? 54 : 52,
          padding: compact ? 6 : '0 20px 0 6px',
          gap: 11,
          borderRadius: 999,
          background: '#fafbfa',
          border: '1px solid #e1e8e2',
          boxShadow: `${ring ? `0 0 0 3px ${ring}, 0 0 0 7px color-mix(in srgb, ${ring} 18%, transparent),` : a.isHomeBase ? '0 0 0 2px color-mix(in srgb, var(--accent) 55%, transparent),' : ''} 0 6px 18px rgba(26,43,35,.10), 0 1px 3px rgba(26,43,35,.06)`,
          filter: heard && !onRoute && !isPlaying ? 'saturate(.5)' : undefined,
          opacity: heard && !onRoute && !isPlaying ? 0.85 : 1,
        }}
      >
        <Portrait artist={a} size={40} />
        {!compact && (
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 23, color: 'var(--text)', letterSpacing: '-0.01em', lineHeight: 1 }}>
            {a.name}
          </span>
        )}
        {isPlaying && <NowPlayingMark s={zoom * pillK} round={compact} paused={paused} label={compact ? a.name : 'Now playing'} />}
      </div>
      {onRoute && (
        <span
          className="route-badge absolute grid place-items-center rounded-full font-mono text-[13px] tabular"
          style={{ left: -8, top: -10, width: 26, height: 26, background: routeShade(data.routeStep ?? 0, data.routeLen), color: '#fff', boxShadow: '0 0 0 3px #fafbfa', animationDelay: `${(data.routeStep ?? 0) * 0.18 + 0.2}s` }}
        >
          {(data.routeStep ?? 0) + 1}
        </span>
      )}
      <div className="absolute flex gap-1" style={{ right: -6, top: -8 }}>
        {a.isHomeBase && <Badge label="Home Base"><Home size={11} /></Badge>}
        {fav && <Badge label="Favourite"><Heart size={11} fill="currentColor" /></Badge>}
        {heard && <Badge label="Heard"><Check size={11} /></Badge>}
      </div>
    </div>
  );
}

function Badge({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <span
      title={label}
      role="img"
      aria-label={label}
      className="grid place-items-center rounded-full"
      style={{ width: 20, height: 20, background: 'var(--panel)', color: 'var(--accent-2)', border: '1px solid var(--border)' }}
    >
      {children}
    </span>
  );
}

export const ArtistNodeView = memo(ArtistNodeViewImpl);
