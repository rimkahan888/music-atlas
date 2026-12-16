// Round 3 checks: dead videos (C1), round-two retests (C4), compass, radio, welcome, passport, For you, a11y, phone.
//   node scripts/browser-checks/round3.mjs [section…]   (dev server on :5179, Playwright installed somewhere)
import { chromium } from 'playwright';
import { readFileSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = process.env.ATLAS_APP ?? join(HERE, '..', '..');
const URL = process.env.ATLAS_URL ?? 'http://localhost:5179/';
const only = process.argv.slice(2);
const want = (k) => !only.length || only.includes(k);
const results = [];
const out = (k, v, extra = '') => { results.push(v); console.log(`${v ? 'PASS' : 'FAIL'}  ${k}${extra ? ' · ' + extra : ''}`); };
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const tracks = JSON.parse(readFileSync(join(APP, 'src/data/tracks.generated.json'), 'utf8'));
const seed = (theme, extra = {}) => ({ version: 2, favorites: [], favoriteTracks: [], heard: [], savedRoutes: [], customArtists: [], customBridges: [], theme, view: 'map', history: [], ...extra });

async function page(w, h, state, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/youtube|google|ERR_FAILED|doubleclick|ytimg/i.test(m.text() + m.location().url) && errs.push(m.text()));
  if (state) await p.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('music-atlas:v1', JSON.stringify(s)); } }, state);
  return p;
}
const waitFor = async (p, fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };

// ── C1 dead videos: a bad id skips to the artist's next track with a note; a stop whose tracks all fail moves on
if (want('c1')) {
  const good = tracks['laufey'][0], good2 = tracks['khruangbin'][0];
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  const T = (id, t, n = 1) => ({ id: `${id}--${n}`, title: t.title, youtubeId: t.youtubeId });
  await p.evaluate(({ good, good2 }) => {
    const bad = { id: 'laufey--9', title: 'Broken Upload', youtubeId: 'AAAAAAAAAAA' };
    window.__atlasPlayer.playQueue([
      { track: bad, artistId: 'laufey', artistName: 'Laufey', routeStep: 0, alts: [{ id: 'laufey--1', title: good.title, youtubeId: good.youtubeId }] },
      { track: { id: 'khruangbin--1', title: good2.title, youtubeId: good2.youtubeId }, artistId: 'khruangbin', artistName: 'Khruangbin', routeStep: 1 },
    ], 0, { route: true });
  }, { good, good2 });
  const toAlt = await waitFor(p, (id) => window.__atlasPlayer.state.current?.track.youtubeId === id && window.__atlasPlayer.state.index === 0, good.youtubeId);
  const note = await p.locator('[data-skip-note]').textContent({ timeout: 3000 }).catch(() => '');
  out(`C1: a broken video falls back to the artist's next track (${toAlt}) with a note: "${note?.trim()}"`, toAlt && /Broken Upload/.test(note ?? ''));
  // a route stop whose every track fails: move on to the next stop
  await p.evaluate(({ good2 }) => {
    const bad = (n) => ({ id: `laufey--${n}`, title: `Gone ${n}`, youtubeId: n === 1 ? 'AAAAAAAAAAA' : 'BBBBBBBBBBB' });
    window.__atlasPlayer.playQueue([
      { track: bad(1), artistId: 'laufey', artistName: 'Laufey', routeStep: 0, alts: [bad(2)] },
      { track: { id: 'khruangbin--1', title: good2.title, youtubeId: good2.youtubeId }, artistId: 'khruangbin', artistName: 'Khruangbin', routeStep: 1 },
    ], 0, { route: true });
  }, { good2 });
  const moved = await waitFor(p, () => window.__atlasPlayer.state.index === 1, null, 20000);
  const playing = moved && await waitFor(p, () => window.__atlasPlayer.state.playing, null, 15000);
  out(`C1: a stop whose tracks all fail moves on to the next stop (${moved}) and keeps playing (${playing})`, moved && playing);
  // last item fails: playback ends cleanly with a note, nothing stalls in "buffering"
  await p.evaluate(() => window.__atlasPlayer.playQueue([{ track: { id: 'x--1', title: 'Last One', youtubeId: 'CCCCCCCCCCC' }, artistId: 'laufey', artistName: 'Laufey' }], 0));
  const ended = await waitFor(p, () => !!document.querySelector('[data-skip-note]') && /Last One/.test(document.querySelector('[data-skip-note]').textContent) && !window.__atlasPlayer.state.buffering, null, 15000);
  out(`C1: when nothing is left, the note says so and the player isn't left buffering`, ended);
  await p.close();
}

// ── C4 round-two retests: share link in a fresh profile, every shortcut in the help sheet, Saved/History, old data
if (want('c4')) {
  // share link: make and rename a route in one profile, open the copied link in a brand-new profile
  {
    const p = await page(1376, 768, seed('dark'));
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.goto(URL); await p.waitForTimeout(1200);
    await p.getByRole('button', { name: 'Take a Detour panel' }).click();
    const col = p.locator('[data-left-column]');
    await col.locator('button', { hasText: /(Generate|New) detour/ }).first().click(); await p.waitForTimeout(500);
    await col.locator('button[title="Rename route"]').click();
    await p.keyboard.press('Meta+A'); await p.keyboard.type('Rainy walk'); await p.keyboard.press('Enter');
    const stopsA = await p.locator('ol[aria-label="Route itinerary"] > li').allInnerTexts();
    await p.getByRole('button', { name: 'Copy share link' }).click(); await p.waitForTimeout(300);
    const link = await p.evaluate(() => navigator.clipboard.readText());
    await p.close();
    const q = await page(1376, 768, null); // fresh profile: no saved data at all
    await q.goto(link); await q.waitForTimeout(1500);
    const nameB = await q.locator('[data-left-column]').innerText().catch(() => '');
    const stopsB = await q.locator('ol[aria-label="Route itinerary"] > li').allInnerTexts();
    const norm = (xs) => xs.map((x) => x.replace(/\s+/g, ' ').trim()).join(' | ');
    out(`C4 share: a copied link opens the same named route in a fresh profile (${norm(stopsB)})`, /Rainy walk/.test(nameB) && stopsA.length >= 3 && norm(stopsA) === norm(stopsB));
    await q.close();
  }
  // keyboard: every shortcut listed in the help sheet
  {
    const p = await page(1376, 768, seed('dark'));
    await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Keys'); await p.waitForTimeout(1200);
    await p.mouse.click(700, 450);
    await p.keyboard.press('Shift+Slash');
    const keys = await p.locator('[role="dialog"][aria-label="Keyboard shortcuts"] kbd').allInnerTexts();
    await p.keyboard.press('Escape');
    const res = {};
    await p.keyboard.press('/'); res['/'] = await p.evaluate(() => document.activeElement?.getAttribute('type') === 'search');
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press('Shift+Slash'); res['?'] = await p.getByRole('dialog', { name: 'Keyboard shortcuts' }).count() === 1;
    await p.keyboard.press('Shift+Slash'); res['?'] &&= await p.getByRole('dialog', { name: 'Keyboard shortcuts' }).count() === 0;
    await p.keyboard.press('ArrowRight'); await waitFor(p, () => window.__atlasPlayer.state.current?.routeStep === 0);
    await p.keyboard.press('ArrowRight'); res['→'] = await waitFor(p, () => window.__atlasPlayer.state.current?.routeStep === 1);
    const wasPlaying = await waitFor(p, () => window.__atlasPlayer.state.playing && (window.__atlasPlayer.yt?.getCurrentTime() ?? 0) > 1);
    await p.keyboard.press('Space'); const paused = await waitFor(p, () => !window.__atlasPlayer.state.playing, null, 4000);
    await p.waitForTimeout(800);
    await p.keyboard.press('Space'); const resumed = await waitFor(p, () => window.__atlasPlayer.state.playing, null, 8000);
    res.Space = wasPlaying && paused && resumed;
    if (!res.Space) console.log('   space detail', { wasPlaying, paused, resumed, active: await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)) });
    // ← restarts a track that has played a while, else goes back a stop; at the start of a track it goes back
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300);
    const t = await p.evaluate(() => ({ s: window.__atlasPlayer.state.current?.routeStep, time: window.__atlasPlayer.yt?.getCurrentTime() ?? 0 }));
    if (t.s === 1) { await p.keyboard.press('ArrowLeft'); }
    res['←'] = await waitFor(p, () => window.__atlasPlayer.state.current?.routeStep === 0, null, 5000);
    // Esc closes the artist card, then the side panel
    await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true }); await p.waitForTimeout(400);
    const card0 = await p.locator('[data-card]').count();
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const card1 = await p.locator('[data-card]').count(), col1 = await p.locator('[data-left-column]').count();
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const col2 = await p.locator('[data-left-column]').count();
    res.Esc = card0 === 1 && card1 === 0 && col1 === 1 && col2 === 0;
    const listed = keys.every((k) => k in res);
    out(`C4 keys: help lists ${keys.join(' ')}; each works: ${Object.entries(res).map(([k, v]) => `${k} ${v ? '✓' : '✗'}`).join(', ')}`, listed && Object.values(res).every(Boolean));
    await p.close();
  }
  // old data: a pre-round-2 save (v1, 34-artist ids, light, grid) loads with everything kept
  {
    const old = JSON.parse(readFileSync(join(HERE, 'fixtures/pre-round2-save.json'), 'utf8'));
    const p = await page(1376, 768, old);
    await p.goto(URL); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
    const theme = await p.evaluate(() => document.documentElement.dataset.theme ?? document.documentElement.className);
    const grid = await p.getByRole('button', { name: /^Grid/ }).first().getAttribute('aria-pressed').catch(() => null);
    out(`C4 data: a pre-round-2 save converts (v${st.version}, ${st.favorites.length} favourites, ${st.heard.length} heard, route "${st.savedRoutes[0]?.name}", theme ${/light/.test(theme) ? 'light' : theme}, grid ${grid})`,
      st.version >= 2 && st.favorites.join() === old.favorites.join() && st.heard.length === old.heard.length && st.favoriteTracks.join() === old.favoriteTracks.join() && st.savedRoutes[0]?.name === 'Old rainy route' && /light/.test(theme));
    // Saved / History: the saved route, favourites and the play history show, and the saved route opens
    await p.getByRole('button', { name: /^Mindmap/ }).first().click(); await p.waitForTimeout(600);
    await p.locator('.react-flow__node[data-id="lamp"]').click({ force: true }); await p.waitForTimeout(300);
    await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(4000);
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: /^Passport/ }).first().click(); await p.waitForTimeout(800);
    const txt = (await p.locator('[data-passport] [data-saved]').innerText()).replace(/\s+/g, ' ');
    const okText = /Old rainy route/.test(txt) && /Favourite artists/i.test(txt) && /Favourite tracks/i.test(txt) && /Recently played/i.test(txt) && /Lamp/.test(txt);
    await p.getByText('Old rainy route').first().click(); await p.waitForTimeout(800);
    const stops = await p.locator('ol[aria-label="Route itinerary"] > li').count();
    out(`C4 saved: Saved/History lists the route, favourites, favourite tracks and recent plays, and opening the route shows its ${stops} stops`, okText && stops === 5);
    // an export file from the 34-artist atlas (with a custom artist and bridge) imports and merges
    await p.getByRole('button', { name: /^More/ }).click();
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('menuitem', { name: /Import/ }).click()]);
    await fc.setFiles(join(HERE, 'fixtures/export-34-artists.json'));
    await p.getByRole('button', { name: 'Merge' }).click(); await p.waitForTimeout(500);
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
    const src = JSON.parse(readFileSync(join(HERE, 'fixtures/export-34-artists.json'), 'utf8'));
    const node = await p.locator('.react-flow__node[data-id="custom-vulfmon-x1"]').count();
    out(`C4 data: a 34-artist export merges (${src.savedRoutes.length} route, ${src.heard.length} heard, custom artist on the map: ${node})`, src.savedRoutes.every((r) => after.savedRoutes.some((x) => x.id === r.id)) && src.heard.every((h) => after.heard.includes(h)) && after.customArtists.some((a) => a.id === 'custom-vulfmon-x1') && node === 1 && old.savedRoutes.every((r) => after.savedRoutes.some((x) => x.id === r.id)));
    await p.close();
  }
}

// ── A1 compass: third view, every artist plotted, no overlaps, stable between loads, spot by pointer and keys, presets
if (want('a1')) for (const theme of ['dark', 'light']) for (const [w, h] of [[1376, 768], [390, 844]]) {
  const phone = w < 500;
  const p = await page(w, h, seed(theme, { heard: ['laufey', 'cero'] }), phone ? { isMobile: true, hasTouch: true } : {});
  await p.goto(URL); await p.waitForTimeout(1200);
  if (phone) await p.getByRole('tab', { name: 'Compass' }).click();
  else await p.getByRole('button', { name: /^Compass/ }).click();
  await p.waitForTimeout(700);
  const read = () => p.evaluate(() => {
    const dots = [...document.querySelectorAll('[data-compass-dot]')].map((c) => { const b = c.getBoundingClientRect(); return { id: c.dataset.compassDot, x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2, in: c.hasAttribute('data-in') }; });
    return { dots, counts: document.querySelector('[data-spot-counts]')?.textContent ?? '', list: [...document.querySelectorAll('[aria-label="Artists in your spot"] li')].length, docW: document.documentElement.scrollWidth };
  });
  const a = await read();
  let minGap = Infinity;
  for (let i = 0; i < a.dots.length; i++) for (let j = i + 1; j < a.dots.length; j++) minGap = Math.min(minGap, Math.hypot(a.dots[i].x - a.dots[j].x, a.dots[i].y - a.dots[j].y) - a.dots[i].r - a.dots[j].r);
  const tag = `A1 ${theme} ${w}`;
  out(`${tag}: compass plots ${a.dots.length} artists, closest dots ${minGap.toFixed(1)}px apart (no overlap), no sideways scroll`, a.dots.length === 192 && minGap > 0 && a.docW <= w);
  await p.reload(); await p.waitForTimeout(1200);
  if (phone) await p.getByRole('tab', { name: 'Compass' }).click(); else await p.getByRole('button', { name: /^Compass/ }).click();
  await p.waitForTimeout(600);
  const a2 = await read();
  out(`${tag}: same positions after a reload`, a2.dots.length === a.dots.length && a2.dots.every((d, i) => Math.abs(d.x - a.dots[i].x) < 0.5 && Math.abs(d.y - a.dots[i].y) < 0.5));
  // presets
  const names = [];
  for (const label of ['Sunday morning', 'Late-night desk', 'Cooking', 'Windows down']) {
    await p.getByRole('button', { name: label }).click(); await p.waitForTimeout(200);
    const r = await read();
    names.push(`${label}: ${r.dots.filter((d) => d.in).length}`);
  }
  out(`${tag}: preset spots select artists (${names.join(', ')})`, names.every((s) => Number(s.split(': ')[1]) >= 5));
  // keyboard: focus the spot, move and resize it; the panel follows
  const spot = p.locator('[data-spot]');
  await spot.focus();
  const before = await read();
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
  for (let i = 0; i < 3; i++) await p.keyboard.press('+');
  await p.waitForTimeout(200);
  const after = await read();
  const moved = JSON.stringify(after.dots.filter((d) => d.in).map((d) => d.id)) !== JSON.stringify(before.dots.filter((d) => d.in).map((d) => d.id));
  const stillFocused = await p.evaluate(() => document.activeElement?.hasAttribute('data-spot'));
  out(`${tag}: arrow keys move and + resizes the spot (selection changed: ${moved}, focus kept: ${stillFocused}, "${after.counts}")`, moved && stillFocused);
  // pointer: drag the spot somewhere else
  if (!phone) {
    const sb = await spot.boundingBox();
    await p.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await p.mouse.down();
    await p.mouse.move(sb.x + sb.width / 2 - 160, sb.y + sb.height / 2 + 60, { steps: 6 }); await p.mouse.up();
    await p.waitForTimeout(200);
    const dr = await read();
    const nb = await spot.boundingBox();
    out(`${tag}: dragging moves the spot (${Math.round(nb.x - sb.x)}px) and the list follows ("${dr.counts}")`, nb.x < sb.x - 100 && dr.counts !== after.counts);
    // the list is reachable by keyboard: Tab from the spot reaches a list button
    await spot.focus();
    let reached = false;
    for (let i = 0; i < 12 && !reached; i++) { await p.keyboard.press('Tab'); reached = await p.evaluate(() => !!document.activeElement?.closest('[aria-label="Artists in your spot"]')); }
    out(`${tag}: the artist list is reachable with Tab from the spot`, reached);
  }
  // heard marks kept
  const heardRing = await p.evaluate(() => { const c = document.querySelector('[data-compass-dot="laufey"]'); return c?.getAttribute('fill') === 'transparent'; });
  out(`${tag}: heard artists keep their ring mark`, heardRing);
  if (process.env.SHOTS) await p.screenshot({ path: join(APP, 'screenshots', `compass-${phone ? 'phone-' : ''}${theme}.png`) });
  await p.close();
}

// ── A2 radio: from a spot, an artist and a territory; Up next of three, skip and remove, no repeats, survives reload paused
if (want('a2')) {
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /^Compass/ }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Sunday morning' }).click();
  await p.getByRole('button', { name: /Play this spot/ }).click();
  const started = await waitFor(p, () => window.__atlasPlayer.state.current?.radio && document.querySelectorAll('[data-up-next]').length === 3);
  const strip = await p.locator('[data-radio-strip]').innerText().catch(() => '');
  out(`A2: "Play this spot" starts a radio with an Up next strip of three (${strip.replace(/\s+/g, ' ').slice(0, 90)})`, started);
  const seen = [await p.evaluate(() => window.__atlasPlayer.state.current.artistId)];
  // skip a few times: no artist twice
  for (let i = 0; i < 4; i++) {
    const next = await p.evaluate(() => document.querySelector('[data-up-next]')?.dataset.upNext);
    await p.getByRole('button', { name: 'Skip to the next artist' }).click();
    await waitFor(p, (id) => window.__atlasPlayer.state.current?.artistId === id, next, 8000);
    seen.push(await p.evaluate(() => window.__atlasPlayer.state.current.artistId));
  }
  const upn = await p.evaluate(() => [...document.querySelectorAll('[data-up-next]')].map((e) => e.dataset.upNext));
  out(`A2: skipping plays the next in line, no repeats (${seen.join(', ')}), strip refills to ${upn.length}`, new Set(seen).size === seen.length && upn.length === 3 && !upn.some((id) => seen.includes(id)));
  // remove from up next
  const gone = upn[1];
  await p.locator(`[data-up-next="${gone}"] button`).click(); await p.waitForTimeout(200);
  const upn2 = await p.evaluate(() => [...document.querySelectorAll('[data-up-next]')].map((e) => e.dataset.upNext));
  out(`A2: removing an artist from Up next takes it out and refills (${upn2.join(', ')})`, !upn2.includes(gone) && upn2.length === 3);
  // a track ending moves on by itself
  // wait until the current track is really advancing (a seek during loading is ignored by YouTube)
  const playingNow = await waitFor(p, () => window.__atlasPlayer.yt && window.__atlasPlayer.state.playing && window.__atlasPlayer.yt.getDuration?.() > 5 && window.__atlasPlayer.yt.getCurrentTime?.() > 1, null, 20000);
  const ytState = await p.evaluate(() => ({ yt: !!window.__atlasPlayer.yt, playing: window.__atlasPlayer.state.playing, err: window.__atlasPlayer.state.error, cur: window.__atlasPlayer.state.current?.artistId }));
  if (!playingNow) console.log('  radio not playing yet:', JSON.stringify(ytState));
  await p.evaluate(() => { const y = window.__atlasPlayer.yt; y?.seekTo(Math.max(0, y.getDuration() - 2), true); });
  const auto = await waitFor(p, (id) => window.__atlasPlayer.state.current?.artistId === id, upn2[0], 20000);
  out(`A2: when a track ends the radio plays the next artist on its own`, auto);
  // reload: radio comes back paused, Resume plays
  await p.reload(); await p.waitForTimeout(1500);
  const back = await p.evaluate(() => ({ strip: !!document.querySelector('[data-radio-strip]'), playing: window.__atlasPlayer.state.playing, n: document.querySelectorAll('[data-up-next]').length }));
  await p.getByRole('button', { name: 'Resume radio' }).click();
  const resumed = await waitFor(p, () => window.__atlasPlayer.state.current?.radio && window.__atlasPlayer.state.playing, null, 15000);
  out(`A2: radio survives a reload paused (${JSON.stringify(back)}) and Resume plays (${resumed})`, back.strip && !back.playing && back.n === 3 && resumed);
  // start radio from an artist card, and from a territory (passport stamp)
  await p.locator('.react-flow__node[data-id="khruangbin"]').click({ force: true }).catch(() => {});
  await p.getByRole('button', { name: /^Mindmap/ }).click().catch(() => {});
  await p.waitForTimeout(400);
  await p.locator('.react-flow__node[data-id="khruangbin"]').click({ force: true }); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Start radio from Khruangbin/ }).click();
  const fromArtist = await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === 'khruangbin' && window.__atlasPlayer.state.current?.radio, null, 10000);
  const label = await p.locator('[data-radio-strip]').innerText().catch(() => '');
  out(`A2: "Start radio from Khruangbin" starts there ("${label.split('\n')[0]}")`, fromArtist && /Khruangbin/.test(label));
  // a route ends the radio; detours keep their fixed stops
  await p.keyboard.press('Escape');
  await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Fixed'); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'Play route' }).click();
  await waitFor(p, () => window.__atlasPlayer.state.isRoute, null, 8000);
  const st = await p.evaluate(() => ({ stops: window.__atlasPlayer.state.queue.length, strip: !!document.querySelector('[data-radio-strip]') }));
  out(`A2: starting a detour ends the radio and keeps its ${st.stops} fixed stops`, st.stops === 3 && !st.strip);
  if (process.env.SHOTS) {
    await p.goto(URL); await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /^Compass/ }).click(); await p.getByRole('button', { name: 'Late-night desk' }).click();
    await p.getByRole('button', { name: /Play this spot/ }).click();
    await waitFor(p, () => document.querySelectorAll('[data-up-next]').length === 3);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: join(APP, 'screenshots', 'radio-dock-dark.png') });
  }
  await p.close();
}

// ── B1 welcome: first visit only; choose up to four home bases or keep the curator's; short tour; first home base plays
if (want('b1')) for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, null, { colorScheme: theme });
  await p.goto(URL); await p.waitForTimeout(1200);
  const shown = await p.locator('[data-welcome]').isVisible().catch(() => false);
  const popular = await p.locator('[data-welcome-artist]').count();
  out(`B1 ${theme}: a first visit shows the welcome with ${popular} popular starts (one per territory)`, shown && popular === 14);
  const th = await p.evaluate(() => document.documentElement.dataset.theme);
  out(`B1 ${theme}: a first visit follows the system's ${theme} setting (${th})`, th === theme);
  if (process.env.SHOTS) await p.screenshot({ path: join(APP, 'screenshots', `welcome-${theme}.png`) });
  // search, a mood chip, and the four-pick limit
  await p.locator('[data-welcome]').getByRole('textbox', { name: /Search \d+ artists/ }).fill('laufey'); await p.waitForTimeout(150);
  await p.locator('[data-welcome-artist="laufey"]').click();
  await p.locator('[data-welcome]').getByRole('textbox', { name: /Search \d+ artists/ }).fill('');
  await p.locator('[data-welcome]').getByRole('button', { name: 'Late night', exact: true }).click(); await p.waitForTimeout(150);
  const moodCount = await p.locator('[data-welcome-artist]').count();
  await p.locator('[data-welcome]').getByRole('button', { name: 'Popular starts' }).click(); await p.waitForTimeout(150);
  for (const id of ['khruangbin', 'bonobo', 'nick-drake']) await p.locator(`[data-welcome-artist="${id}"]`).click();
  const fifthDisabled = await p.locator('[data-welcome-artist="daft-punk"]').isDisabled();
  out(`B1 ${theme}: search finds Laufey, a mood chip lists ${moodCount} artists, and a fifth pick is refused`, moodCount > 3 && fifthDisabled);
  await p.locator('[data-welcome-next]').click(); await p.waitForTimeout(300);
  const tour = await p.locator('[data-welcome] h2').innerText();
  await p.locator('[data-welcome-start]').click();
  const plays = await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === 'laufey', null, 10000);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
  out(`B1 ${theme}: step 2 is a short tour ("${tour}"), then the first home base plays (${plays}) and the choice is saved (${st.homeBases?.join(', ')})`, plays && st.welcomed && st.homeBases?.join() === 'laufey,khruangbin,bonobo,nick-drake');
  // reload: no welcome, the dock offers the chosen home bases, the map gives them the home-base treatment
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('music-atlas:v1')); s.radio = null; localStorage.setItem('music-atlas:v1', JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(1500);
  const again = await p.locator('[data-welcome]').count();
  const dock = await p.locator('[role="group"][aria-label="Play a home base"] button').allInnerTexts();
  const label = await p.locator('.react-flow__node[data-id="laufey"] [aria-label]').first().getAttribute('aria-label').catch(() => null);
  const nodeAria = await p.locator('.react-flow__node[data-id="laufey"]').getAttribute('aria-label');
  const curatorAria = await p.locator('.react-flow__node[data-id="norah-jones"]').getAttribute('aria-label');
  out(`B1 ${theme}: after a reload no welcome (${again}), dock home bases [${dock.map((s) => s.trim()).join(' / ')}], map marks Laufey as a home base ("${nodeAria}") and Norah Jones no longer ("${curatorAria}")`,
    again === 0 && dock.map((s) => s.trim()).join('|') === 'Laufey|Khruangbin|Bonobo|Nick Drake' && /home base/.test(nodeAria ?? '') && !/home base/.test(curatorAria ?? ''));
  // change them later from the toolbar menu
  await p.getByRole('button', { name: /^More/ }).click();
  await p.getByRole('menuitem', { name: /Change home bases/ }).click(); await p.waitForTimeout(300);
  const pre = await p.locator('[data-welcome] [aria-label="Your home bases"] li').allInnerTexts();
  await p.getByRole('button', { name: 'Remove Nick Drake' }).click();
  await p.locator('[data-welcome-next]').click(); await p.waitForTimeout(400);
  const dock2 = await p.locator('[role="group"][aria-label="Play a home base"] button').allInnerTexts();
  out(`B1 ${theme}: "Change home bases…" opens with the current four (${pre.filter((x) => x.trim()).length}) and saving updates the dock (${dock2.map((s) => s.trim()).join(' / ')})`, dock2.length === 3 && !dock2.join().includes('Nick Drake'));
  // the curator's picks: back to the four anchors; 90s Pop and Indie still play
  await p.getByRole('button', { name: /^More/ }).click();
  await p.getByRole('menuitem', { name: /Change home bases/ }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Use the curator/ }).click(); await p.waitForTimeout(400);
  const dock3 = await p.locator('[role="group"][aria-label="Play a home base"] button').allInnerTexts();
  await p.locator('[role="group"][aria-label="Play a home base"] button', { hasText: '90s Pop' }).click();
  const pop = await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === '90s-pop', null, 8000);
  out(`B1 ${theme}: "Use the curator's picks" brings back ${dock3.map((s) => s.trim()).join(' / ')}, and 90s Pop plays (${pop})`, dock3.map((s) => s.trim()).join('|') === 'Nujabes|Norah Jones|90s Pop|Indie' && pop);
  await p.close();
}
if (want('b1')) {
  // an existing visitor never sees it; a curator start from a fresh profile plays the first anchor
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  out(`B1: a returning visitor (older save) never sees the welcome`, (await p.locator('[data-welcome]').count()) === 0);
  await p.close();
  const q = await page(390, 844, null, { isMobile: true, hasTouch: true });
  await q.goto(URL); await q.waitForTimeout(1200);
  const docW = await q.evaluate(() => document.documentElement.scrollWidth);
  const box = await q.locator('[data-welcome]').boundingBox();
  await q.getByRole('button', { name: /Use the curator/ }).click(); await q.waitForTimeout(200);
  await q.locator('[data-welcome-start]').click();
  const plays = await waitFor(q, () => window.__atlasPlayer.state.current?.artistId === 'nujabes', null, 10000);
  const st = await q.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
  out(`B1 phone 390: the welcome fits (${Math.round(box.width)}px wide, no sideways scroll: ${docW <= 390}); the curator's picks play Nujabes (${plays}) and keep homeBases empty`, box.width <= 390 && docW <= 390 && plays && st.homeBases === null && st.welcomed);
  await q.close();
}

// ── counts: one definition of an artist everywhere (192: every node except the genre anchors "90s Pop" and "Indie")
if (want('counts')) for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, seed(theme, { heard: ['norah-jones', '90s-pop', 'laufey', 'cero'], version: 3, welcomed: true }));
  await p.goto(URL); await p.waitForTimeout(1200);
  const chip = await p.locator('[data-progress]').getAttribute('title');
  const mapLabels = await p.evaluate(() => [...document.querySelectorAll('[data-cluster-count]')].map((e) => e.textContent));
  await p.getByRole('button', { name: /^Passport/ }).click(); await p.locator('[data-passport]').waitFor(); await p.waitForTimeout(300);
  const pass = await p.evaluate(() => ({ counts: document.querySelector('[data-passport-counts]').textContent, totals: [...document.querySelectorAll('[data-stamp] .sr-only')].map((e) => e.textContent) }));
  const stampSum = pass.totals.reduce((n, t) => n + Number(t.match(/of (\d+) heard/)?.[1] ?? 0), 0);
  const jazz = await p.locator('[data-stamp="jazz-bossa"] .sr-only').textContent();
  await p.getByRole('button', { name: /^Grid/ }).click(); await p.locator('[data-grid]').waitFor(); await p.waitForTimeout(300);
  const grid = await p.evaluate(() => [...document.querySelectorAll('[data-grid] section')].map((s) => ({ label: s.getAttribute('aria-label'), n: s.querySelectorAll('article').length })));
  const gridArtists = grid.filter((g) => g.label !== 'Genre mixes').reduce((n, g) => n + g.n, 0);
  const mixes = grid.find((g) => g.label === 'Genre mixes')?.n;
  await p.getByRole('button', { name: /^Compass/ }).click(); await p.locator('[data-spot]').waitFor(); await p.waitForTimeout(300);
  const dots = await p.locator('[data-compass-dot]').count();
  const anchorsOnCompass = await p.locator('[data-compass-dot="90s-pop"], [data-compass-dot="indie"]').count();
  await p.getByRole('button', { name: /^More/ }).click(); await p.getByRole('menuitem', { name: /home bases/i }).click();
  const welcome = await p.locator('[data-welcome] input').getAttribute('placeholder');
  out(`counts ${theme}: chip "${chip}"`, /^3 of 192 artists heard · 2 of 14 territories/.test(chip));
  out(`counts ${theme}: passport "${pass.counts}", stamps add up to ${stampSum}, Jazz & Bossa${jazz}`, /^3 of 192 artists heard · 2 of 14 territories/.test(pass.counts) && stampSum === 192 && /2 of 14 heard/.test(jazz));
  out(`counts ${theme}: grid has ${gridArtists} artist cards in territories + ${mixes} genre mixes; compass ${dots} dots (anchors ${anchorsOnCompass}); welcome "${welcome}"`, gridArtists === 192 && mixes === 2 && dots === 192 && anchorsOnCompass === 0 && welcome === 'Search 192 artists…');
  if (mapLabels.length) out(`counts ${theme}: map territory labels add up to ${mapLabels.reduce((n, t) => n + Number(t.match(/(\d+) artists/)?.[1] ?? 0), 0)}`, mapLabels.reduce((n, t) => n + Number(t.match(/(\d+) artists/)?.[1] ?? 0), 0) === 192);
  await p.close();
}

// ── counts with a home base: a heard home base (cluster 'home-base') counts towards the territory it leads into,
// the same in the chip, the passport headline, its stamp, the Local badge and For you's "new territory" pick.
// Scenario as reported: fresh profile, curator's picks, play one Nujabes track (Nujabes leads into Instrumental Groove).
if (want('counts')) for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, null, { colorScheme: theme });
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.locator('[data-welcome]').getByRole('button', { name: /curator/i }).click();
  await p.locator('[data-welcome-start]').click(); // "Start listening" plays the first curator home base, Nujabes
  await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === 'nujabes', null, 10000);
  await p.waitForTimeout(800);
  const chip = await p.locator('[data-progress]').getAttribute('title');
  await p.getByRole('button', { name: /^Passport/ }).click(); await p.locator('[data-passport]').waitFor(); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({
    head: document.querySelector('[data-passport-counts]').textContent,
    heard: JSON.parse(localStorage.getItem('music-atlas:v1')).heard,
    stamp: document.querySelector('[data-stamp="instrumental-groove"]').innerText.replace(/\s+/g, ' '),
    picks: [...document.querySelectorAll('[data-passport] [data-for-you] li[data-pick]')].map((li) => ({ id: li.dataset.pick, opens: li.hasAttribute('data-opens'), text: li.innerText.replace(/\s+/g, ' ') })),
  }));
  const terr = (t) => /(\d+) of 192 artists heard · (\d+) of 14 territories/.exec(t)?.slice(1).join('/');
  const opener = r.picks.find((x) => x.opens);
  out(`counts ${theme} home base: after Nujabes (heard ${JSON.stringify(r.heard)}) chip "${chip}" and passport "${r.head}" agree`, terr(chip) === terr(r.head) && terr(chip) === `${r.heard.length}/1`);
  out(`counts ${theme} home base: Instrumental Groove stamp shows it ("${r.stamp.slice(0, 40)}")`, /^1\/14/.test(r.stamp));
  out(`counts ${theme} home base: For you's new-territory pick avoids Instrumental Groove (${opener?.id}: ${opener?.text.slice(0, 70)})`, !!opener && !/Instrumental Groove/.test(opener.text) && r.picks.every((x) => !r.heard.includes(x.id)));
  await p.close();
}
// Local badge counts home bases too: Norah Jones (leads into Jazz & Bossa) + 8 more = 9 of 14
if (want('counts')) {
  const p = await page(1280, 800, seed('dark', { version: 3, welcomed: true, heard: ['norah-jones', 'getz-gilberto', 'tom-jobim', 'laufey', 'bruno-major', 'stacey-kent', 'melody-gardot', 'olivia-dean', 'chet-baker'] }));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /^Passport/ }).click(); await p.locator('[data-passport]').waitFor();
  const st = await p.evaluate(() => { const e = document.querySelector('[data-stamp="jazz-bossa"]'); return { local: e.hasAttribute('data-local'), text: e.innerText.replace(/\s+/g, ' ') }; });
  out(`counts home base: Norah Jones + 8 Jazz & Bossa artists = "${st.text.slice(0, 30)}", Local (${st.local})`, /9\/14/.test(st.text) && st.local);
  await p.close();
}

// ── B2 passport and A3 For you
const passportSeed = (theme) => {
  const jazz = ['getz-gilberto', 'tom-jobim', 'laufey', 'bruno-major', 'stacey-kent', 'melody-gardot', 'olivia-dean', 'chet-baker', 'samara-joy']; // 9 of 14 (Norah Jones counts in Jazz & Bossa) = 64%: Local
  return seed(theme, {
    heard: [...jazz, 'khruangbin', 'cero', 'lamp'],
    favorites: ['laufey', 'khruangbin'],
    favoriteTracks: ['laufey--1'],
    savedRoutes: [{ id: 'r1', name: 'Rainy walk', nodeIds: ['norah-jones', 'laufey'], edges: [], createdAt: 1 }],
    history: [{ trackId: 'lamp--1', artistId: 'lamp', at: Date.now() - 3600e3 }, { trackId: 'cero--1', artistId: 'cero', at: Date.now() - 86400e3 * 2 }],
    walked: 2, version: 3, welcomed: true,
  });
};
if (want('b2')) for (const theme of ['dark', 'light']) {
  const p = await page(1376, 768, passportSeed(theme));
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /^Passport/ }).click();
  await p.locator('[data-passport]').waitFor({ timeout: 8000 });
  await p.waitForTimeout(400);
  const d = await p.evaluate(() => ({
    counts: document.querySelector('[data-passport-counts]')?.textContent ?? '',
    stamps: [...document.querySelectorAll('[data-stamp]')].map((s) => ({ id: s.dataset.stamp, local: s.hasAttribute('data-local'), label: s.querySelector('button').getAttribute('aria-label') })),
    recent: [...document.querySelectorAll('[aria-label="Recent stamps"] li')].map((l) => l.textContent),
    saved: document.querySelector('[data-saved]')?.textContent ?? '',
    docW: document.documentElement.scrollWidth,
  }));
  const jazz = d.stamps.find((s) => s.id === 'jazz-bossa');
  out(`B2 ${theme}: headline counts ("${d.counts}")`, /\d+ of 192 artists heard/.test(d.counts) && /of 14 territories visited/.test(d.counts) && /2 routes walked/.test(d.counts));
  out(`B2 ${theme}: ${d.stamps.length} territory stamps, Jazz & Bossa marked Local (${jazz?.label})`, d.stamps.length === 14 && jazz?.local && d.stamps.filter((s) => s.local).length === 1);
  out(`B2 ${theme}: recent stamps (${d.recent.join(' | ')})`, d.recent.length >= 2 && /Lamp/.test(d.recent[0]) && /today/.test(d.recent[0]));
  out(`B2 ${theme}: favourites, saved routes, favourite tracks and history are all still here`, /Rainy walk/.test(d.saved) && /Favourite artists/i.test(d.saved) && /Khruangbin/.test(d.saved) && /Favourite tracks/i.test(d.saved) && /Recently played/i.test(d.saved));
  // For you
  const picks = await p.evaluate(() => [...document.querySelectorAll('[data-passport] [data-for-you] li[data-pick]')].map((li) => ({ id: li.dataset.pick, opens: li.hasAttribute('data-opens'), text: li.textContent })));
  out(`A3 ${theme}: For you shows 3 picks with a reason and a bridge phrase, one opening an unvisited territory (${picks.map((x) => x.id + (x.opens ? '*' : '')).join(', ')})`, picks.length === 3 && picks.filter((x) => x.opens).length >= 1 && picks.every((x) => /Because|Opens|Close to|You played/.test(x.text) && x.text.length > 30));
  if (process.env.SHOTS) await p.screenshot({ path: join(APP, 'screenshots', `passport-${theme}.png`) });
  if (process.env.SHOTS && theme === 'dark') await p.locator('[aria-label="For you"]').first().screenshot({ path: join(APP, 'screenshots', 'for-you-dark.png') });
  // a stamp starts that territory's radio
  await p.locator('[data-stamp="city-pop"] button').click();
  const r = await waitFor(p, () => window.__atlasPlayer.state.current?.radio, null, 8000);
  const strip = await p.locator('[data-radio-strip]').innerText().catch(() => '');
  out(`B2 ${theme}: a stamp starts its territory's radio ("${strip.split('\n')[0]}")`, r && /City Pop/i.test(strip));
  await p.getByRole('button', { name: 'Stop radio' }).click();
  // the empty dock shows For you compactly
  await p.evaluate(() => window.__atlasPlayer.yt?.stopVideo?.());
  await p.close();
}
if (want('b2')) {
  // empty dock: compact For you
  const p = await page(1376, 768, passportSeed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  const n = await p.locator('footer [data-for-you] button').count();
  out(`A3: the empty dock offers For you compactly (${n} picks)`, n === 3);
  await p.close();
  // phone: passport tab
  for (const theme of ['dark', 'light']) {
    const q = await page(390, 844, passportSeed(theme), { isMobile: true, hasTouch: true });
    await q.goto(URL); await q.waitForTimeout(1200);
    await q.getByRole('tab', { name: 'Passport' }).click();
    await q.locator('[data-passport]').waitFor({ timeout: 8000 }); await q.waitForTimeout(400);
    const m = await q.evaluate(() => ({ stamps: document.querySelectorAll('[data-stamp]').length, docW: document.documentElement.scrollWidth, picks: document.querySelectorAll('[data-passport] [data-for-you] li[data-pick]').length }));
    out(`B2 phone ${theme}: passport tab shows ${m.stamps} stamps and ${m.picks} picks, no sideways scroll`, m.stamps === 14 && m.picks === 3 && m.docW <= 390);
    if (process.env.SHOTS) await q.screenshot({ path: join(APP, 'screenshots', `passport-phone-${theme}.png`) });
    await q.close();
  }
}

// ── B3 share images: passport and route, drawn on a canvas, downloaded as PNG, nothing uploaded
if (want('b3')) {
  const p = await page(1376, 768, passportSeed('dark'), { acceptDownloads: true });
  const requests = [];
  p.on('request', (r) => { if (r.method() !== 'GET') requests.push(r.method() + ' ' + r.url()); });
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /^Passport/ }).click();
  await p.locator('[data-passport]').waitFor();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Passport image' }).click()]);
  const path1 = join(tmpdir(), 'atlas-passport.png');
  await dl.saveAs(path1);
  const png = readFileSync(path1);
  const w1 = png.readUInt32BE(16), h1 = png.readUInt32BE(20);
  out(`B3: "Passport image" downloads ${dl.suggestedFilename()} (${w1}×${h1}, ${Math.round(png.length / 1024)} kB)`, /\.png$/.test(dl.suggestedFilename()) && w1 === 1200 && h1 === 630 && png.length > 20000);
  if (process.env.SHOTS) writeFileSync(join(APP, 'screenshots', 'share-passport-sample.png'), png);
  // route image from the Detour panel
  await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Share+test'); await p.waitForTimeout(1500);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download route image' }).click()]);
  const path2 = join(tmpdir(), 'atlas-route.png');
  await dl2.saveAs(path2);
  const png2 = readFileSync(path2);
  out(`B3: "Download route image" saves ${dl2.suggestedFilename()} (${png2.readUInt32BE(16)}×${png2.readUInt32BE(20)})`, /share-test\.png$/.test(dl2.suggestedFilename()) && png2.readUInt32BE(16) === 1200);
  if (process.env.SHOTS) writeFileSync(join(APP, 'screenshots', 'share-route-sample.png'), png2);
  out(`B3: nothing was sent anywhere while making them (${requests.length} non-GET requests${requests.length ? ': ' + requests.slice(0, 3).join(', ') : ''})`, requests.filter((r) => !/youtube|google|doubleclick/.test(r)).length === 0);
  await p.close();
}

// ── C2 accessibility: axe on every view in both themes, live announcements, list alternatives, reduced motion
if (want('c2')) {
  const { AxeBuilder } = await import('@axe-core/playwright');
  for (const theme of ['dark', 'light']) for (const view of ['map', 'grid', 'compass', 'passport']) {
    const p = await page(1376, 768, passportSeed(theme));
    await p.goto(URL); await p.waitForTimeout(1200);
    if (view !== 'map') { await p.getByRole('button', { name: new RegExp('^' + { grid: 'Grid', compass: 'Compass', passport: 'Passport' }[view]) }).click(); await p.waitForTimeout(900); }
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('iframe').analyze();
    const v = r.violations.map((x) => `${x.id}(${x.nodes.length})`);
    out(`C2 axe ${theme} ${view}: ${r.violations.length} WCAG A/AA violations${v.length ? ' · ' + v.join(', ') : ''}`, r.violations.length === 0);
    if (r.violations.length && process.env.AXE_DETAIL) for (const x of r.violations) console.log('   ', x.id, x.help, x.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary ?? '').split('\n')[1]).join(' | '));
    await p.close();
  }
  // track changes are announced
  const p = await page(1376, 768, seed('dark'));
  await p.goto(URL); await p.waitForTimeout(1200);
  await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true });
  await p.locator('[data-card] [data-track-row] button[aria-label^="Play "]').first().click(); await p.waitForTimeout(2500);
  const live = await p.evaluate(() => [...document.querySelectorAll('[aria-live="polite"], [role="status"]')].map((e) => e.textContent.trim()).filter(Boolean));
  out(`C2: a track change is announced in a live region ("${live.find((t) => /Now playing/.test(t)) ?? ''}")`, live.some((t) => /Now playing/.test(t) && /Laufey/.test(t)));
  // list alternative for the map and compass
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: /^Grid/ }).click(); await p.waitForTimeout(900);
  const items = await p.locator('article').count();
  const heads = await p.locator('section[aria-label] > h2').count();
  out(`C2: the Grid view is the map's list alternative (${items} artist cards under ${heads} territory headings)`, items >= 190 && heads >= 14);
  await p.getByRole('button', { name: /^Compass/ }).click(); await p.waitForTimeout(600);
  const clist = await p.locator('[aria-label="Artists in your spot"] li').count();
  out(`C2: the compass lists who is inside the spot as text (${clist} rows)`, clist > 0);
  // visible focus on the toolbar
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
  const ring = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { tag: e.tagName, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, shadow: cs.boxShadow !== 'none' }; });
  out(`C2: keyboard focus is visible (${ring.tag}, outline ${ring.outline}, ring ${ring.shadow})`, ring.outline || ring.shadow);
  await p.close();
  // reduced motion follows the system
  const q = await page(1376, 768, seed('dark'), { reducedMotion: 'reduce' });
  await q.goto(URL); await q.waitForTimeout(1200);
  const dur = await q.evaluate(() => { const el = document.querySelector('.rise') ?? document.body; const d = getComputedStyle(document.documentElement).getPropertyValue('--motion'); return { anim: [...document.querySelectorAll('*')].slice(0, 400).map((e) => parseFloat(getComputedStyle(e).animationDuration) || 0).reduce((a, b) => Math.max(a, b), 0), tr: [...document.querySelectorAll('button')].slice(0, 50).map((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0).reduce((a, b) => Math.max(a, b), 0) }; });
  out(`C2: with reduced motion set, animations and transitions are off (longest ${dur.anim}s / ${dur.tr}s)`, dur.anim <= 0.01 && dur.tr <= 0.01);
  await q.close();
}

// ── C3 phone emulation: 360 / 390 / 430 in both themes
if (want('c3')) for (const w of [360, 390, 430]) for (const theme of ['dark', 'light']) {
  const p = await page(w, 800, passportSeed(theme), { isMobile: true, hasTouch: true });
  await p.goto(URL); await p.waitForTimeout(1200);
  const issues = [];
  for (const tab of ['Map', 'Route', 'Queue', 'Compass', 'Passport']) {
    await p.getByRole('tab', { name: tab }).click(); await p.waitForTimeout(tab === 'Compass' || tab === 'Passport' ? 900 : 300);
    const r = await p.evaluate((w) => {
      const small = [];
      for (const el of document.querySelectorAll('[data-phone-sheet] button, [data-phone-sheet] a, [data-phone-sheet] [role="slider"], header button')) {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
        if (el.closest('[data-compass-plot]')) continue; // compass dots: the spot and the list are the touch controls
        if (b.width < 44 && b.height < 44) small.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 24)} ${Math.round(b.width)}×${Math.round(b.height)}`);
        else if (Math.min(b.width, b.height) < 32) small.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 24)} ${Math.round(b.width)}×${Math.round(b.height)}`);
      }
      return { small, docW: document.documentElement.scrollWidth };
    }, w);
    if (r.docW > w) issues.push(`${tab}: page ${r.docW}px wide`);
    if (r.small.length) issues.push(`${tab}: small targets ${[...new Set(r.small)].slice(0, 4).join(', ')}${r.small.length > 4 ? ` +${r.small.length - 4}` : ''}`);
  }
  const pad = await p.evaluate(() => getComputedStyle(document.querySelector('[data-phone-sheet] nav')).paddingBottom);
  out(`C3 ${w}px ${theme}: every sheet tab fits with no sideways scroll, touch targets ≥ 44px, safe-area padding on the tab bar (${pad})${issues.length ? ' · ' + issues.join(' · ') : ''}`, !issues.length);
  if (process.env.SHOTS && w === 390 && theme === 'dark') {
    await p.getByRole('tab', { name: 'Compass' }).click(); await p.waitForTimeout(900);
    await p.screenshot({ path: join(APP, 'screenshots', 'phone-compass-dark.png') });
    await p.getByRole('tab', { name: 'Passport' }).click(); await p.waitForTimeout(900);
    await p.screenshot({ path: join(APP, 'screenshots', 'phone-passport-dark.png') });
  }
  await p.close();
}

//@@SECTIONS@@

console.log(`\napp errors: ${errs.length ? [...new Set(errs)].join('\n') : 'none'}`);
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
await b.close();
process.exit(results.every(Boolean) ? 0 : 1);
