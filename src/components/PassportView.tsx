import { useMemo } from 'react';
import { Download, Image as ImageIcon, Radio } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { useLayout } from '../state/LayoutContext.tsx';
import { ViewPlayerSlot } from './ViewPlayerSlot.tsx';
import { CLUSTERS, CLUSTER_LABEL, clusterOf } from '../data/seedGraph.ts';
import { isArtist } from '../utils/artists.ts';
import { LOCAL_SHARE } from '../utils/discovery.ts';
import { ForYouList, useForYou } from './ForYou.tsx';
import { exportState } from '../utils/storage.ts';
import { SavedBody } from './LeftColumn.tsx';

const eyebrow = 'font-mono text-[10.5px] uppercase tracking-wider text-ink-2';

/** Territory progress, "For you" picks and recent stamps, shared by the passport view and the phone tab. */
export function usePassport() {
  const atlas = useAtlas();
  const { artists, user, isHeard } = atlas;
  const stamps = useMemo(
    () =>
      CLUSTERS.map((c) => {
        const members = artists.filter((a) => isArtist(a) && clusterOf(a) === c.id);
        const heard = members.filter((a) => isHeard(a.id)).length;
        return { id: c.id, label: c.label, lightLabel: c.lightLabel, total: members.length, heard, local: members.length > 0 && heard / members.length >= LOCAL_SHARE };
      }),
    [artists, isHeard],
  );
  const picks = useForYou();
  // recent stamps: the latest distinct artists played
  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: { id: string; at: number }[] = [];
    for (const h of user.history) if (!seen.has(h.artistId) && atlas.byId.has(h.artistId)) { seen.add(h.artistId); out.push({ id: h.artistId, at: h.at }); }
    return out.slice(0, 8);
  }, [user.history, atlas.byId]);
  const real = artists.filter(isArtist);
  const heardCount = real.filter((a) => isHeard(a.id)).length;
  const visited = stamps.filter((s) => s.heard > 0).length;
  return { stamps, picks, recent, heardCount, visited, total: real.length };
}

const dayWord = (at: number) => {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? new Date(at).toLocaleDateString(undefined, { weekday: 'short' }) : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

function Stamp({ s, light, onRadio }: { s: ReturnType<typeof usePassport>['stamps'][number]; light: boolean; onRadio: () => void }) {
  const R = 26, C = 2 * Math.PI * R, f = s.total ? s.heard / s.total : 0;
  const label = light ? s.lightLabel : s.label;
  return (
    <li data-stamp={s.id} data-local={s.local ? '' : undefined} className="relative">
      <button
        onClick={onRadio}
        title={`Start radio from ${label}`}
        className="flex h-full w-full flex-col items-center gap-1.5 px-1.5 py-3 text-center"
        style={{ background: light ? 'var(--panel)' : 'color-mix(in srgb, var(--panel) 85%, transparent)', border: `1px solid ${light ? '#e3e9e4' : 'var(--border)'}`, borderRadius: light ? 18 : 12 }}
      >
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r={R} fill="none" stroke="var(--border)" strokeWidth="4" strokeDasharray={s.heard ? undefined : '3 5'} />
          {s.heard > 0 && <circle cx="32" cy="32" r={R} fill="none" stroke={`var(--c-${s.id})`} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${C * f} ${C}`} transform="rotate(-90 32 32)" />}
          <circle cx="32" cy="32" r="19" fill={s.heard ? `color-mix(in srgb, var(--c-${s.id}) 22%, transparent)` : 'transparent'} />
          <text x="32" y="36.5" textAnchor="middle" fontSize="12.5" fontWeight="600" fill={s.heard ? 'var(--text)' : 'var(--text-2)'} style={{ fontFamily: 'var(--font-mono, monospace)' }}>
            {s.heard ? `${s.heard}/${s.total}` : '–'}
          </text>
        </svg>
        <span className={`text-[12px] leading-tight ${s.heard ? '' : 'text-ink-2'}`} style={{ fontWeight: s.heard ? 600 : 400 }}>{label}</span>
        <span className="sr-only">: {s.heard} of {s.total} heard{s.local ? ', Local' : ''}. Start radio from this territory</span>
      </button>
      {s.local && (
        <span className="absolute left-1/2 top-1 -translate-x-[10%] rounded-full px-1.5 py-[1px] font-mono text-[9.5px] uppercase tracking-wider" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>
          Local
        </span>
      )}
    </li>
  );
}

/** Passport (Mockup 3): progress first (stamps per territory), For you and sharing beside it, saved things below. */
export default function PassportView({ embedded = false }: { embedded?: boolean }) {
  const atlas = useAtlas();
  const layout = useLayout();
  const { theme, user } = atlas;
  const light = theme === 'light';
  const pp = usePassport();
  const phone = layout.mode === 'phone' || embedded;
  const panel = { background: 'var(--panel)', border: `1px solid ${light ? '#e3e9e4' : 'var(--border)'}`, borderRadius: light ? 24 : 14, boxShadow: light ? '0 6px 18px rgba(26,43,35,.07)' : undefined };
  const walked = user.walked ?? 0;
  const startTerritory = (id: string) => {
    const pool = atlas.artists.filter((a) => isArtist(a) && clusterOf(a) === id).map((a) => a.id);
    atlas.startRadio({ kind: 'territory', label: CLUSTER_LABEL[id as keyof typeof CLUSTER_LABEL] ?? id, pool, onlyNew: false });
  };
  const top = embedded ? 0 : layout.toolbar.y + (phone ? 8 : 56);
  const bottomGap = embedded ? 0 : window.innerHeight - layout.dock.y + 18;

  return (
    <div
      data-passport
      className={embedded ? 'flex flex-col gap-4' : 'scroll-quiet absolute overflow-y-auto'}
      style={embedded ? undefined : { top, bottom: bottomGap, left: layout.viewLeft + (phone ? 10 : 28), right: layout.insets.right + (phone ? 10 : 28) }}
    >
      <div className={`flex gap-5 ${phone ? 'flex-col' : 'items-start'}`}>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <header>
            <h2 className="font-display text-[34px] leading-tight">Your passport</h2>
            <p className="text-[13.5px] text-ink-2" data-passport-counts>
              {pp.heardCount} of {pp.total} artists heard · {pp.visited} of {pp.stamps.length} territories visited · {walked} {walked === 1 ? 'route' : 'routes'} walked
            </p>
          </header>
          <ul className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${phone ? 96 : 108}px, 1fr))` }} aria-label="Territory stamps">
            {pp.stamps.map((s) => <Stamp key={s.id} s={s} light={light} onRadio={() => startTerritory(s.id)} />)}
          </ul>
          <section className="p-4" style={panel} aria-label="Recent stamps">
            <div className={eyebrow}>Recent stamps</div>
            {pp.recent.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {pp.recent.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => atlas.select(r.id)} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]" style={{ background: 'var(--chip)' }}>
                      <span style={{ fontWeight: 600 }}>{atlas.byId.get(r.id)?.name}</span>
                      <span className="font-mono text-[11px] text-ink-2">{dayWord(r.at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-ink-2">Play anything and its artist gets stamped here.</p>
            )}
          </section>
        </div>
        <div className={`flex shrink-0 flex-col gap-4 ${phone ? '' : 'w-[330px]'}`}>
          {!phone && !embedded && <ViewPlayerSlot id="passport" />}
          <section className="p-4" style={panel} aria-label="For you">
            <div className={eyebrow}>For you · next three</div>
            <div className="mt-2"><ForYouList picks={pp.picks} /></div>
            <p className="mt-2 text-[11.5px] text-ink-2">Refreshes as you listen · nothing leaves this browser</p>
          </section>
          <section className="p-4" style={panel} aria-label="Share">
            <div className={eyebrow}>Share</div>
            <div className="mt-2 flex gap-2">
              <button onClick={() => void import('../utils/shareImage.ts').then((m) => m.downloadPassportImage(atlas, pp))} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px]" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>
                <ImageIcon size={15} /> Passport image
              </button>
              <button onClick={() => exportState(user)} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px]" style={{ border: '1px solid var(--border)' }}>
                <Download size={15} /> Export backup
              </button>
            </div>
          </section>
        </div>
      </div>
      <section className="mt-5 p-4" style={panel} aria-label="Saved and history" data-saved>
        <div className="mb-2 flex items-center gap-2">
          <Radio size={14} className="text-ink-2" aria-hidden />
          <h3 className={eyebrow}>Saved and history</h3>
        </div>
        <SavedBody />
      </section>
    </div>
  );
}
