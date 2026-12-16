import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Search, X } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { isArtist } from '../utils/artists.ts';
import { CLUSTER_LABEL, clusterOf } from '../data/seedGraph.ts';
import type { ArtistNode, Mood } from '../types/music.ts';
import { Portrait } from './Portrait.tsx';

/** One well-known artist per territory, the first thing a new visitor sees. */
export const POPULAR_STARTS = [
  'norah-jones', 'khruangbin', 'mariya-takeuchi', 'daft-punk', 'men-i-trust', 'bill-withers', 'caetano-veloso',
  'alice-coltrane', 'fela-kuti', 'tribe-called-quest', 'erykah-badu', 'brian-eno', 'bonobo', 'nick-drake',
];
const MOOD_CHIPS: { id: Mood; label: string }[] = [
  { id: 'jazzy', label: 'Jazzy' }, { id: 'sunny', label: 'Sunny' }, { id: 'late-night', label: 'Late night' }, { id: 'dreamy', label: 'Dreamy' }, { id: 'upbeat', label: 'Upbeat' },
];
const MAX = 4;
const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** First visit (Mockup 2): choose up to four home bases, or keep the curator's picks; then a very short tour. */
export function Welcome({ onDone, change = false, initial = [], onCancel }: { onDone: (homeIds: string[] | null) => void; change?: boolean; initial?: string[]; onCancel?: () => void }) {
  const { artists, theme } = useAtlas();
  const light = theme === 'light';
  const [step, setStep] = useState<1 | 2>(1);
  const [picked, setPicked] = useState<string[]>(initial);
  const [useCurator, setUseCurator] = useState(false);
  const [q, setQ] = useState('');
  const [mood, setMood] = useState<Mood | 'popular'>('popular');
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => dialogRef.current?.querySelector<HTMLElement>('h2')?.focus(), [step]);

  // every real artist, the curator's Nujabes and Norah Jones included; only the genre anchors (90s Pop, Indie) are left out
  const real = useMemo(() => artists.filter((a) => isArtist(a) && !a.isCustom && a.tracks.length), [artists]);
  const byId = useMemo(() => new Map(real.map((a) => [a.id, a])), [real]);
  const shown: ArtistNode[] = useMemo(() => {
    if (q.trim()) {
      const w = norm(q.trim());
      return real.filter((a) => norm(`${a.name} ${a.genres.join(' ')} ${CLUSTER_LABEL[clusterOf(a)]}`).includes(w)).slice(0, 12);
    }
    if (mood === 'popular') return POPULAR_STARTS.map((id) => byId.get(id)).filter((a): a is ArtistNode => !!a);
    return real.filter((a) => a.moods.includes(mood)).sort((x, y) => x.name.localeCompare(y.name)).slice(0, 12);
  }, [q, mood, real, byId]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX ? p : [...p, id]));
  const card = { background: 'var(--panel)', borderRadius: light ? 28 : 16, border: '1px solid var(--border)', boxShadow: light ? '0 24px 60px rgba(26,43,35,.18)' : '0 24px 60px rgba(0,0,0,.5)' };
  const finish = () => onDone(useCurator ? null : picked);

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto p-3 sm:p-6" style={{ background: light ? 'rgba(236,242,238,.72)' : 'rgba(8,10,14,.72)', backdropFilter: 'blur(3px)' }}>
      <div ref={dialogRef} role="dialog" aria-modal aria-labelledby="welcome-title" data-welcome className="rise w-[min(820px,100%)] p-5 sm:p-8" style={card}>
        <div className="flex items-center justify-between gap-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-ink-2">{change ? 'Your home bases' : `Welcome · step ${step} of 2`}</div>
          {change && onCancel && <button onClick={onCancel} aria-label="Close without changing" title="Close" className="grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={16} /></button>}
        </div>
        {step === 1 ? (
          <>
            <h2 id="welcome-title" tabIndex={-1} className="mt-1 font-display text-[30px] leading-tight outline-none sm:text-[36px]">{change ? 'Change your home bases' : 'Where does your listening start?'}</h2>
            <p className="mt-1 text-[14px] text-ink-2">Pick up to four artists you already love. The atlas builds routes outward from them.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-full px-4" style={{ background: 'var(--chip)', border: '1px solid var(--border)' }}>
                <Search size={15} className="text-ink-2" aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${real.length} artists…`} aria-label={`Search ${real.length} artists`} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Browse">
                {[{ id: 'popular' as const, label: 'Popular starts' }, ...MOOD_CHIPS].map((m) => {
                  const on = !q && mood === m.id;
                  return (
                    <button key={m.id} aria-pressed={on} onClick={() => { setQ(''); setMood(m.id); }} className="h-9 rounded-full px-3.5 text-[13px]"
                      style={on ? { background: 'var(--accent-2)', color: 'var(--accent-2-ink, #fff)', fontWeight: 600 } : { background: 'var(--chip)', color: 'var(--text)' }}>
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <ul className="mt-4 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }} aria-label="Artists">
              {shown.map((a) => {
                const on = picked.includes(a.id);
                const full = !on && picked.length >= MAX;
                return (
                  <li key={a.id}>
                    <button
                      onClick={() => { setUseCurator(false); toggle(a.id); }}
                      aria-pressed={on}
                      disabled={full}
                      data-welcome-artist={a.id}
                      className="relative flex h-[68px] w-full items-center gap-2.5 px-3 text-left disabled:opacity-45"
                      style={{ borderRadius: light ? 16 : 12, border: `${on ? 2 : 1}px solid ${on ? 'var(--accent-2)' : 'var(--border)'}`, background: on ? 'color-mix(in srgb, var(--accent-2) 8%, var(--panel))' : 'var(--panel)' }}
                    >
                      <Portrait artist={a} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[16px]">{a.name}</span>
                        <span className="block truncate text-[11.5px] text-ink-2">{CLUSTER_LABEL[clusterOf(a)]}</span>
                      </span>
                      {on && <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full" style={{ background: 'var(--accent-2)', color: '#fff' }}><Check size={12} strokeWidth={3} /></span>}
                    </button>
                  </li>
                );
              })}
              {!shown.length && <li className="text-[14px] text-ink-2">No artist by that name in the atlas.</li>}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] uppercase tracking-wider text-ink-2">Your home bases · {useCurator ? "curator's picks" : `${picked.length} of ${MAX}`}</div>
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Your home bases">
                  {picked.map((id) => {
                    const a = byId.get(id)!;
                    return (
                      <li key={id} className="flex h-9 items-center gap-1.5 rounded-full pl-1 pr-1.5 text-[13px]" style={{ border: '1.5px solid var(--accent)' }}>
                        <Portrait artist={a} size={26} />
                        {a.name}
                        <button onClick={() => toggle(id)} aria-label={`Remove ${a.name}`} className="grid h-6 w-6 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={13} /></button>
                      </li>
                    );
                  })}
                  {Array.from({ length: Math.max(0, MAX - picked.length) }, (_, i) => (
                    <li key={i} className="flex h-9 items-center rounded-full px-3 text-[12.5px] text-ink-2" style={{ border: '1.5px dashed var(--border)' }}>{i === 0 ? (picked.length ? '+ one more' : '+ pick one') : ''}&nbsp;</li>
                  )).slice(0, 1)}
                </ul>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button onClick={() => { setUseCurator(true); setPicked([]); if (change) onDone(null); else setStep(2); }} className="text-[13.5px] underline underline-offset-2" style={{ color: 'var(--accent-2)' }}>
                  Use the curator’s picks
                </button>
                <button onClick={() => (change ? onDone(picked) : setStep(2))} disabled={!picked.length} data-welcome-next className="flex h-12 items-center gap-2 rounded-full px-6 text-[15px] disabled:opacity-45" style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink, #fff)', fontWeight: 600 }}>
                  {change ? 'Save home bases' : 'Start exploring'} <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <h2 id="welcome-title" tabIndex={-1} className="mt-1 font-display text-[30px] leading-tight outline-none sm:text-[36px]">A ten-second tour</h2>
            <ol className="mt-4 flex flex-col gap-3 text-[15px]">
              <li className="flex gap-3"><span className="font-mono text-ink-2">1</span><span><b>The map</b> groups {artists.filter(isArtist).length} artists into territories. Point at one to see its links; click to zoom in.</span></li>
              <li className="flex gap-3"><span className="font-mono text-ink-2">2</span><span><b>Take a Detour</b> walks from {useCurator ? 'a home base' : 'your home bases'} across bridges; <b>radio</b> just keeps going.</span></li>
              <li className="flex gap-3"><span className="font-mono text-ink-2">3</span><span><b>Compass</b> finds music by mood, and your <b>Passport</b> stamps every territory you hear.</span></li>
            </ol>
            <div className="mt-6 flex items-center justify-between gap-3">
              <button onClick={() => setStep(1)} className="h-11 rounded-full px-4 text-[14px]" style={{ border: '1px solid var(--border)' }}>Back</button>
              <button onClick={finish} data-welcome-start className="flex h-12 items-center gap-2 rounded-full px-6 text-[15px]" style={{ background: 'var(--accent-2)', color: 'var(--accent-2-ink, #fff)', fontWeight: 600 }}>
                Start listening <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
