import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import { CLUSTERS, MOODS, type RealCluster } from '../data/seedGraph.ts';
import type { ArtistNode, BridgeEdge, Level, Mood, Track } from '../types/music.ts';

/** Accepts a bare 11-char id or any common YouTube URL form. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (u.hostname.endsWith('youtu.be')) return /^[A-Za-z0-9_-]{11}$/.test(u.pathname.slice(1, 12)) ? u.pathname.slice(1, 12) : null;
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}

type TrackDraft = { url: string; title: string; status: 'idle' | 'checking' | 'ok' | 'bad'; id?: string };
type BridgeDraft = { target: string; reason: string; distance: 1 | 2 | 3 };

const field = 'h-10 w-full rounded-xl px-3 text-[14px] outline-none';
const fieldStyle = { background: 'var(--panel-2)', border: '1px solid var(--border)', color: 'var(--text)' };

export function AddArtistModal({ onClose }: { onClose: () => void }) {
  const { artists, addArtist, select, focusNode, theme } = useAtlas();
  const light = theme === 'light';
  const [name, setName] = useState('');
  const [cluster, setCluster] = useState<RealCluster>('dreamy-indie');
  const [moods, setMoods] = useState<Mood[]>(['dreamy']);
  const [energy, setEnergy] = useState<Level>(3);
  const [lightness, setLightness] = useState<Level>(4);
  const [blurb, setBlurb] = useState('');
  const [tracks, setTracks] = useState<TrackDraft[]>([{ url: '', title: '', status: 'idle' }]);
  const [bridges, setBridges] = useState<BridgeDraft[]>([{ target: '', reason: '', distance: 1 }]);
  const [error, setError] = useState('');
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sorted = useMemo(() => [...artists].sort((a, b) => a.name.localeCompare(b.name)), [artists]);

  const checkTrack = async (i: number) => {
    const t = tracks[i];
    const id = parseYouTubeId(t.url);
    const set = (patch: Partial<TrackDraft>) => setTracks((ts) => ts.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    if (!id) return set({ status: 'bad', id: undefined });
    set({ status: 'checking', id });
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`);
      if (!r.ok) throw new Error();
      const j = (await r.json()) as { title?: string };
      setTracks((ts) => ts.map((x, j2) => (j2 === i ? { ...x, status: 'ok', id, title: x.title || (j.title ?? '') } : x)));
    } catch {
      set({ status: 'bad' });
    }
  };

  const placeNear = (c: RealCluster) => {
    const members = artists.filter((a) => a.cluster === c && a.initialPos);
    const cx = members.reduce((s, a) => s + a.initialPos!.x, 0) / Math.max(1, members.length);
    const cy = members.reduce((s, a) => s + a.initialPos!.y, 0) / Math.max(1, members.length);
    const taken = artists.map((a) => a.initialPos!).filter(Boolean);
    for (let ring = 1; ring < 12; ring++) {
      for (let k = 0; k < 16; k++) {
        const th = (k / 16) * Math.PI * 2 + ring * 0.4;
        const p = { x: Math.round(cx + Math.cos(th) * (120 + ring * 70)), y: Math.round(cy + Math.sin(th) * (90 + ring * 60)) };
        if (taken.every((q) => Math.abs(q.x - p.x) > 250 || Math.abs(q.y - p.y) > 80)) return p;
      }
    }
    return { x: cx + 400, y: cy + 400 };
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const okTracks = tracks.filter((t) => t.status === 'ok' && t.id && t.title.trim());
    if (!name.trim()) return setError('Give the artist a name.');
    if (!okTracks.length) return setError('Add at least one track with a working YouTube link (press Check).');
    const okBridges = bridges.filter((b) => b.target && b.reason.trim());
    if (!okBridges.length) return setError('Connect the artist to at least one existing artist, with a reason.');
    const id = `custom-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const t: Track[] = okTracks.slice(0, 3).map((x, i) => ({ id: `${id}--${i + 1}`, title: x.title.trim(), youtubeId: x.id! }));
    const artist: ArtistNode = {
      id, name: name.trim(), cluster, genres: [CLUSTERS.find((c) => c.id === cluster)!.label], moods: moods.length ? moods : ['dreamy'],
      energy, lightness, blurb: blurb.trim() || 'Added to your atlas.', tracks: t, isCustom: true, initialPos: placeNear(cluster),
    };
    const edges: BridgeEdge[] = okBridges.map((b) => ({
      id: `${id}__${b.target}`, source: id, target: b.target, reason: b.reason.trim(), short: b.reason.trim().slice(0, 32), distance: b.distance, isCustom: true,
    }));
    addArtist(artist, edges);
    onClose();
    setTimeout(() => {
      select(id);
      focusNode(id);
    }, 50);
  };

  const label = 'mb-1 block text-[12px] uppercase tracking-[0.08em] text-ink-2';
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal
        aria-label="Add artist"
        className="rise scroll-quiet flex max-h-[92vh] w-[min(560px,100%)] flex-col overflow-y-auto p-6"
        style={{ background: 'var(--panel)', borderRadius: light ? 24 : 14, border: '1px solid var(--border)', boxShadow: '0 30px 80px rgba(0,0,0,.35)' }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-[28px]" style={{ fontWeight: light ? 400 : 500 }}>Add an artist</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className={label} htmlFor="aa-name">Name</label>
            <input id="aa-name" ref={firstRef} className={field} style={fieldStyle} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="aa-cluster">Cluster</label>
            <select id="aa-cluster" className={field} style={fieldStyle} value={cluster} onChange={(e) => setCluster(e.target.value as RealCluster)}>
              {CLUSTERS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={label} htmlFor="aa-energy">Energy</label>
              <select id="aa-energy" className={field} style={fieldStyle} value={energy} onChange={(e) => setEnergy(Number(e.target.value) as Level)}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="aa-light">Lightness</label>
              <select id="aa-light" className={field} style={fieldStyle} value={lightness} onChange={(e) => setLightness(Number(e.target.value) as Level)}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <div className="col-span-2">
            <span className={label}>Moods</span>
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map((m) => {
                const on = moods.includes(m.id);
                return (
                  <button type="button" key={m.id} aria-pressed={on} onClick={() => setMoods(on ? moods.filter((x) => x !== m.id) : [...moods, m.id])}
                    className="rounded-full px-3 py-1 text-[13px]" style={on ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { background: 'var(--chip)', color: 'var(--text)' }}>
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="col-span-2">
            <label className={label} htmlFor="aa-blurb">Blurb</label>
            <textarea id="aa-blurb" rows={2} className="w-full rounded-xl px-3 py-2 text-[14px] outline-none" style={fieldStyle} value={blurb} onChange={(e) => setBlurb(e.target.value)} />
          </div>
        </div>

        <div className="mt-4">
          <span className={label}>Tracks (YouTube link or ID, 1–3)</span>
          {tracks.map((t, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input aria-label={`Track ${i + 1} YouTube link`} placeholder="https://youtu.be/…" className={field} style={{ ...fieldStyle, flex: 1.3 }} value={t.url}
                onChange={(e) => setTracks((ts) => ts.map((x, j) => (j === i ? { ...x, url: e.target.value, status: 'idle' } : x)))} onBlur={() => t.url && t.status === 'idle' && checkTrack(i)} />
              <input aria-label={`Track ${i + 1} title`} placeholder="Title" className={field} style={{ ...fieldStyle, flex: 1 }} value={t.title}
                onChange={(e) => setTracks((ts) => ts.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <button type="button" onClick={() => checkTrack(i)} aria-label={`Check track ${i + 1}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ ...fieldStyle, color: t.status === 'ok' ? 'var(--accent-2)' : t.status === 'bad' ? '#d9776b' : 'var(--text-2)' }}>
                {t.status === 'checking' ? <Loader2 size={15} className="animate-spin" /> : t.status === 'bad' ? <X size={15} /> : <Check size={15} />}
              </button>
            </div>
          ))}
          {tracks.length < 3 && (
            <button type="button" onClick={() => setTracks((ts) => [...ts, { url: '', title: '', status: 'idle' }])} className="flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink"><Plus size={14} /> Another track</button>
          )}
        </div>

        <div className="mt-4">
          <span className={label}>Bridges to existing artists</span>
          {bridges.map((b, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_1.4fr_auto_auto] gap-2">
              <select aria-label={`Bridge ${i + 1} artist`} className={field} style={fieldStyle} value={b.target} onChange={(e) => setBridges((bs) => bs.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)))}>
                <option value="">Choose…</option>
                {sorted.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <input aria-label={`Bridge ${i + 1} reason`} placeholder="Why they connect" className={field} style={fieldStyle} value={b.reason} onChange={(e) => setBridges((bs) => bs.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))} />
              <select aria-label={`Bridge ${i + 1} distance`} className={`${field} w-[86px]`} style={fieldStyle} value={b.distance} onChange={(e) => setBridges((bs) => bs.map((x, j) => (j === i ? { ...x, distance: Number(e.target.value) as 1 | 2 | 3 } : x)))}>
                <option value={1}>Close</option><option value={2}>Bridge</option><option value={3}>Leap</option>
              </select>
              <button type="button" aria-label={`Remove bridge ${i + 1}`} disabled={bridges.length === 1} onClick={() => setBridges((bs) => bs.filter((_, j) => j !== i))} className="grid h-10 w-10 place-items-center rounded-xl text-ink-2 disabled:opacity-30"><Trash2 size={14} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setBridges((bs) => [...bs, { target: '', reason: '', distance: 2 }])} className="flex items-center gap-1 text-[13px] text-ink-2 hover:text-ink"><Plus size={14} /> Another bridge</button>
        </div>

        {error && <p role="alert" className="mt-3 text-[13px]" style={{ color: '#d9776b' }}>{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-full px-4 text-[14px]" style={{ border: '1px solid var(--border)' }}>Cancel</button>
          <button type="submit" className="h-10 rounded-full px-5 text-[14px]" style={{ background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 600 }}>Add to atlas</button>
        </div>
      </form>
    </div>
  );
}
