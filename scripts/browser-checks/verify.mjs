import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const out = (k, v) => console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1376, height: 768 }, acceptDownloads: true });
const p = await ctx.newPage();
const logs = [];
p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`${m.type()}: ${m.text()} @ ${m.location().url}`));
p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
const st = () => p.evaluate(() => { const a = window.__atlasPlayer; return { title: a.state.current?.track.title, artist: a.state.current?.artistId, step: a.state.current?.routeStep, playing: a.state.playing, err: a.state.error, t: a.yt?.getCurrentTime?.() ?? 0, dur: a.yt?.getDuration?.() ?? 0, idx: a.state.index, qlen: a.state.queue.length }; });
const iframe = () => p.evaluate(() => { const f = document.querySelector('.player-surface iframe'); if (!f) return null; f.dataset.mark ??= String(Math.random()); return f.dataset.mark + '|' + f.src.split('?')[0]; });
await p.goto('http://localhost:5179/');
// a cleared browser would show the welcome (tested in round3.mjs); start this run as a returning visitor
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('music-atlas:v1', JSON.stringify({ version: 3, welcomed: true })); });
await p.reload();
await p.waitForTimeout(1000);

// 1. play a track
await p.locator('.react-flow__node[data-id="khruangbin"]').dispatchEvent('click'); // the random route can leave it under the panel
await p.locator('aside button[aria-label^="Play "]').first().click();
await p.waitForTimeout(6000);
let s1 = await st(); const f1 = await iframe();
out(`track plays in dock (${s1.title}, t=${s1.t.toFixed(1)}s)`, s1.playing && s1.t > 1);
// 2. theme toggle + view toggle while playing
await p.getByRole('button', { name: 'Light theme' }).click();
await p.waitForTimeout(1500);
await p.getByRole('button', { name: 'Grid' }).click();
await p.waitForTimeout(1500);
await p.getByRole('button', { name: 'Switch to dark theme' }).click();
await p.waitForTimeout(1000);
await p.getByRole('button', { name: 'Mindmap' }).click();
await p.waitForTimeout(1500);
let s2 = await st(); const f2 = await iframe();
out(`same iframe element after theme+view toggles (${f1 === f2})`, f1 === f2);
out(`playback continued, not restarted (t ${s1.t.toFixed(1)} → ${s2.t.toFixed(1)})`, s2.playing && s2.t > s1.t + 3 && s2.title === s1.title);

// 3. routes at each wander, lengths 3 and 6, via UI
const edgeSet = await p.evaluate(() => 0);
await p.getByRole('button', { name: 'Take a Detour panel' }).click();
const col = p.locator('[data-left-column]');
const edit = async () => { if (await col.getByRole('button', { name: 'Edit', exact: true }).count()) await col.getByRole('button', { name: 'Edit', exact: true }).click(); };
for (const w of ['Close', 'Balanced', 'Wild Detour']) {
  for (const len of [3, 6]) {
    await edit();
    await col.locator('button', { hasText: w }).first().click();
    await p.locator('input[aria-label="Route length"]').fill(String(len));
    await col.locator('button', { hasText: /(Generate|New) detour/ }).first().click();
    await p.waitForTimeout(400);
    const n = await p.locator('ol[aria-label="Route itinerary"] > li').count();
    const drawn = await p.locator('.react-flow__edge path.route-draw').count();
    out(`${w} length ${len}: ${n} stops, ${drawn} hops drawn`, n === len && drawn === len - 1);
  }
}
// 4. reroll differs
await edit();
await p.locator('input[aria-label="Route length"]').fill('4');
await col.locator('button', { hasText: /(Generate|New) detour/ }).first().click();
await p.waitForTimeout(300);
const names = () => p.locator('ol[aria-label="Route itinerary"] > li').allInnerTexts();
const r1 = (await names()).join('|');
await p.getByRole('button', { name: 'Reroll route' }).click();
await p.waitForTimeout(300);
const r2 = (await names()).join('|');
out('reroll gives a different route', r1 !== r2);
// 5. play full route; seek near the end of each stop and wait for the natural ENDED advance
await p.getByRole('button', { name: 'Play route' }).click();
// Headless Chrome sometimes answers a seek near the end with YouTube error 5; since round 3 (C1) the stop then
// falls back to the artist's next track before moving on. So: keep ending tracks until the last stop plays.
const steps = [];
let last = -1;
for (let round = 0; round < 10; round++) {
  let s;
  for (let k = 0; k < 60; k++) { s = await st(); if (s.playing && s.dur > 0 && s.t > 0.5) break; await p.waitForTimeout(500); }
  if (s.step !== last) steps.push(`${s.step}:${s.title}${s.playing ? '' : '(not playing)'}`);
  else steps[steps.length - 1] += ` → fallback "${s.title}"`;
  last = s.step;
  if (s.step === 3) break;
  const before = `${s.step}|${s.title}`;
  await p.evaluate(() => { const y = window.__atlasPlayer.yt; y.seekTo(y.getDuration() - 8, true); });
  let via = 'timeout';
  for (let k = 0; k < 60; k++) { const n = await st(); if (n.err !== null) via = `error ${n.err}`; if (`${n.step}|${n.title}` !== before) { if (via === 'timeout') via = 'ended'; break; } await p.waitForTimeout(500); }
  steps[steps.length - 1] += ` →${via}`;
}
const stepper = await p.locator('ol[aria-label="Route progress"] [aria-current="step"]').innerText();
out(`play full route advanced through all stops in order [${steps.join(', ')}], stepper at ${stepper}`, steps.length === 4 && steps.every((x, i) => x.startsWith(`${i}:`)) && stepper === '4');
// 5b. error fallback: route mode skips on its own, single-track mode shows the note and recovers
await p.getByRole('button', { name: /Play stop 1/ }).click();
for (let k = 0; k < 40; k++) { const s = await st(); if (s.step === 0 && s.playing) break; await p.waitForTimeout(500); }
const tErr = Date.now();
const before5b = await st();
await p.evaluate(() => window.__atlasPlayer.yt.loadVideoById('xxxxxxxxxxx'));
// since round 3 (C1) a stop whose track fails first tries that artist's next track, then moves on
let recovered = null, recoveredTo = '', sawErr = false;
for (let k = 0; k < 40; k++) {
  const s = await st();
  if (s.err !== null) sawErr = true;
  if (sawErr && s.err === null && s.playing && (s.step === 1 || (s.step === 0 && s.title !== before5b.title))) { recovered = Date.now() - tErr; recoveredTo = s.step === 0 ? `stop 1's next track "${s.title}"` : 'stop 2'; break; }
  await p.waitForTimeout(250);
}
const noteSeen = sawErr;
out(`route mode: forced embed error shows a note, then recovers on its own to ${recoveredTo || 'nothing'} (${recovered === null ? 'no recovery' : (recovered / 1000).toFixed(1) + 's'})`, noteSeen && recovered !== null && recovered < 8000);
await p.locator('.react-flow__node[data-id="khruangbin"]').dispatchEvent('click'); // the random route can leave it under the panel
await p.locator('aside button[aria-label^="Play "]').first().click();
for (let k = 0; k < 40; k++) { const s = await st(); if (s.playing) break; await p.waitForTimeout(500); }
const singleBefore = await st();
await p.evaluate(() => window.__atlasPlayer.yt.loadVideoById('xxxxxxxxxxx'));
// since round 3 (C1) a broken track never stalls: the artist's next track plays, with a short note saying so
let moved = null, skipNote = '';
for (let k = 0; k < 40; k++) {
  const s = await st();
  skipNote ||= (await p.locator('[data-skip-note]').textContent().catch(() => '')) ?? '';
  if (s.playing && s.err === null && s.idx !== singleBefore.idx) { moved = s; break; }
  await p.waitForTimeout(250);
}
out(`single mode: a broken track moves on to the artist's next track (${moved ? moved.title : 'no'}) with a note ("${skipNote.trim().slice(0, 70)}")`, !!moved && skipNote.length > 0);
// pick another track by hand (a "Play …" button; the playing one reads "Pause")
const target = await p.locator('aside button[aria-label^="Play "]').last().getAttribute('aria-label');
await p.locator('aside button[aria-label^="Play "]').last().click();
let rec = false;
for (let k = 0; k < 40; k++) { const s = await st(); if (s.playing && s.err === null && target.includes(s.title)) { rec = true; break; } await p.waitForTimeout(500); }
out('single mode: picking another track by hand plays it', rec);
await p.keyboard.press('Escape');

// 6. save route, favourite, heard, custom artist
await p.getByRole('button', { name: 'Save route' }).click();
await p.locator('.react-flow__node[data-id="cero"]').dispatchEvent('click');
await p.locator('aside').getByRole('button', { name: 'Favourite cero' }).click();
await p.locator('aside').getByRole('button', { name: 'Mark as heard' }).click();
await p.locator('aside [data-track-row]').first().hover();
await p.locator('aside').getByRole('button', { name: 'Favourite track' }).first().click();
await p.getByRole('button', { name: /^More/ }).click();
await p.getByRole('menuitem', { name: 'Add artist' }).click();
await p.locator('#aa-name').fill('Test Custom Artist');
await p.getByLabel('Track 1 YouTube link').fill('https://www.youtube.com/watch?v=VArOUfVOjqI');
await p.getByLabel('Check track 1').click();
await p.waitForTimeout(2500);
await p.getByLabel('Track 1 title').fill('Custom track');
await p.getByLabel('Bridge 1 artist').selectOption('laufey');
await p.getByLabel('Bridge 1 reason').fill('Test bridge reason');
await p.getByRole('button', { name: 'Add to atlas' }).click();
await p.waitForTimeout(800);
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
await p.reload();
await p.waitForTimeout(1500);
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
const customNode = await p.locator('.react-flow__node[data-id^="custom-test-custom-artist"]').count();
out(`after reload: ${after.favorites.length} fav, ${after.favoriteTracks.length} fav track, ${after.heard.length} heard, ${after.savedRoutes.length} saved route, ${after.customArtists.length} custom artist (${customNode} node), ${after.customBridges.length} custom bridge`,
  after.favorites.includes('cero') && after.heard.includes('cero') && after.favoriteTracks.length === 1 && after.savedRoutes.length === 1 && after.customArtists.length === 1 && customNode === 1 && after.customBridges.length === 1);
// 7. export, clear, import
await p.getByRole('button', { name: /^More/ }).click();
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('menuitem', { name: /Export/ }).click()]);
const path = (await import('node:path')).join((await import('node:os')).tmpdir(), 'music-atlas-export.json');
await dl.saveAs(path);
// a cleared browser would show the welcome (tested in round3.mjs); start this run as a returning visitor
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('music-atlas:v1', JSON.stringify({ version: 3, welcomed: true })); });
await p.reload(); await p.waitForTimeout(1000);
const cleared = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
await p.getByRole('button', { name: /^More/ }).click();
const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('menuitem', { name: /Import/ }).click()]);
await fc.setFiles(path);
await p.getByRole('button', { name: 'Merge' }).click();
await p.waitForTimeout(500);
const imported = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
const pick = (x) => JSON.stringify([x.favorites, x.heard, x.favoriteTracks, x.savedRoutes.map((r) => [r.name, r.nodeIds]), x.customArtists.map((a) => a.id), x.customBridges.map((b) => b.id), x.history.map((h) => h.trackId)]);
const same = pick(imported) === pick(before);
out(`export → clear (${cleared.favorites.length} fav left) → import (Merge) restores everything incl. ${imported.history.length} recently played (${readFileSync(path, 'utf8').length} bytes)`, same && cleared.favorites.length === 0 && imported.history.length > 0);
// 7b. Replace mode
await p.getByRole('button', { name: /^More/ }).click();
const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('menuitem', { name: /Import/ }).click()]);
await fc2.setFiles(path);
await p.getByRole('button', { name: 'Replace mine' }).click();
await p.waitForTimeout(500);
const replaced = await p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1')));
out('import (Replace mine) restores the same data', pick(replaced) === pick(before) && replaced.version === 3);
// 8. filters: unexplored + search + grid
await p.getByRole('button', { name: 'Grid' }).click();
await p.locator('input[type=search]').fill('jazzhop');
await p.waitForTimeout(300);
const cards = await p.locator('article').count();
await p.locator('input[type=search]').fill('');
await p.getByRole('button', { name: 'Filters' }).click();
await p.getByLabel('Unexplored only').check();
const cardsUnexp = await p.locator('article').count();
await p.getByLabel('Unexplored only').uncheck();
await p.keyboard.press('Escape');
const all = await p.locator('article').count();
out(`grid filters: search "jazzhop" → ${cards} cards, unexplored only → ${cardsUnexp} of ${all}`, cards >= 2 && cards < all && cardsUnexp < all);
await p.getByRole('button', { name: 'Mindmap' }).click();
console.log('\nconsole warnings/errors:\n' + (logs.join('\n') || 'none'));
await b.close();
