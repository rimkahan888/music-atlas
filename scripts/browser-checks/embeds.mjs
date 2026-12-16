import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../../src/data/tracks.generated.json', import.meta.url), 'utf8'));
const ids = [];
for (const [node, list] of Object.entries(data.tracks ?? data)) for (const t of list) ids.push({ node, id: t.youtubeId, title: t.title });
console.log('ids', ids.length);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
await p.goto('http://localhost:5179/');
await p.evaluate(() => new Promise((res) => { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; window.onYouTubeIframeAPIReady = res; document.head.appendChild(s); }));
const results = await p.evaluate(async (ids) => {
  const one = (id) => new Promise((res) => {
    const d = document.createElement('div'); document.body.appendChild(d);
    let done = false;
    const fin = (r) => { if (done) return; done = true; try { pl.destroy(); } catch {} res(r); };
    const pl = new YT.Player(d, { width: 200, height: 200, videoId: id, playerVars: { autoplay: 1, mute: 1, playsinline: 1 },
      events: { onReady: (e) => { e.target.mute(); e.target.playVideo(); }, onStateChange: (e) => { if (e.data === 1) fin('PLAYING'); }, onError: (e) => fin('ERROR ' + e.data) } });
    setTimeout(() => fin('TIMEOUT'), 20000);
  });
  const out = {}; let i = 0;
  const worker = async () => { while (i < ids.length) { const x = ids[i++]; out[x.id] = await one(x.id); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}, ids);
let ok = 0;
for (const x of ids) { const r = results[x.id]; if (r === 'PLAYING') ok++; else console.log('NOT PLAYING', x.node, x.id, x.title, r); }
console.log(`embed spot-play: ${ok}/${ids.length} reached PLAYING`);
await b.close();
