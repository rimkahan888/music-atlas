import { chromium } from 'playwright';
const b = await chromium.launch();
const errs = [];
async function overlaps(p) {
  return p.evaluate(() => {
    const els = [...document.querySelectorAll('.react-flow__node [data-label], .react-flow__node')];
    const nodes = [...document.querySelectorAll('.react-flow__node')];
    const boxes = [];
    for (const n of nodes) {
      // every text-bearing element inside the node
      const r = [...n.querySelectorAll('span,div')].filter(e => e.children.length === 0 && e.textContent.trim().length > 1).map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
      for (const x of r) boxes.push({ id: n.dataset.id, x });
    }
    const labels = [...document.querySelectorAll('[data-cluster-label]')].map(e => ({ id: 'cluster:' + e.textContent, x: e.getBoundingClientRect() }));
    const all = boxes.concat(labels);
    const hit = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], c = all[j];
      if (a.id === c.id) continue;
      const ox = Math.min(a.x.right, c.x.right) - Math.max(a.x.left, c.x.left);
      const oy = Math.min(a.x.bottom, c.x.bottom) - Math.max(a.x.top, c.x.top);
      if (ox > 2 && oy > 2) hit.push(`${a.id} × ${c.id}`);
    }
    return { count: all.length, clusterLabels: labels.length, hit: [...new Set(hit)] };
  });
}
for (const theme of ['dark', 'light']) {
  for (const [w, h] of [[1376, 768], [1024, 768], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript((t) => { if (!localStorage.getItem('music-atlas:v1')) localStorage.setItem('music-atlas:v1', JSON.stringify({ version: 1, theme: t, favorites: [], heard: [], favoriteTracks: [], savedRoutes: [], customArtists: [], customBridges: [] })); }, theme);
    await p.goto('http://localhost:5179/'); await p.waitForTimeout(1500);
    const docW = await p.evaluate(() => document.documentElement.scrollWidth);
    const o = await overlaps(p);
    console.log(`${theme} ${w}: initial view, ${o.count} label boxes, overlaps: ${o.hit.length ? o.hit.join('; ') : 'none'}, horizontal overflow: ${docW > w}`);
    await p.screenshot({ path: `w-${theme}-${w}.png` });
    if (w === 1376) {
      // zoom fully out
      // zoom in to max first, then step out to min, checking overlaps at every step
      for (let i = 0; i < 10; i++) { await p.getByRole('button', { name: 'Zoom in' }).click().catch(() => {}); await p.waitForTimeout(350); }
      await p.waitForTimeout(500);
      const zoomOf = () => p.evaluate(() => Number(/scale\(([\d.]+)\)/.exec(document.querySelector('.react-flow__viewport').style.transform)?.[1]));
      const seen = [];
      for (let i = 0; i < 18; i++) {
        const z = await zoomOf();
        const o = await overlaps(p);
        seen.push(`${z.toFixed(2)}:${o.count}${o.hit.length ? '!' + o.hit.join('|') : ''}`);
        await p.getByRole('button', { name: 'Zoom out' }).click().catch(() => {});
        await p.waitForTimeout(400);
      }
      const bad = seen.filter((x) => x.includes('!'));
      console.log(`${theme} zoom sweep (zoom:labelBoxes) ${seen.join(' ')}\n  overlaps: ${bad.length ? bad.join(' ; ') : 'none'}`);
      await p.screenshot({ path: `zoomout-${theme}.png` });
    }
    if (w !== 1376) {
      // open an artist + play to check drawer/dock on narrow
      await p.locator('.react-flow__node[data-id="laufey"]').click({ force: true });
      await p.waitForTimeout(600);
      await p.locator('aside button[aria-label^="Play "], [data-phone-sheet] [data-track-row] button[aria-label^="Play "]').first().click().catch(e => console.log('no play btn', e.message.split('\n')[0]));
      await p.waitForTimeout(5000);
      await p.screenshot({ path: `w-${theme}-${w}-open.png` });
      await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      await p.screenshot({ path: `w-${theme}-${w}-closed.png` });
      console.log('  playing:', await p.evaluate(() => window.__atlasPlayer?.state.playing));
    }
    await p.close();
  }
}
console.log('app errors:', errs.filter(e => !/youtube|google|ERR_FAILED/i.test(e)));
await b.close();
