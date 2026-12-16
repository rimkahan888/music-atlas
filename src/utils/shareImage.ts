// Share images (B3), drawn in the browser on a canvas and downloaded as PNG. Nothing is uploaded.
// Only portraits saved with the app (same origin) are drawn; everyone else gets initials, so the canvas is never
// tainted by a cross-origin YouTube thumbnail.
import type { ArtistNode, DiscoveryRoute } from '../types/music.ts';
import portraits from '../data/portraits.generated.json' with { type: 'json' };
import { clusterOf, CLUSTER_LABEL } from '../data/seedGraph.ts';

const LOCAL = portraits as Record<string, { src: string }>;
const W = 1200, H = 630;

interface Palette { bg: string; panel: string; text: string; text2: string; accent: string; accentInk: string; border: string; display: string; ui: string; cluster: (id: string) => string }

function palette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
  return {
    bg: v('--bg', '#12151c'), panel: v('--panel', '#1b1f29'), text: v('--text', '#eef1f6'), text2: v('--text-2', '#9aa3b2'),
    accent: v('--accent', '#e8b25f'), accentInk: v('--accent-ink', '#1b1407'), border: v('--border', '#2a3140'),
    display: v('--font-display', 'Georgia, serif'), ui: v('--font-ui', 'system-ui, sans-serif'),
    cluster: (id) => v(`--c-${id}`, '#8899aa'),
  };
}

const initials = (name: string) => name.split(/\s+/).filter((w) => /\w/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

function loadLocal(id: string): Promise<HTMLImageElement | null> {
  const p = LOCAL[id];
  if (!p) return Promise.resolve(null);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = new URL(p.src, document.baseURI).href;
  });
}

async function face(ctx: CanvasRenderingContext2D, a: ArtistNode, x: number, y: number, r: number, pal: Palette) {
  const img = await loadLocal(a.id);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath();
  if (img) {
    ctx.clip();
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, x - r, y - r, 2 * r, 2 * r);
  } else {
    ctx.fillStyle = pal.cluster(clusterOf(a)); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `600 ${Math.round(r * 0.75)}px ${pal.ui}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(initials(a.name), x, y + 1);
  }
  ctx.restore();
}

function frame(pal: Palette) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  return { c, ctx };
}

function footer(ctx: CanvasRenderingContext2D, pal: Palette) {
  ctx.fillStyle = pal.text2; ctx.font = `400 18px ${pal.ui}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Music Atlas · made in the browser, nothing uploaded', 60, H - 40);
}

function download(c: HTMLCanvasElement, name: string) {
  return new Promise<void>((res) => c.toBlob((blob) => {
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    res();
  }, 'image/png'));
}

interface PassportData {
  stamps: { id: string; label: string; total: number; heard: number; local: boolean }[];
  heardCount: number; visited: number; total: number;
  recent: { id: string }[];
}

/** The passport as a picture: counts, one ring per territory, the latest stamps. Returns the canvas (tests read it). */
export async function drawPassportImage(atlas: { byId: Map<string, ArtistNode>; user: { walked?: number } }, pp: PassportData) {
  await document.fonts?.ready;
  const pal = palette();
  const { c, ctx } = frame(pal);
  ctx.fillStyle = pal.text; ctx.font = `400 58px ${pal.display}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText('My music passport', 60, 100);
  ctx.fillStyle = pal.text2; ctx.font = `400 24px ${pal.ui}`;
  ctx.fillText(`${pp.heardCount} of ${pp.total} artists heard · ${pp.visited} of ${pp.stamps.length} territories · ${atlas.user.walked ?? 0} routes walked`, 60, 142);
  const cols = 7, cw = (W - 120) / cols;
  pp.stamps.forEach((s, i) => {
    const cx = 60 + cw * (i % cols) + cw / 2, cy = 225 + Math.floor(i / cols) * 150, R = 40;
    ctx.lineWidth = 6; ctx.strokeStyle = pal.border; ctx.setLineDash(s.heard ? [] : [4, 7]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (s.heard) {
      ctx.strokeStyle = pal.cluster(s.id); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.heard) / Math.max(1, s.total)); ctx.stroke();
    }
    ctx.fillStyle = s.heard ? pal.text : pal.text2; ctx.textAlign = 'center';
    ctx.font = `600 20px ${pal.ui}`; ctx.fillText(s.heard ? `${s.heard}/${s.total}` : '–', cx, cy + 7);
    ctx.font = `400 15px ${pal.ui}`;
    const words = s.label.length > 18 ? [s.label.slice(0, s.label.lastIndexOf(' ', 18)), s.label.slice(s.label.lastIndexOf(' ', 18) + 1)] : [s.label];
    words.forEach((w, k) => ctx.fillText(w, cx, cy + R + 26 + k * 18));
    if (s.local) {
      ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.roundRect(cx - 26, cy - R - 16, 52, 20, 10); ctx.fill();
      ctx.fillStyle = pal.accentInk; ctx.font = `700 12px ${pal.ui}`; ctx.fillText('LOCAL', cx, cy - R - 2);
    }
    ctx.textAlign = 'left';
  });
  // latest stamps
  const recent = pp.recent.slice(0, 6).map((r) => atlas.byId.get(r.id)).filter((a): a is ArtistNode => !!a);
  let x = 60;
  ctx.fillStyle = pal.text2; ctx.font = `600 15px ${pal.ui}`; ctx.fillText('LATEST STAMPS', 60, 515);
  for (const a of recent) {
    await face(ctx, a, x + 20, 552, 20, pal);
    ctx.fillStyle = pal.text; ctx.font = `500 18px ${pal.ui}`; ctx.textAlign = 'left';
    ctx.fillText(a.name, x + 48, 558);
    x += 48 + ctx.measureText(a.name).width + 28;
    if (x > W - 160) break;
  }
  footer(ctx, pal);
  return c;
}

export async function downloadPassportImage(atlas: Parameters<typeof drawPassportImage>[0], pp: PassportData) {
  const c = await drawPassportImage(atlas, pp);
  await download(c, 'music-atlas-passport.png');
}

/** A route as a picture: its name, every stop in order with the bridge phrase between them. */
export async function drawRouteImage(byId: Map<string, ArtistNode>, route: DiscoveryRoute) {
  await document.fonts?.ready;
  const pal = palette();
  const { c, ctx } = frame(pal);
  ctx.fillStyle = pal.text2; ctx.font = `600 16px ${pal.ui}`; ctx.fillText('A MUSIC ATLAS DETOUR', 60, 78);
  ctx.fillStyle = pal.text; ctx.font = `400 56px ${pal.display}`; ctx.fillText(route.name, 60, 140);
  const stops = route.nodeIds.map((id) => byId.get(id)).filter((a): a is ArtistNode => !!a);
  const n = stops.length, gap = (W - 160) / Math.max(1, n - 1), y = 330;
  ctx.strokeStyle = pal.border; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(80 + gap * (n - 1), y); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a = stops[i], x = 80 + gap * i;
    ctx.fillStyle = pal.bg; ctx.beginPath(); ctx.arc(x, y, 50, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.cluster(clusterOf(a)); ctx.lineWidth = 4; ctx.stroke();
    await face(ctx, a, x, y, 44, pal);
    ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(x - 38, y - 38, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.accentInk; ctx.font = `700 15px ${pal.ui}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x - 38, y - 37);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.text; ctx.font = `600 20px ${pal.ui}`; ctx.fillText(a.name.length > 20 ? a.name.slice(0, 19) + '…' : a.name, x, y + 84);
    ctx.fillStyle = pal.text2; ctx.font = `400 15px ${pal.ui}`; ctx.fillText(CLUSTER_LABEL[clusterOf(a)] ?? '', x, y + 106);
    const e = route.edges[i];
    if (e && i < n - 1) {
      ctx.fillStyle = pal.text2; ctx.font = `italic 400 15px ${pal.ui}`;
      const t = e.short ?? '';
      ctx.fillText(t.length > 34 ? t.slice(0, 33) + '…' : t, x + gap / 2, y - 66 - (i % 2) * 22);
    }
    ctx.textAlign = 'left';
  }
  footer(ctx, pal);
  return c;
}

export async function downloadRouteImage(byId: Map<string, ArtistNode>, route: DiscoveryRoute) {
  const c = await drawRouteImage(byId, route);
  await download(c, `music-atlas-${route.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
}
