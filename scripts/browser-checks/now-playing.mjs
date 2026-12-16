// Now playing on the map: the playing artist lights up wherever the music started, follows track changes,
// stops pulsing when paused, coexists with a selection, can be found when off-screen, and shows in Compass and Grid.
// Needs the dev server on :5179 and ATLAS_APP=<app folder>. Screenshots → app/screenshots/now-playing-*.png
import { chromium } from 'playwright';
import { join } from 'node:path';

const APP = process.env.ATLAS_APP;
const URL = 'http://localhost:5179/';
const SHOTS = join(APP, 'screenshots');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];
const errs = [];
const out = (k, v, extra = '') => { results.push(v); console.log(`${v ? 'PASS' : 'FAIL'}  ${k}${extra ? ' · ' + extra : ''}`); };
const seed = (theme, extra = {}) => ({ version: 3, welcomed: true, favorites: [], favoriteTracks: [], heard: [], savedRoutes: [], customArtists: [], customBridges: [], theme, view: 'map', history: [], ...extra });
async function page(w, h, state, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/youtube|google|ERR_FAILED|doubleclick|ytimg/i.test(m.text() + m.location().url) && errs.push(m.text()));
  if (state) await p.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('music-atlas:v1', JSON.stringify(s)); } }, state);
  return p;
}
const waitFor = async (p, fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const playingId = (p) => p.evaluate(() => window.__atlasPlayer.state.current?.artistId ?? null);
/** Which map nodes carry the now-playing state, how they look, and whether the mark is complete. */
const mapMark = (p) => p.evaluate(() => [...document.querySelectorAll('.react-flow__node')].flatMap((n) => {
  const m = n.querySelector('[data-now-playing]');
  if (!m) return [];
  return [{
    id: n.dataset.id, state: m.dataset.nowPlaying, look: m.dataset.look ?? 'full',
    ring: !!n.querySelector('[data-np-ring]'), pulse: !!n.querySelector('[data-np-pulse]'),
    label: n.querySelector('[data-np-label]')?.textContent ?? '', aria: n.getAttribute('aria-label') ?? '',
  }];
}));
const toMap = async (p) => { await p.getByRole('button', { name: /^Mindmap/ }).click(); await p.waitForTimeout(700); };
/** After starting a track: exactly the playing artist is marked on the map, with ring, pulse, tag and aria text. */
async function expectMarked(p, tag, extraOk = () => true) {
  await waitFor(p, () => window.__atlasPlayer.state.current && window.__atlasPlayer.state.playing, null, 15000);
  await p.waitForTimeout(500);
  const id = await playingId(p);
  const m = await mapMark(p);
  const ok = m.length === 1 && m[0].id === id && m[0].state === 'playing' && m[0].ring && m[0].pulse && !!m[0].label && /now playing/.test(m[0].aria);
  out(`${tag}: ${id} is lit (${m.map((x) => `${x.id}/${x.state}/${x.look}${x.ring ? '/ring' : ''}${x.pulse ? '/pulse' : ''} "${x.label}"`).join(', ') || 'nothing'})`, ok && extraOk(m[0]));
  return { id, m: m[0] };
}

for (const theme of ['dark', 'light']) {
  const T = `${theme} 1376×768`;
  // 1 from an artist card, at overview: a big dot with the name tag; the territory lifts
  {
    const p = await page(1376, 768, seed(theme));
    await p.goto(URL); await p.waitForTimeout(1500);
    out(`${T}: nothing playing, nothing lit`, (await mapMark(p)).length === 0 && !(await p.locator('[data-cluster-label][data-now-playing]').count()));
    await p.locator('.react-flow__node[data-id="laufey"]').dispatchEvent('click'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: /^Play / }).first().click();
    await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
    await expectMarked(p, `${T} card play, overview`, (m) => m.look === 'dot' && m.label.includes('Laufey'));
    const terr = await p.locator('[data-cluster-label][data-now-playing]').getAttribute('data-cluster-label').catch(() => null);
    out(`${T}: its territory is lifted (${terr})`, terr === 'jazz-bossa');
    // the pulse is compositor-only: its animation touches transform and opacity, nothing else
    const props = await p.evaluate(() => { const e = document.querySelector('[data-np-pulse]'); return e ? [...new Set(e.getAnimations().flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((x) => !['offset', 'easing', 'composite', 'computedOffset'].includes(x)))))] : []; });
    out(`${T}: the pulse animates only ${props.join(', ')}`, props.length > 0 && props.every((x) => x === 'transform' || x === 'opacity'));
    await p.screenshot({ path: join(SHOTS, `now-playing-overview-${theme}.png`) });

    // 2 change track (Next) → the mark moves with playback
    const before = await playingId(p);
    await p.getByRole('button', { name: 'Next' }).first().click(); await p.waitForTimeout(400);
    const sameArtist = (await playingId(p)) === before; // Next stays with Laufey's next track: still lit
    await expectMarked(p, `${T} Next track (${sameArtist ? 'same artist' : 'moved'})`);

    // 3 pause: stays lit, no pulse
    await p.getByRole('button', { name: 'Pause' }).first().click(); await p.waitForTimeout(600);
    const pm = await mapMark(p);
    out(`${T}: paused → still lit, pulse stopped (${pm.map((x) => `${x.id}/${x.state}/pulse:${x.pulse}`).join(', ')})`, pm.length === 1 && pm[0].state === 'paused' && pm[0].ring && !pm[0].pulse);
    await p.getByRole('button', { name: 'Play', exact: true }).first().click(); await p.waitForTimeout(800);

    // 4 select a different artist: selection and now playing coexist on two nodes; then on the same node
    await p.locator('.react-flow__node[data-id="norah-jones"]').dispatchEvent('click'); await p.waitForTimeout(900);
    const both = await mapMark(p);
    const card = await p.locator('[data-card] h2, [data-card] h1').first().innerText().catch(() => '');
    out(`${T}: selecting Norah Jones keeps Laufey lit (${both.map((x) => x.id).join(', ')}; card "${card}")`, both.length === 1 && both[0].id === 'laufey' && /Norah/.test(card));
    await p.locator('.react-flow__node[data-id="laufey"]').dispatchEvent('click'); await p.waitForTimeout(900);
    const same = await mapMark(p);
    out(`${T}: selecting the playing artist shows both states on one node (${same.map((x) => `${x.id}/${x.look}/ring:${x.ring}`).join(', ')})`, same.length === 1 && same[0].id === 'laufey' && same[0].ring);
    await p.screenshot({ path: join(SHOTS, `now-playing-zoomed-${theme}.png`) });
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);

    // 5 find it: pan it off-screen → pointer chip; clicking brings it into view, zoomed in (full node)
    await p.getByRole('button', { name: 'Fit whole map' }).click(); await p.waitForTimeout(900);
    await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(-500, 650, { steps: 15 }); await p.mouse.up(); await p.waitForTimeout(500);
    const chip = await p.locator('[data-now-playing-pointer]').innerText().catch(() => '');
    await p.locator('[data-now-playing-pointer]').click().catch(() => {});
    await p.waitForTimeout(1200);
    const inView = await p.evaluate(() => { const n = document.querySelector('.react-flow__node[data-id="laufey"]'); const r = n.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight; });
    const zm = await mapMark(p);
    out(`${T}: off-screen → chip "${chip.replace(/\s+/g, ' ')}"; click brings it into view zoomed in (${zm.map((x) => `${x.look}/ring:${x.ring}`).join(', ')}), chip gone`, /Now playing: Laufey/.test(chip) && inView && zm[0]?.look === 'full' && zm[0]?.ring && !(await p.locator('[data-now-playing-pointer]').count()));
    await p.close();
  }

  // 6 other entry points: dock home base, a genre mix (non-artist home base), For you, Grid, Compass, route, radio
  {
    const p = await page(1376, 768, seed(theme, { favorites: ['khruangbin'], heard: ['khruangbin'] }));
    await p.goto(URL); await p.waitForTimeout(1500);
    await p.locator('[aria-label="Play a home base"] button', { hasText: 'Nujabes' }).click();
    await expectMarked(p, `${T} dock home base`, (m) => m.id === 'nujabes');
    // For you: the passport list (the dock shows the picks only while nothing plays)
    await p.getByRole('button', { name: /^Passport/ }).click(); await p.locator('[data-passport]').waitFor();
    const pick = await p.locator('[data-passport] [data-for-you] li[data-pick]').first().getAttribute('data-pick');
    await p.locator('[data-passport] [data-for-you] li[data-pick]').first().getByRole('button', { name: /^Play / }).first().click();
    await toMap(p);
    await expectMarked(p, `${T} For you pick`, (m) => m.id === pick);
    // Grid
    await p.getByRole('button', { name: /^Grid/ }).click(); await p.waitForTimeout(600);
    await p.getByRole('button', { name: /^Play .* by Lamp$/ }).first().click();
    await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === 'lamp', null, 10000);
    const gridCard = await p.locator('[data-grid] article[data-now-playing]').count();
    const gridName = await p.locator('[data-grid] article[data-now-playing] h3').innerText().catch(() => '');
    out(`${T}: Grid marks the playing card (${gridCard} card, "${gridName}")`, gridCard === 1 && gridName === 'Lamp');
    await p.screenshot({ path: join(SHOTS, `now-playing-grid-${theme}.png`) });
    await toMap(p);
    await expectMarked(p, `${T} Grid play`, (m) => m.id === 'lamp');
    // Compass
    await p.getByRole('button', { name: /^Compass/ }).click(); await p.locator('[data-spot]').waitFor();
    const cdot = await p.locator('[data-compass-now]').getAttribute('data-compass-now').catch(() => null);
    out(`${T}: Compass marks the playing dot (${cdot})`, cdot === 'lamp');
    await p.getByRole('button', { name: /^Play .* by / }).first().click();
    await p.waitForTimeout(1500);
    const cid = await playingId(p);
    const cdot2 = await p.locator('[data-compass-now]').getAttribute('data-compass-now').catch(() => null);
    out(`${T}: playing from the Compass list moves its mark (${cdot2} = ${cid})`, cdot2 === cid);
    await p.screenshot({ path: join(SHOTS, `now-playing-compass-${theme}.png`) });
    await toMap(p);
    await expectMarked(p, `${T} Compass play`, (m) => m.id === cid);
    // genre mix home base
    await p.getByRole('button', { name: 'Pause' }).first().click(); await p.waitForTimeout(300);
    await p.locator('.react-flow__node[data-id="90s-pop"]').dispatchEvent('click'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: /^Play / }).first().click(); await p.keyboard.press('Escape');
    await expectMarked(p, `${T} genre mix "90s Pop"`, (m) => m.id === '90s-pop');
    await p.close();
  }
  {
    // route: Play route, then the next stop → the mark follows the steps
    const p = await page(1376, 768, seed(theme));
    await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Np'); await p.waitForTimeout(1500);
    await p.getByRole('button', { name: 'Play route' }).click();
    await expectMarked(p, `${T} route stop 1`, (m) => m.id === 'norah-jones');
    await p.evaluate(() => { const s = window.__atlasPlayer.state; const i = s.queue.findIndex((q) => q.artistId === 'laufey'); window.__atlasPlayer.playQueue(s.queue, i, { route: true }); });
    await expectMarked(p, `${T} route stop 2`, (m) => m.id === 'laufey');
    await p.close();
  }
  {
    // radio: start, skip → moves
    const p = await page(1376, 768, seed(theme));
    await p.goto(URL); await p.waitForTimeout(1500);
    await p.locator('.react-flow__node[data-id="khruangbin"]').dispatchEvent('click'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: /Start radio from Khruangbin/ }).first().click();
    await p.keyboard.press('Escape');
    await expectMarked(p, `${T} radio start`, (m) => m.id === 'khruangbin');
    const next = await p.evaluate(() => document.querySelector('[data-up-next]')?.dataset.upNext);
    await p.getByRole('button', { name: 'Skip to the next artist' }).first().click();
    await waitFor(p, (id) => window.__atlasPlayer.state.current?.artistId === id, next, 8000);
    await expectMarked(p, `${T} radio skip`, (m) => m.id === next);
    await p.close();
  }
  {
    // phone 390: the mark shows on the map behind the sheet
    const ctx = { isMobile: true, hasTouch: true };
    const p = await page(390, 844, seed(theme), ctx);
    await p.goto(URL); await p.waitForTimeout(1500);
    await p.locator('[aria-label="Play a home base"] button').first().click();
    await waitFor(p, () => window.__atlasPlayer.state.current, null, 10000);
    await p.getByRole('tab', { name: 'Map' }).click().catch(() => {});
    await p.waitForTimeout(800);
    const id = await playingId(p);
    const m = await mapMark(p);
    out(`${theme} 390: ${id} lit on the phone map (${m.map((x) => `${x.id}/${x.state}`).join(', ')})`, m.length === 1 && m[0].id === id);
    await p.screenshot({ path: join(SHOTS, `now-playing-phone-${theme}.png`) });
    await p.close();
  }
}

// reduced motion: static ring and glow, no pulse
{
  const p = await page(1376, 768, seed('dark'), { reducedMotion: 'reduce' });
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.locator('[aria-label="Play a home base"] button').first().click();
  await waitFor(p, () => window.__atlasPlayer.state.current && window.__atlasPlayer.state.playing, null, 15000);
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const e = document.querySelector('[data-np-pulse]'); const ring = document.querySelector('[data-np-ring]'); return { pulseShown: !!e && getComputedStyle(e).display !== 'none', ring: !!ring && getComputedStyle(ring).display !== 'none' }; });
  out(`reduced motion: ring shown (${r.ring}), pulse hidden (${!r.pulseShown})`, r.ring && !r.pulseShown);
  await p.close();
}

await b.close();
console.log(`\napp errors: ${errs.length ? [...new Set(errs)].join('\n') : 'none'}`);
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) && !errs.length ? 0 : 1);
