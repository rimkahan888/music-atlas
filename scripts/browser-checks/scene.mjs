import { chromium } from 'playwright';
const [,, out, theme, routeCsv, open, w = '1376', h = '768'] = process.argv;
const ids = routeCsv.split(',');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`${m.type()}: ${m.text()}`));
p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await p.addInitScript(([t, ids]) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  const edges = [];
  localStorage.setItem('music-atlas:v1', JSON.stringify({ version: 1, favorites: [], favoriteTracks: [], heard: [], customArtists: [], customBridges: [], theme: t, view: 'map',
    savedRoutes: [{ id: 'ref-route', name: 'ref', nodeIds: ids, edges, createdAt: 1 }] }));
}, [theme, ids]);
await p.goto('http://localhost:5179/');
await p.waitForTimeout(1200);
// load the saved route through the UI, which rebuilds the edges from the graph
await p.evaluate(() => 0);
await p.getByRole('button', { name: 'Open route panel' }).click();
await p.locator('section[aria-label="Take a Detour route planner"] ul button').first().click();
await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Collapse route panel' }).click();
await p.locator(`.react-flow__node[data-id="${open}"]`).click();
await p.waitForTimeout(500);
const firstTrack = p.locator('aside button[aria-label^="Play "]').first();
await firstTrack.click();
await p.waitForTimeout(6000);
await p.mouse.move(5, 400);
await p.waitForTimeout(1200);
await p.screenshot({ path: out });
const st = await p.evaluate(() => { const s = window.__atlasPlayer?.state; const yt = window.__atlasPlayer?.yt; return { cur: s?.current?.track?.title, playing: s?.playing, err: s?.error, t: yt?.getCurrentTime?.() }; });
console.log(JSON.stringify(st));
console.log(logs.join('\n') || 'no console errors');
await b.close();
