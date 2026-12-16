import { memo } from 'react';
import { EdgeLabelRenderer, useViewportStore, type Edge, type EdgeProps } from '@xyflow/react';
import { useAtlas } from '../../state/AtlasContext.tsx';
import { edgeCurve } from './pills.ts';
import { routeMarkScale } from './detail.ts';

export { curve } from './pills.ts';

export type BridgeFlowEdge = Edge<
  {
    short: string;
    reason: string;
    /** route: on the active route · normal: plain bridge · spot: highlighted (hover/selection) · hidden: not drawn at this detail level */
    mode: 'route' | 'normal' | 'spot' | 'hidden';
    dimmed: boolean;
    routeIndex: number | null; // hop index in the active route
    routeLen: number; // number of stops
    reversed: boolean; // route walks target → source
    routeKey: string;
    /** Where the bridge pill sits (flow space), already placed clear of labels and other pills. */
    pill: { x: number; y: number } | null;
    playing: boolean;
  },
  'bridge'
>;

const zoomSel = (s: { transform: [number, number, number] }) => s.transform[2];

import { routeShade } from './shade.ts';
export { routeShade };

function BridgeEdgeViewImpl({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<BridgeFlowEdge>) {
  const { theme } = useAtlas();
  const zoom = useViewportStore(zoomSel);
  if (!data || data.mode === 'hidden') return null;
  const rev = data.reversed;
  const c = edgeCurve(id, sourceX, sourceY, targetX, targetY, rev);
  const [sx, sy, tx, ty] = rev ? [targetX, targetY, sourceX, sourceY] : [sourceX, sourceY, targetX, targetY];
  const onRoute = data.mode === 'route';
  const k = routeMarkScale(zoom); // keep route marks legible when zoomed out
  const dark = theme === 'dark';
  const at = data.pill;

  const pill = at && (
    <EdgeLabelRenderer>
      <div
        className="atlas-pill nodrag nopan absolute whitespace-nowrap"
        title={data.reason}
        data-pill={id}
        style={{
          transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y}px) scale(${onRoute ? k : 1})`,
          pointerEvents: 'all',
          padding: dark ? '5px 12px' : '6px 13px',
          borderRadius: 999,
          fontFamily: 'var(--font-ui)',
          fontSize: dark ? 13 : 14,
          fontWeight: dark ? 500 : 400,
          color: 'var(--text)',
          background: dark ? '#0f1218' : '#fafbfa',
          border: `1px solid ${data.playing ? 'var(--accent-2)' : dark ? '#323a4a' : '#d5ded6'}`,
          boxShadow: dark ? '0 4px 14px rgba(0,0,0,.4)' : '0 4px 12px rgba(26,43,35,.08)',
          zIndex: 5,
        }}
      >
        {data.short}
      </div>
    </EdgeLabelRenderer>
  );

  if (onRoute) {
    const i = data.routeIndex!;
    const n = data.routeLen;
    const delay = `${i * 0.35}s`;
    if (dark) {
      return (
        <g className="atlas-edge">
          <path d={c.d} fill="none" stroke="var(--accent)" strokeOpacity={0.28} strokeWidth={10 * k} style={{ filter: 'blur(6px)' }} />
          <path
            key={data.routeKey}
            d={c.d}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={3.2 * k}
            strokeLinecap="round"
            className="route-draw"
            style={{ ['--len' as string]: c.length, animationDelay: delay, filter: 'drop-shadow(0 0 6px rgba(224,164,88,.7))' }}
          />
          {pill}
        </g>
      );
    }
    const gid = `rg-${id}`;
    return (
      <g className="atlas-edge">
        <defs>
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={sx} y1={sy} x2={tx} y2={ty}>
            <stop offset="0" stopColor={routeShade(i, n)} />
            <stop offset="1" stopColor={routeShade(i + 1, n)} />
          </linearGradient>
        </defs>
        <path key={data.routeKey} d={c.d} fill="none" stroke={`url(#${gid})`} strokeWidth={2.6 * k} strokeLinecap="round" className="route-dash" style={{ animationDelay: `${delay}, 0s` }} />
        {pill}
      </g>
    );
  }

  const spot = data.mode === 'spot';
  return (
    <g className={`atlas-edge ${data.dimmed ? 'atlas-dim' : ''}`}>
      <path d={c.d} fill="none" stroke={spot ? 'var(--edge-strong)' : 'var(--edge)'} strokeWidth={(spot ? 1.8 : 1.2) * Math.max(1, 0.6 / zoom)} />
      {pill}
    </g>
  );
}

export const BridgeEdgeView = memo(BridgeEdgeViewImpl);
