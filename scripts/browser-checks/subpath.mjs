// B4: the production build works from a sub-path. Build first, then:
//   python3 -m http.server 5195 --directory .   (from app/)   and   node scripts/browser-checks/subpath.mjs
import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1376, height: 768 } });
const p = await ctx.newPage();
const bad = [], errs = [];
p.on('response', (r) => { if (r.status() >= 400 && r.url().includes('5195')) bad.push(r.status() + ' ' + r.url()); });
p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(() => localStorage.setItem('music-atlas:v1', JSON.stringify({ version: 3, welcomed: true, theme: 'dark' })));
await p.goto('http://localhost:5195/dist/'); await p.waitForTimeout(2500);
const nodes = await p.locator('.react-flow__node').count();
await p.locator('.react-flow__node[data-id="khruangbin"]').click({ force: true }); await p.waitForTimeout(800);
const img = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.src.includes('portraits/')).map((i) => ({ src: i.src, ok: i.complete && i.naturalWidth > 0 })));
await p.getByRole('button', { name: /^Compass/ }).click(); await p.waitForTimeout(1200);
const dots = await p.locator('[data-compass-dot]').count();
await p.getByRole('button', { name: /^Passport/ }).click(); await p.waitForTimeout(1200);
const stamps = await p.locator('[data-stamp]').count();
const og = await p.evaluate(() => fetch(new URL(document.querySelector('meta[property="og:image"]').content, location.href)).then((r) => r.status));
console.log(JSON.stringify({ nodes, img: img.slice(0, 3), imgOk: img.length && img.every((i) => i.ok), dots, stamps, og, bad, errs }));
await b.close();
