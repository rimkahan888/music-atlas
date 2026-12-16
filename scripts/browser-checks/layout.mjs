// Layout and feature checks for the improvement round (A1–A8, B2–B6).
//   node scripts/browser-checks/layout.mjs   (dev server on :5179, Playwright installed somewhere)
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';

const URL = 'http://localhost:5179/';
const results = [];
const out = (k, v, extra = '') => { results.push(v); console.log(`${v ? 'PASS' : 'FAIL'}  ${k}${extra ? ' · ' + extra : ''}`); };
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const seed = (theme, extra = {}) => ({ version: 2, favorites: [], favoriteTracks: [], heard: [], savedRoutes: [], customArtists: [], customBridges: [], theme, view: 'map', history: [], ...extra });

async function page(w, h, state) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/youtube|google|ERR_FAILED|doubleclick/i.test(m.text() + m.location().url) && errs.push(m.text()));
  if (state) await p.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('music-atlas:v1', JSON.stringify(s)); } }, state);
  return p;
}
const rects = (p) => p.evaluate(() => {
  const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { x: b.left, y: b.top, w: b.width, h: b.height } : null; };
  const surf = document.querySelector('.player-surface');
  return {
    left: r('[data-left-column]'), card: r('[data-card]'), dock: r('footer[aria-label="Player"] > div') ?? r('footer[aria-label="Player"]'),
    header: r('header[aria-label="Music Atlas toolbar"] > div') ?? r('header[aria-label="Music Atlas toolbar"]'), zoom: r('[data-zoom-controls]'),
    tray: document.querySelector('[data-tray]') && getComputedStyle(document.querySelector('[data-tray]')).opacity === '1' ? r('[data-tray]') : null,
    surface: surf && getComputedStyle(surf).visibility === 'visible' && getComputedStyle(surf).opacity !== '0' ? (() => { const b = surf.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })() : null,
  };
});
const hit = (a, c, gap = 0) => a && c && a.x < c.x + c.w + gap && c.x < a.x + a.w + gap && a.y < c.y + c.h + gap && c.y < a.y + a.h + gap;
const stopRects = (p) => p.evaluate(() => {
  const ids = [...document.querySelectorAll('ol[aria-label="Route itinerary"] > li')].length;
  return [...document.querySelectorAll('.react-flow__node')].filter((n) => n.querySelector('.route-badge')).map((n) => {
    // the visible content of the node: disc/pill plus its name label
    const parts = [...n.querySelectorAll('.node-focus, .node-focus ~ div, span')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const x0 = Math.min(...parts.map((r) => r.left)), y0 = Math.min(...parts.map((r) => r.top));
    const x1 = Math.max(...parts.map((r) => r.right)), y1 = Math.max(...parts.map((r) => r.bottom));
    return { id: n.dataset.id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, n: ids };
  });
});

// ── A2: route stops clear of every panel, all wanders, lengths 3 and 6, two window sizes, both themes, card open
for (const theme of ['dark', 'light']) for (const [w, h] of [[1376, 768], [1280, 800]]) {
  const p = await page(w, h, seed(theme));
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'Take a Detour panel' }).click();
  const col = p.locator('[data-left-column]');
  const bad = [];
  let runs = 0;
  for (const wander of ['Close', 'Balanced', 'Wild Detour']) for (const len of [3, 6]) for (let rep = 0; rep < 2; rep++) {
    if (await col.getByRole('button', { name: 'Edit', exact: true }).count()) await col.getByRole('button', { name: 'Edit', exact: true }).click();
    await col.locator('button', { hasText: wander }).first().click();
    await p.locator('input[aria-label="Route length"]').fill(String(len));
    await col.locator('button', { hasText: /(Generate|New) detour/ }).first().click();
    await p.waitForTimeout(150);
    // open the second stop's card, as during playback
    await p.locator('ol[aria-label="Route itinerary"] > li button').nth(1).click();
    await p.waitForTimeout(1700);
    const R = await rects(p);
    for (const s of await stopRects(p)) {
      for (const k of ['left', 'card', 'dock', 'header', 'zoom']) if (hit(s, R[k])) bad.push(`${wander}/${len}: ${s.id} under ${k}`);
      if (s.x < 0 || s.y < 0 || s.x + s.w > w || s.y + s.h > h) bad.push(`${wander}/${len}: ${s.id} off screen`);
    }
    runs++;
    await p.keyboard.press('Escape'); // close card
    await p.waitForTimeout(100);
  }
  out(`A2 ${theme} ${w}×${h}: route stops clear of rail, card, dock, top bar and zoom controls in ${runs} routes`, bad.length === 0, bad.slice(0, 4).join('; '));
  await p.close();
}

// ── A4: all three starter tracks and the heard control visible without scrolling, every artist, both themes, 1280×800
for (const theme of ['dark', 'light']) {
  const p = await page(1280, 800, seed(theme));
  await p.goto(URL); await p.waitForTimeout(1200);
  const ids = await p.evaluate(() => [...document.querySelectorAll('.react-flow__node')].map((n) => n.dataset.id));
  const bad = [];
  for (const id of ids) {
    await p.evaluate((id) => document.querySelector(`.react-flow__node[data-id="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), id);
    await p.waitForTimeout(120);
    const r = await p.evaluate(() => {
      const card = document.querySelector('[data-card]');
      if (!card) return { err: 'no card' };
      const sc = card.querySelector('.overflow-y-auto');
      const box = sc.getBoundingClientRect();
      const rows = [...card.querySelectorAll('[data-track-row]')].map((e) => e.getBoundingClientRect());
      const heard = [...card.querySelectorAll('button')].find((b) => /heard/i.test(b.getAttribute('aria-label') ?? ''))?.getBoundingClientRect();
      const inView = (x) => x && x.top >= box.top - 1 && x.bottom <= box.bottom + 1;
      return { n: rows.length, rows: rows.every(inView), heard: inView(heard), scroll: sc.scrollTop };
    });
    if (r.err || r.n < 2 || !r.rows || !r.heard || r.scroll !== 0) bad.push(`${id}:${JSON.stringify(r)}`);
  }
  out(`A4 ${theme} 1280×800: every starter track (2–3) + heard button in view at scroll 0 for all ${ids.length} artists`, bad.length === 0, bad.slice(0, 3).join(' '));
  // the same with the artist's video playing inside the dark inspector (the light card keeps its round-2 layout: video on top)
  if (theme === 'dark') {
  const names = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.react-flow__node')].map((n) => [n.dataset.id, n.getAttribute('aria-label') ?? ''])));
  const sample = [...ids].sort((a, b) => names[b].length - names[a].length).slice(0, 12).concat(ids.filter((_, i) => i % 17 === 0));
  const badP = [];
  for (const id of [...new Set(sample)]) {
    await p.evaluate((id) => document.querySelector(`.react-flow__node[data-id="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), id);
    await p.waitForTimeout(150);
    await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click();
    await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const card = document.querySelector('[data-card]');
      const sc = card.querySelector('.overflow-y-auto');
      const box = sc.getBoundingClientRect();
      const rows = [...card.querySelectorAll('[data-track-row]')].map((e) => e.getBoundingClientRect());
      const heard = [...card.querySelectorAll('button')].find((b) => /heard/i.test(b.getAttribute('aria-label') ?? ''))?.getBoundingClientRect();
      const surf = document.querySelector('.player-surface').getBoundingClientRect();
      const inView = (x) => x && x.top >= box.top - 1 && x.bottom <= box.bottom + 1;
      const inCard = surf.left >= box.left - 1 && surf.right <= box.right + 1 && surf.top >= box.top - 1 && surf.bottom <= box.bottom + 1;
      return { rows: rows.length >= 2 && rows.every(inView), heard: inView(heard), video: inCard, scroll: sc.scrollTop };
    });
    if (!r.rows || !r.heard || !r.video || r.scroll !== 0) badP.push(`${id}:${JSON.stringify(r)}`);
  }
  out(`A4 ${theme} 1280×800 while playing: video inside the card and every track + heard in view (${new Set(sample).size} artists, longest names first)`, badP.length === 0, badP.slice(0, 3).join(' '));
  }
  await p.close();
}

// ── A1 overview + A7 empty dock + B2 progress chip
for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, seed(theme, { heard: ['laufey', 'norah-jones', 'cero'] }));
  await p.goto(URL); await p.waitForTimeout(1500);
  const o = await p.evaluate(() => ({
    dots: document.querySelectorAll('[data-look="dot"]').length,
    full: [...document.querySelectorAll('.react-flow__node')].filter((n) => !n.querySelector('[data-look]')).map((n) => n.dataset.id),
    bundles: document.querySelectorAll('path[data-bundle]').length,
    edges: document.querySelectorAll('.react-flow__edge path').length,
    chip: document.querySelector('[data-progress]')?.textContent ?? '',
    dock: document.querySelector('footer[aria-label="Player"]')?.textContent ?? '',
    labelPx: Math.max(...[...document.querySelectorAll('[data-cluster-label]')].map((e) => e.getBoundingClientRect().height)),
    namePx: Math.max(0, ...[...document.querySelectorAll('.react-flow__node')].map((n) => [...n.querySelectorAll('div,span')].filter((e) => !e.children.length && e.textContent.trim()).map((e) => e.getBoundingClientRect().height)).flat()),
  }));
  out(`A1 ${theme}: overview shows ${o.dots} dots, ${o.full.length} full nodes (${o.full.join(', ')}), ${o.bundles} bundles, ${o.edges} single bridges`, o.dots >= 180 && o.full.every((id) => ['nujabes', 'norah-jones', '90s-pop', 'indie'].includes(id)) && o.full.length === 4 && o.bundles >= 14 && o.edges === 0);
  out(`A1 ${theme}: territory names are the largest text (label ${o.labelPx.toFixed(0)}px vs node name ${o.namePx.toFixed(0)}px)`, o.labelPx > o.namePx);
  out(`B2 ${theme}: progress chip reads "${o.chip}"`, /3 of 1\d\d heard|3 of 2\d\d heard/.test(o.chip) && /2 of 14 territories/.test(o.chip));
  out(`A7 ${theme}: empty dock offers home bases + Surprise me`, /Nujabes/.test(o.dock) && /Norah Jones/.test(o.dock) && /Surprise me/.test(o.dock));
  // hover a territory reveals its names; zoom in reveals all names and single bridges
  const jazz = await p.locator('[data-cluster-label]', { hasText: 'Jazz & Bossa' }).boundingBox();
  // an empty spot of the territory near its name (territories are dense now: avoid landing on an artist dot)
  const [jx, jy] = await p.evaluate(({ x, y }) => {
    for (let r = 26; r < 120; r += 6) for (let k = 0; k < 16; k++) {
      const px = x + Math.cos((k / 16) * Math.PI * 2) * r, py = y + Math.sin((k / 16) * Math.PI * 2) * r;
      const top = document.elementFromPoint(px, py);
      if (top?.classList.contains('react-flow__pane')) return [px, py];
    }
    return [x, y + 30];
  }, { x: jazz.x + jazz.width / 2, y: jazz.y + jazz.height / 2 });
  await p.mouse.move(jx, jy);
  await p.waitForTimeout(400);
  const hov = await p.evaluate(() => ['laufey', 'olivia-dean'].map((id) => !document.querySelector(`.react-flow__node[data-id="${id}"] [data-look]`)));
  out(`A1 ${theme}: pointing at Jazz & Bossa shows its artists in full`, hov.every(Boolean));
  // clicking inside a territory zooms into it: every name there and single bridges show, no bundles
  await p.mouse.click(jx, jy);
  await p.waitForTimeout(1200);
  await p.mouse.move(5, 400); await p.waitForTimeout(300);
  const zi = await p.evaluate(() => ({ zoom: Number(document.querySelector('.react-flow__viewport').style.transform.match(/scale\(([\d.]+)/)[1]), full: ['laufey', 'olivia-dean', 'chet-baker', 'samara-joy'].filter((id) => document.querySelector(`.react-flow__node[data-id="${id}"]`) && !document.querySelector(`.react-flow__node[data-id="${id}"] [data-look]`)).length, edges: document.querySelectorAll('.react-flow__edge path').length, bundles: document.querySelectorAll('path[data-bundle]').length }));
  out(`A1 ${theme}: clicking Jazz & Bossa zooms in (zoom ${zi.zoom.toFixed(2)}): its artists in full (${zi.full}/4), single bridges (${zi.edges}), no bundles (${zi.bundles})`, zi.zoom >= 0.62 && zi.full === 4 && zi.edges >= 20 && zi.bundles === 0);
  // surprise me plays and opens a card
  await p.getByRole('button', { name: /Fit whole map/ }).click(); await p.waitForTimeout(700);
  await p.getByRole('button', { name: /Surprise me/ }).click();
  await p.waitForTimeout(5000);
  const sp = await p.evaluate(() => ({ playing: window.__atlasPlayer.state.playing, card: !!document.querySelector('[data-card]') }));
  out(`A7 ${theme}: Surprise me plays an artist and opens its card`, sp.playing && sp.card);
  await p.close();
}

// ── C1 calm overview at ~200 artists: readable territory names clear of dots and of each other, regions apart,
// everything clear of the top bar / dock / legend / zoom controls, a few bundles at rest, all of a territory's on hover
for (const theme of ['dark', 'light']) for (const [w, h] of [[1376, 768], [1280, 800]]) {
  const p = await page(w, h, seed(theme, { heard: ['laufey', 'cero', 'khruangbin'] }));
  await p.goto(URL); await p.waitForTimeout(1600);
  const o = await p.evaluate(() => {
    const R = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const zoom = Number(document.querySelector('.react-flow__viewport').style.transform.match(/scale\(([\d.]+)/)[1]);
    const labels = [...document.querySelectorAll('[data-cluster-label]')].map((e) => {
      const name = e.querySelector('[data-cluster-name]'), count = e.querySelector('[data-cluster-count]');
      const k = e.getBoundingClientRect().width / e.offsetWidth; // the label's on-screen scale
      return { id: e.dataset.clusterLabel, r: R(e), px: parseFloat(getComputedStyle(name).fontSize) * k, countPx: count ? parseFloat(getComputedStyle(count).fontSize) * k : 0 };
    });
    // what each artist shows in overview: its dot, or a home base's portrait disc / pill
    const marks = [...document.querySelectorAll('.react-flow__node')].map((n) => {
      const root = n.querySelector('[data-territory]');
      const dot = n.querySelector('[data-look] > span') ?? n.querySelector('.node-focus');
      return { id: n.dataset.id, t: root?.dataset.territory, r: R(dot) };
    });
    const q = (s) => { const e = document.querySelector(s); return e ? R(e) : null; };
    return {
      zoom, labels, marks,
      panels: { header: q('header[aria-label="Music Atlas toolbar"] > div') ?? q('header[aria-label="Music Atlas toolbar"]'), toolbar: q('[data-progress]'), dock: q('footer[aria-label="Player"] > div') ?? q('footer[aria-label="Player"]'), legend: q('[aria-label="Map key"]'), zoom: q('[data-zoom-controls]') },
      bundles: [...document.querySelectorAll('path[data-bundle]')].map((e) => ({ key: e.dataset.bundle, rest: e.hasAttribute('data-rest') })),
    };
  });
  const hitR = (a, c, gap = 0) => a.x < c.x + c.w + gap && c.x < a.x + a.w + gap && a.y < c.y + c.h + gap && c.y < a.y + a.h + gap;
  const tag = `C1 ${theme} ${w}×${h}`;
  const small = o.labels.filter((l) => l.px < 14 || l.countPx < 10.5);
  out(`${tag}: territory names ${Math.min(...o.labels.map((l) => l.px)).toFixed(1)}–${Math.max(...o.labels.map((l) => l.px)).toFixed(1)}px, counts ${Math.min(...o.labels.map((l) => l.countPx)).toFixed(1)}px at default zoom ${o.zoom.toFixed(3)}`, o.labels.length === 14 && !small.length, small.map((l) => l.id).join(', '));
  const ll = [];
  for (let i = 0; i < o.labels.length; i++) for (let j = i + 1; j < o.labels.length; j++) if (hitR(o.labels[i].r, o.labels[j].r, 4)) ll.push(`${o.labels[i].id}×${o.labels[j].id}`);
  out(`${tag}: no two territory names collide`, !ll.length, ll.join('; '));
  const ld = [];
  for (const l of o.labels) for (const m of o.marks) if (hitR(l.r, m.r, 2)) ld.push(`${l.id}×${m.id}`);
  out(`${tag}: no name sits on a dot or portrait`, !ld.length, ld.slice(0, 6).join('; '));
  // regions: the box around each territory's dots, plus the dot radius; neighbours must keep a gap
  const regions = new Map();
  for (const m of o.marks) {
    const g = regions.get(m.t) ?? { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    g.x0 = Math.min(g.x0, m.r.x); g.y0 = Math.min(g.y0, m.r.y); g.x1 = Math.max(g.x1, m.r.x + m.r.w); g.y1 = Math.max(g.y1, m.r.y + m.r.h);
    regions.set(m.t, g);
  }
  const rs = [...regions].map(([id, g]) => ({ id, r: { x: g.x0, y: g.y0, w: g.x1 - g.x0, h: g.y1 - g.y0 } }));
  const ro = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (hitR(rs[i].r, rs[j].r, 4)) ro.push(`${rs[i].id}×${rs[j].id}`);
  out(`${tag}: ${rs.length} territory regions, none overlapping`, rs.length === 14 && !ro.length, ro.join('; '));
  const under = [];
  for (const it of [...o.labels.map((l) => ({ id: l.id, r: l.r })), ...o.marks]) {
    for (const [k, r] of Object.entries(o.panels)) if (r && hitR(it.r, r, 2)) under.push(`${it.id} under ${k}`);
    if (it.r.x < 0 || it.r.y < 0 || it.r.x + it.r.w > w || it.r.y + it.r.h > h) under.push(`${it.id} off screen`);
  }
  out(`${tag}: all 14 territories in view, clear of top bar, toolbar, dock, legend and zoom controls`, !under.length, under.slice(0, 6).join('; '));
  // bundles at rest: territory-to-territory only, a few per territory, the whole map connected
  const rest = o.bundles.filter((b) => b.rest);
  const per = new Map();
  for (const b of rest) for (const t of b.key.split('|')) per.set(t, (per.get(t) ?? 0) + 1);
  const par = new Map(); const f = (x) => (par.get(x) ?? x) === x ? x : f(par.get(x));
  for (const b of rest) { const [a, c] = b.key.split('|'); par.set(f(a), f(c)); }
  const comps = new Set([...regions.keys()].map(f)).size;
  const edges = await p.evaluate(() => document.querySelectorAll('.react-flow__edge').length);
  out(`${tag}: ${rest.length} bundles at rest (max ${Math.max(...per.values())} per territory), all connected (${comps} part), no single bridges (${edges})`, rest.length === o.bundles.length && Math.max(...per.values()) <= 4 && Math.min(...per.values()) >= 1 && comps === 1 && edges === 0);
  // pointing at a territory reveals every one of its links
  const l = o.labels.find((x) => x.id === 'retro-soul');
  const spot = await p.evaluate(({ x, y }) => {
    for (let r = 0; r < 60; r += 4) for (let k = 0; k < 12; k++) {
      const px = x + Math.cos((k / 12) * Math.PI * 2) * r, py = y + Math.sin((k / 12) * Math.PI * 2) * r;
      if (document.elementFromPoint(px, py)?.classList.contains('react-flow__pane')) return [px, py];
    }
    return [x, y];
  }, { x: l.r.x + l.r.w / 2, y: l.r.y + l.r.h / 2 });
  await p.mouse.move(spot[0], spot[1]); await p.waitForTimeout(400);
  const hv = await p.evaluate(() => [...document.querySelectorAll('path[data-bundle]')].map((e) => e.dataset.bundle));
  const mine = hv.filter((k) => k.split('|').includes('retro-soul'));
  out(`${tag}: pointing at Retro Soul shows all ${mine.length} of its links (${hv.length} lines in all, ${rest.length} at rest)`, mine.length >= 6 && hv.length > rest.length);
  await p.close();
}

// ── A3: one player, always in a slot (card or dock tray), never floating free; survives card ↔ tray, theme, view
{
  const p = await page(1376, 768, seed('light'));
  await p.goto(URL); await p.waitForTimeout(1200);
  const mark = () => p.evaluate(() => { const f = document.querySelector('.player-surface iframe'); if (!f) return null; f.dataset.mark ??= String(Math.random()); return f.dataset.mark; });
  const where = async () => { const R = await rects(p); if (!R.surface) return 'none'; for (const k of ['card', 'tray']) if (R[k] && hit(R.surface, R[k], -2)) return k; return 'floating'; };
  await p.locator('.react-flow__node[data-id="laufey"]').click(); await p.waitForTimeout(300);
  await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click();
  await p.waitForTimeout(5000);
  const m0 = await mark(); const t0 = await p.evaluate(() => window.__atlasPlayer.yt.getCurrentTime());
  const seen = [await where()];
  await p.keyboard.press('Escape'); await p.waitForTimeout(800); seen.push(await where());
  await p.getByRole('button', { name: 'Switch to dark theme' }).click(); await p.waitForTimeout(800); seen.push(await where());
  await p.getByRole('button', { name: 'Grid' }).click(); await p.waitForTimeout(800); seen.push(await where());
  await p.getByRole('button', { name: 'Mindmap' }).click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: 'Light theme' }).click(); await p.waitForTimeout(800);
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(800); seen.push(await where());
  const m1 = await mark(); const t1 = await p.evaluate(() => window.__atlasPlayer.yt.getCurrentTime());
  out(`A3: video always in a slot [${seen.join(' → ')}], same iframe (${m0 === m1}), time ${t0.toFixed(1)} → ${t1.toFixed(1)}`, seen.join(',') === 'card,tray,tray,tray,card' && m0 === m1 && t1 > t0 + 2);
  // fold the tray: pauses and hides; play unfolds it
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.locator('[data-tray] button[aria-label^="Fold video"]').click(); await p.waitForTimeout(1200);
  const folded = await p.evaluate(() => ({ playing: window.__atlasPlayer.state.playing, vis: getComputedStyle(document.querySelector('.player-surface')).visibility }));
  await p.locator('footer[aria-label="Player"] button[aria-label="Play"]').click(); await p.waitForTimeout(1500);
  const back = await where();
  out(`A3: folding the tray pauses and hides the player (${JSON.stringify(folded)}); Play brings it back (${back})`, !folded.playing && folded.vis === 'hidden' && back === 'tray');
  await p.close();
}

// ── Dark: the video moves into the inspector while that artist plays, and back to the tray when it closes
{
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  const mark = () => p.evaluate(() => { const f = document.querySelector('.player-surface iframe'); if (!f) return null; f.dataset.mark ??= String(Math.random()); return f.dataset.mark; });
  const where = async () => { const R = await rects(p); if (!R.surface) return 'none'; for (const k of ['card', 'tray']) if (R[k] && hit(R.surface, R[k], -2)) return k; return 'floating'; };
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(300);
  await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(5000);
  const m0 = await mark();
  const seen = [await where()];
  await p.keyboard.press('Escape'); await p.waitForTimeout(800); seen.push(await where());
  await p.locator('.react-flow__node[data-id="lamp"]').click({ force: true }); await p.waitForTimeout(800); seen.push(await where()); // another artist: video stays in the tray
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(800); seen.push(await where());
  const m1 = await mark();
  out(`Dark inspector holds the video while its artist plays [${seen.join(' → ')}], same iframe (${m0 === m1})`, seen.join(',') === 'card,tray,tray,card' && m0 === m1);
  await p.close();
}

// ── A5 grid: nothing under the dock or card at the end of the scroll; long names wrap
for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, seed(theme, { view: 'grid' }));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.locator('article button[aria-label^="Open "]').first().click(); await p.waitForTimeout(400);
  await p.evaluate(() => { const g = document.querySelector('[data-grid]'); g.scrollTop = g.scrollHeight; });
  await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const dock = document.querySelector('footer[aria-label="Player"] > div') ?? document.querySelector('footer[aria-label="Player"]');
    const card = document.querySelector('[data-card]');
    const d = dock.getBoundingClientRect(), c = card?.getBoundingClientRect();
    const arts = [...document.querySelectorAll('article')].map((a) => a.getBoundingClientRect());
    const last = arts[arts.length - 1];
    const under = arts.filter((a) => (a.bottom > d.top + 1 && a.right > d.left && a.left < d.right) || (c && a.right > c.left + 1 && a.top < c.bottom)).length;
    const titles = [...document.querySelectorAll('article h3')].map((h) => h.scrollWidth <= h.clientWidth + 1);
    return { under, lastClear: last.bottom <= d.top, wraps: titles.every(Boolean) };
  });
  out(`A5 ${theme}: grid cards clear of dock/card at the end of the scroll, names wrap instead of overflowing`, r.lastClear && r.under === 0 && r.wraps, JSON.stringify(r));
  // B2 heard mark on cards
  await p.close();
}

// ── A6 phone: one bottom sheet with tabs, no stacked panels
for (const theme of ['dark', 'light']) {
  const p = await page(390, 844, seed(theme));
  await p.goto(URL); await p.waitForTimeout(1200);
  const tabs = await p.locator('[data-phone-sheet] [role="tab"]').allInnerTexts();
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(500);
  const artistTab = await p.locator('[data-phone-sheet] [role="tab"][aria-selected="true"]').innerText();
  await p.locator('[data-phone-sheet] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(5000);
  const R = await rects(p);
  const sheet = await p.locator('[data-phone-sheet]').boundingBox();
  const inSheet = R.surface && R.surface.y >= sheet.y - 1 && R.surface.y + R.surface.h <= sheet.y + sheet.height + 1;
  const panels = await p.evaluate(() => ({ card: !!document.querySelector('[data-card]'), left: !!document.querySelector('[data-left-column]'), dock: !!document.querySelector('footer[aria-label="Player"]') }));
  for (const t of ['Route', 'Queue', 'Compass', 'Passport', 'Map']) { await p.locator('[data-phone-sheet] [role="tab"]', { hasText: t }).click(); await p.waitForTimeout(250); }
  const docW = await p.evaluate(() => document.documentElement.scrollWidth);
  out(`A6 ${theme} 390px: sheet tabs [${tabs.join(' / ')}], artist opens "${artistTab}" tab, video inside the Artist tab (${!!inSheet}), no desktop panels, no sideways scroll`,
    tabs.join('|') === 'Map|Artist|Route|Queue|Compass|Passport' && artistTab === 'Artist' && inSheet && !panels.card && !panels.left && !panels.dock && docW <= 390);
  await p.close();
}

// ── A8: zoom controls clear of every panel; icon buttons have tooltips and labels
{
  const bad = []; let missing = [];
  for (const theme of ['dark', 'light']) for (const [w, h] of [[1376, 768], [1024, 768], [700, 800]]) {
    const p = await page(w, h, seed(theme));
    await p.goto(URL); await p.waitForTimeout(1000);
    const check = async (state) => { const R = await rects(p); for (const k of ['left', 'card', 'dock', 'header', 'tray']) if (hit(R.zoom, R[k])) bad.push(`${theme} ${w} ${state}: zoom × ${k}`); };
    await check('idle');
    await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(400);
    await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(2500);
    await check('card+playing');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await check('tray');
    await p.getByRole('button', { name: 'Take a Detour panel' }).click(); await p.waitForTimeout(300);
    await p.locator('[data-left-column] button', { hasText: /Generate detour/ }).click(); await p.waitForTimeout(900);
    await check('route');
    if (w === 1376) missing = missing.concat(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => !b.textContent.trim() && b.offsetParent).filter((b) => !b.getAttribute('aria-label') || !b.getAttribute('title')).map((b) => b.outerHTML.slice(0, 90))));
    await p.close();
  }
  out('A8: zoom controls never overlap rail, card, dock, top bar or tray (2 themes × 3 widths × 4 states)', bad.length === 0, bad.slice(0, 3).join('; '));
  out('A8: every visible icon-only button has an aria-label and a tooltip', missing.length === 0, missing.slice(0, 3).join(' | '));
}

// ── Top bar: map content never paints over it
{
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1000);
  for (let i = 0; i < 4; i++) { await p.getByRole('button', { name: 'Zoom in' }).click(); await p.waitForTimeout(250); }
  await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(700, 700, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const hdr = document.querySelector('header').getBoundingClientRect();
    const pts = []; for (let x = 40; x < innerWidth; x += 60) for (let y = 8; y < hdr.bottom - 8; y += 20) pts.push([x, y]);
    return pts.filter(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest('.react-flow__node, .atlas-pill'); }).length;
  });
  const mask = await p.evaluate(() => getComputedStyle(document.querySelector('[aria-label="Music mindmap"]')).maskImage);
  out(`Top bar: no node or pill is the topmost element under it after panning the map up (${r} hits), canvas masked beneath it`, r === 0 && /gradient/.test(mask));
  await p.close();
}

// ── B3 share link, incl. a route with an unknown (custom) artist
{
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL + '#route=norah-jones,laufey,lamp,khruangbin&name=Sunday%20drift'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => ({ name: document.querySelector('[data-left-column]')?.textContent ?? '', stops: document.querySelectorAll('ol[aria-label="Route itinerary"] > li').length, hash: location.hash }));
  out(`B3: shared link opens "Sunday drift" with 4 stops and tidies the hash (${JSON.stringify(r.hash)})`, /Sunday drift/.test(r.name) && r.stops === 4 && r.hash === '');
  await p.goto(URL + '#route=norah-jones,laufey,custom-someone-x1,lamp&name=Mixed'); await p.waitForTimeout(1200);
  const r2 = await p.evaluate(() => ({ stops: document.querySelectorAll('ol[aria-label="Route itinerary"] > li').length, note: document.querySelector('[data-left-column] [role="status"]')?.textContent ?? '' }));
  out(`B3: a shared route with an artist this atlas lacks is cut short with a visible note ("${r2.note.slice(0, 70)}…")`, r2.stops === 2 && /doesn’t have/.test(r2.note));
  // rename + copy link round trip
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.locator('[data-left-column] button[title="Rename route"]').click();
  await p.keyboard.press('Meta+A'); await p.keyboard.type('Rainy walk'); await p.keyboard.press('Enter');
  await p.getByRole('button', { name: 'Copy share link' }).click(); await p.waitForTimeout(300);
  const link = await p.evaluate(() => navigator.clipboard.readText());
  out(`B3: renamed route copies a link carrying name and stops (${link.replace(URL, '')})`, /name=Rainy\+walk|name=Rainy%20walk/.test(link) && /route=norah-jones,laufey/.test(link));
  await p.close();
}

// ── B4 where to go next: 3 rows with reasons
{
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(400);
  const rows = await p.evaluate(() => { const h = [...document.querySelectorAll('[data-card] h3')].find((x) => /Where to go next/.test(x.textContent)); return [...h.nextElementSibling.querySelectorAll('li')].map((li) => li.textContent); });
  out(`B4: "Where to go next" lists 3 neighbours with reasons (${rows.join(' | ')})`, rows.length === 3 && rows.every((t) => t.includes('→')));
  await p.close();
}

// ── B5 keyboard
{
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Keys'); await p.waitForTimeout(1200);
  await p.mouse.click(700, 450); // focus the page, not a field
  await p.keyboard.press('/');
  const searchFocused = await p.evaluate(() => document.activeElement?.getAttribute('type') === 'search');
  await p.keyboard.type('xy');
  const typed = await p.locator('input[type=search]').inputValue();
  await p.locator('input[type=search]').fill('');
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Shift+Slash');
  const help = await p.getByRole('dialog', { name: 'Keyboard shortcuts' }).count();
  await p.keyboard.press('Escape');
  const helpClosed = await p.getByRole('dialog', { name: 'Keyboard shortcuts' }).count();
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(4000); // starts the route
  const s0 = await p.evaluate(() => window.__atlasPlayer.state.current?.routeStep);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(3000);
  const s1 = await p.evaluate(() => window.__atlasPlayer.state.current?.routeStep);
  await p.keyboard.press('Space'); await p.waitForTimeout(800);
  const paused = await p.evaluate(() => !window.__atlasPlayer.state.playing);
  // arrows inside a slider must not skip
  await p.getByRole('button', { name: 'Edit', exact: true }).click();
  await p.locator('input[aria-label="Route length"]').focus();
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  const s2 = await p.evaluate(() => window.__atlasPlayer.state.current?.routeStep);
  out(`B5: "/" focuses search (${searchFocused}, typing stays in it: "${typed}"), "?" opens help (${help}) and Esc closes it (${helpClosed}), → starts then advances the route (${s0} → ${s1}), Space pauses (${paused}), arrows in a slider don't skip (${s2})`,
    searchFocused && typed === 'xy' && help === 1 && helpClosed === 0 && s0 === 0 && s1 === 1 && paused && s2 === 1);
  await p.close();
}

// ── B6 saved/history + storage migration v1 → v2 (incl. importing a v1 backup)
{
  const v1 = { version: 1, favorites: ['cero'], favoriteTracks: ['laufey--1'], heard: ['cero', 'laufey'], savedRoutes: [{ id: 'r1', name: 'Old route', nodeIds: ['norah-jones', 'laufey', 'lamp'], edges: [], createdAt: 1 }], customArtists: [], customBridges: [], theme: 'dark', view: 'map' };
  const p = await page(1376, 768, v1);
  await p.goto(URL); await p.waitForTimeout(1200);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
  out(`Migration: a v1 save loads as v3 with everything kept, an empty history, no welcome and the curator's home bases`, st.version === 3 && st.welcomed === true && st.homeBases === null && st.walked === 0 && Array.isArray(st.history) && st.favorites[0] === 'cero' && st.savedRoutes[0].name === 'Old route' && st.heard.length === 2);
  await p.locator('.react-flow__node[data-id="lamp"]').click({ force: true }); await p.waitForTimeout(300);
  await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(5000);
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: /^Passport/ }).click(); await p.waitForTimeout(800);
  const txt = await p.locator('[data-passport] [data-saved]').innerText();
  await p.getByRole('button', { name: /^Mindmap/ }).click(); await p.waitForTimeout(400);
  out(`B6: the passport's Saved and history lists saved routes, favourite artists, favourite tracks and recently played (${txt.replace(/\s+/g, ' ').slice(0, 160)})`, /Old route/.test(txt) && /Favourite artists/i.test(txt) && /cero/.test(txt) && /Favourite tracks/i.test(txt) && /Recently played/i.test(txt) && /Lamp/.test(txt));
  const fixture = '/private/tmp/claude-501/s/191492059978/scratchpad/pw/export.json';
  if (existsSync(fixture)) {
    await p.getByRole('button', { name: /^More/ }).click();
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('menuitem', { name: /Import/ }).click()]);
    await fc.setFiles(fixture);
    await p.getByRole('button', { name: 'Merge' }).click(); await p.waitForTimeout(400);
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
    const src = JSON.parse(readFileSync(fixture, 'utf8'));
    out(`Migration: importing an older v1 backup merges its ${src.savedRoutes.length} routes and ${src.heard.length} heard`, after.version === 3 && src.savedRoutes.every((r) => after.savedRoutes.some((x) => x.id === r.id)) && src.heard.every((h) => after.heard.includes(h)));
  }
  await p.close();
}

// ── Light-theme For you: a row inside the empty dock pill (as in the dark dock), never floating over the map
{
  const fy = seed('light', { version: 3, welcomed: true, favorites: ['laufey', 'khruangbin'], heard: ['laufey', 'khruangbin', 'cero', 'lamp'] });
  for (const [w, h] of [[1280, 800], [1376, 768], [1100, 760]]) {
    const p = await page(w, h, fy);
    await p.goto(URL); await p.waitForTimeout(2200);
    const m = await p.evaluate(() => {
      const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width }; };
      const ov = (a, c) => a.x < c.r && c.x < a.r && a.y < c.b && c.y < a.b;
      const dock = document.querySelector('footer[aria-label="Player"] > div');
      const d = rect(dock);
      const row = dock.querySelector('[data-for-you-row]');
      const rr = row && rect(row);
      const picks = row ? [...row.querySelectorAll('button')] : [];
      const inside = picks.every((x) => { const q = rect(x); return q.x >= rr.x - 1 && q.r <= rr.r + 1; });
      const quick = [...dock.querySelectorAll('[aria-label="Play a home base"] button')].every((x) => rect(x).r <= rect(x.parentElement).r + 1);
      const under = [...document.querySelectorAll('.react-flow__node, [data-cluster-count], [aria-label="Map key"], [data-zoom-controls]')]
        .filter((e) => e.getBoundingClientRect().width > 0 && ov(d, rect(e))).map((e) => e.dataset.id ?? e.getAttribute('aria-label') ?? 'label');
      return { row: !!row, n: picks.length, dockH: Math.round(d.b - d.y), inside, quick, under, floating: !!document.querySelector('[data-for-you-peek]'), docW: document.documentElement.scrollWidth };
    });
    const wantH = 92; // a tight second row, so the map's default zoom (C1) keeps territory names legible
    out(`For you light ${w}×${h}: ${m.n} picks in a row inside the ${m.dockH}px dock (want ${wantH}), home bases unclipped, nothing on the map under the dock (${m.under.join(', ') || 'none'})`,
      m.row && m.n === 3 && m.dockH === wantH && m.inside && m.quick && m.under.length === 0 && !m.floating && m.docW <= w);
    // once something plays, the dock goes back to one row and the picks leave it
    await p.locator('[aria-label="Play a home base"] button').first().click();
    await p.waitForTimeout(800);
    const after = await p.evaluate(() => ({ row: !!document.querySelector('[data-for-you-row]'), h: Math.round(document.querySelector('footer[aria-label="Player"] > div').getBoundingClientRect().height) }));
    out(`For you light ${w}×${h}: playing something returns the dock to one row (${after.h}px)`, !after.row && after.h === 72);
    await p.close();
  }
  // phone: no dock row; For you lives in the Passport tab
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const q = await ctx.newPage();
  await q.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('music-atlas:v1', JSON.stringify(s)); } }, fy);
  await q.goto(URL); await q.waitForTimeout(1500);
  const ph = await q.evaluate(() => ({ row: !!document.querySelector('[data-for-you-row]'), docW: document.documentElement.scrollWidth }));
  await q.getByRole('tab', { name: 'Passport' }).click(); await q.waitForTimeout(600);
  const picks = await q.locator('[data-passport] [data-for-you] li[data-pick]').count();
  out(`For you light 390px: not in the sheet's dock, ${picks} picks in the Passport tab, no sideways scroll`, !ph.row && picks === 3 && ph.docW <= 390);
  await ctx.close();
}

// ── Now playing tray (no card open): the map's default view fits clear of it; Compass and Passport keep their layout
// and hold the video in their own panel; the one player moves between them without restarting
for (const theme of ['dark', 'light']) for (const [w, h] of [[1376, 768], [1280, 800]]) {
  const tag = `Tray ${theme} ${w}×${h}`;
  const p = await page(w, h, seed(theme, { version: 3, welcomed: true }));
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.locator('[aria-label="Play a home base"] button').first().click();
  await p.waitForFunction(() => window.__atlasPlayer?.state.playing && (window.__atlasPlayer.yt?.getCurrentTime?.() ?? 0) > 0.5, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1400); // the refit runs as the tray appears
  const m = await p.evaluate(() => {
    const t = document.querySelector('[data-tray]');
    const tr = t && getComputedStyle(t).opacity === '1' ? t.getBoundingClientRect() : null;
    if (!tr) return { tray: false, under: [] };
    const ov = (a) => a.width > 0 && a.left < tr.right && tr.left < a.right && a.top < tr.bottom && tr.top < a.bottom;
    const under = [...document.querySelectorAll('.react-flow__node [data-look] > span, .react-flow__node .node-focus, [data-cluster-label]')]
      .filter((e) => ov(e.getBoundingClientRect())).map((e) => e.closest('.react-flow__node')?.dataset.id ?? e.closest('[data-cluster-label]')?.dataset.clusterLabel);
    return { tray: true, under: [...new Set(under)] };
  });
  out(`${tag}: map — the default view fits clear of the Now playing tray (under it: ${m.under.join(', ') || 'nothing'})`, m.tray && !m.under.length);
  // mark the iframe and its time, then switch views
  const t0 = await p.evaluate(() => { const f = document.querySelector('.player-surface iframe'); if (f) f.dataset.mark = 'x'; return window.__atlasPlayer.yt?.getCurrentTime?.() ?? 0; });
  for (const v of ['Compass', 'Passport']) {
    const sel = v === 'Compass' ? '[data-compass]' : '[data-passport]';
    await p.getByRole('button', { name: new RegExp('^' + v) }).first().click(); await p.locator(sel).waitFor(); await p.waitForTimeout(900);
    const r = await p.evaluate(({ sel, id }) => {
      const view = document.querySelector(sel).getBoundingClientRect();
      const slot = document.querySelector(`[data-view-player="${id}"]`)?.getBoundingClientRect();
      const surf = document.querySelector('.player-surface')?.getBoundingClientRect();
      const t = document.querySelector('[data-tray]');
      return {
        left: Math.round(view.left), slot: !!slot, inSlot: !!(slot && surf && Math.abs(surf.left - slot.left) < 2 && surf.top >= slot.top - 1 && surf.bottom <= slot.bottom + 1 && surf.width >= 200 && surf.height >= 200),
        trayShown: !!(t && getComputedStyle(t).opacity === '1'), sameIframe: document.querySelector('.player-surface iframe')?.dataset.mark === 'x',
      };
    }, { sel, id: v.toLowerCase() });
    out(`${tag}: ${v} — starts at x=${r.left} (28 = no column kept for the tray), video in the view's panel (${r.inSlot}), floating tray hidden, same player (${r.sameIframe})`, r.left === 28 && r.slot && r.inSlot && !r.trayShown && r.sameIframe);
  }
  const t1 = await p.evaluate(() => ({ t: window.__atlasPlayer.yt?.getCurrentTime?.() ?? 0, playing: window.__atlasPlayer.state.playing }));
  out(`${tag}: playback carried on through the moves (${t0.toFixed(1)}s → ${t1.t.toFixed(1)}s, playing ${t1.playing})`, t1.playing && t1.t > t0);
  await p.close();
}

console.log(`\napp errors: ${errs.length ? errs.join('\n') : 'none'}`);
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
await b.close();
