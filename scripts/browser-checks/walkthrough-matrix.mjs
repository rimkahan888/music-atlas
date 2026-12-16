// Walk-through of every clean-up item as a user would drive it, in all four combinations:
// dark/light × desktop 1280×800 / phone 390×844. Needs the dev server on :5179 and ATLAS_APP=<app folder>.
// Screenshots → app/screenshots/walkthrough/matrix/<item>-<theme>-<desktop|phone>.png
//   node walkthrough-matrix.mjs [welcome|compass|radio|passport|foryou|share|sharelink|dead ...] [--only=dark-phone]
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APP = process.env.ATLAS_APP;
const URL = 'http://localhost:5179/';
const SHOTS = join(APP, 'screenshots', 'walkthrough', 'matrix');
mkdirSync(SHOTS, { recursive: true });
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const combo = args.find((a) => a.startsWith('--only='))?.slice(7);
const want = (k) => !only.length || only.includes(k);
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const results = [];
const errs = [];
const out = (k, v, extra = '') => { results.push(v); console.log(`${v ? 'PASS' : 'FAIL'}  ${k}${extra ? ' · ' + extra : ''}`); };
const seed = (theme, extra = {}) => ({ version: 3, welcomed: true, favorites: [], favoriteTracks: [], heard: [], savedRoutes: [], customArtists: [], customBridges: [], theme, view: 'map', history: [], ...extra });
const passportSeed = (theme) => seed(theme, {
  heard: ['getz-gilberto', 'tom-jobim', 'laufey', 'bruno-major', 'stacey-kent', 'melody-gardot', 'olivia-dean', 'chet-baker', 'samara-joy', 'khruangbin', 'cero', 'lamp'],
  favorites: ['laufey', 'khruangbin'], favoriteTracks: ['laufey--1'], walked: 2,
  savedRoutes: [{ id: 'r1', name: 'Rainy walk', nodeIds: ['norah-jones', 'laufey'], edges: [], createdAt: 1 }],
});
const COMBOS = [
  { theme: 'dark', phone: false }, { theme: 'light', phone: false },
  { theme: 'dark', phone: true }, { theme: 'light', phone: true },
].filter((c) => !combo || combo === `${c.theme}-${c.phone ? 'phone' : 'desktop'}`);
const tagOf = (c) => `${c.theme} ${c.phone ? '390' : '1280'}`;
async function page(c, state, opts = {}) {
  const ctx = await b.newContext({ ...(c.phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }), colorScheme: c.theme, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`${tagOf(c)}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/youtube|google|ERR_FAILED|doubleclick|ytimg/i.test(m.text() + m.location().url) && errs.push(`${tagOf(c)}: ${m.text()}`));
  if (state) await p.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('music-atlas:v1', JSON.stringify(s)); } }, state);
  return p;
}
const waitFor = async (p, fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('music-atlas:v1') || '{}'));
const shot = (p, item, c) => p.screenshot({ path: join(SHOTS, `${item}-${c.theme}-${c.phone ? 'phone' : 'desktop'}.png`) });
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const VIEW_SEL = { Compass: '[data-compass]', Passport: '[data-passport]' };
const view = async (p, c, name) => {
  for (let i = 0; i < 3; i++) {
    if (c.phone) {
      const tab = p.getByRole('tab', { name });
      // tapping the tab that is already open folds the sheet down, so only tap one that isn't
      if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
    }
    else await p.getByRole('button', { name: new RegExp('^' + name) }).first().click();
    await p.waitForTimeout(400);
    const sel = VIEW_SEL[name];
    if (!sel || await p.locator(sel).first().isVisible().catch(() => false)) return;
    await p.waitForTimeout(800);
  }
};
const openArtist = async (p, c, id) => {
  if (c.phone) await view(p, c, 'Map');
  await p.locator(`.react-flow__node[data-id="${id}"]`).dispatchEvent('click'); await p.waitForTimeout(700);
};
const cur = (p) => p.evaluate(() => window.__atlasPlayer.state.current?.artistId ?? null);
const safe = async (label, fn) => { try { await fn(); } catch (e) { out(`${label}: crashed · ${e.message.split('\n')[0].slice(0, 160)}`, false); } };

for (const c of COMBOS) {
  const T = tagOf(c);

  if (want('welcome')) await safe(`Welcome ${T}`, async () => {
    const p = await page(c, null);
    await p.goto(URL); await p.waitForTimeout(1200);
    const w = p.locator('[data-welcome]');
    const shown = await w.isVisible();
    await w.locator('input').fill('Lamp'); await p.waitForTimeout(200);
    await w.locator('[data-welcome-artist="lamp"]').click();
    await w.locator('input').fill('');
    await shot(p, '01-welcome', c);
    await w.locator('[data-welcome-next]').click(); await p.waitForTimeout(300);
    await w.locator('[data-welcome-start]').click();
    const played = await waitFor(p, () => window.__atlasPlayer?.state.current?.artistId === 'lamp', null, 10000);
    const s = await saved(p);
    out(`Welcome ${T}: shown in system ${c.theme}, Lamp picked → saved ${JSON.stringify(s.homeBases)}, "Start listening" plays Lamp, no sideways scroll`,
      shown && s.theme === c.theme && s.welcomed && s.homeBases?.[0] === 'lamp' && played && (await sideways(p)) <= (c.phone ? 390 : 1280));
    await p.close();
    const q = await page(c, null);
    await q.goto(URL); await q.waitForTimeout(1000);
    await q.locator('[data-welcome]').getByRole('button', { name: /curator/i }).click(); await q.waitForTimeout(200);
    await q.locator('[data-welcome-start]').click(); await q.waitForTimeout(800);
    const s2 = await saved(q);
    out(`Welcome ${T}: curator's picks finish (home bases ${JSON.stringify(s2.homeBases ?? null)}), welcome gone`, s2.welcomed && !(await q.locator('[data-welcome]').count()));
    await q.close();
  });

  if (want('compass')) await safe(`Compass ${T}`, async () => {
    const p = await page(c, seed(c.theme, { heard: ['bonobo', 'four-tet'] }));
    await p.goto(URL); await p.waitForTimeout(1200);
    await view(p, c, 'Compass'); await p.locator('[data-spot]').waitFor();
    const count = () => p.locator('[data-spot-counts]').innerText();
    const c0 = await count();
    const box = await p.locator('[data-spot]').boundingBox();
    const dx = c.phone ? 90 : 240, dy = c.phone ? -80 : 110;
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(300);
    const box2 = await p.locator('[data-spot]').boundingBox();
    const c1 = await count();
    const kb = await p.locator('[data-spot] [title="Drag to resize"]').boundingBox();
    await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await p.mouse.down();
    await p.mouse.move(kb.x + kb.width / 2 + (c.phone ? 30 : 60), kb.y + kb.height / 2 - (c.phone ? 30 : 0), { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
    const box3 = await p.locator('[data-spot]').boundingBox();
    out(`Compass ${T}: drag moves the spot (${Math.round(box.x)},${Math.round(box.y)}→${Math.round(box2.x)},${Math.round(box2.y)}; ${c0} → ${c1}), knob resizes (${Math.round(box2.width)}→${Math.round(box3.width)})`,
      Math.hypot(box2.x - box.x, box2.y - box.y) > 50 && c1 !== c0 && box3.width > box2.width + 15);
    await p.getByRole('button', { name: 'Cooking' }).click(); await p.waitForTimeout(300);
    const c3 = await count();
    await p.getByRole('button', { name: /Only new/ }).click();
    await waitFor(p, () => /\d+ not heard yet/.test(document.querySelector('[data-spot-panel]')?.innerText ?? ''), null, 4000);
    const onlyNew = await p.locator('[data-spot-panel]').innerText();
    await p.getByRole('button', { name: /Play this spot/ }).click();
    const radio = await waitFor(p, () => window.__atlasPlayer.state.current?.radio, null, 10000);
    const now = await cur(p);
    out(`Compass ${T}: preset Cooking (${c3}), Only new "${(onlyNew.match(/\d+ not heard yet/) ?? ['?'])[0]}", Play this spot → radio from ${now}, width ${await sideways(p)}`,
      /\d+ not heard yet/.test(onlyNew) && radio && !['bonobo', 'four-tet'].includes(now) && (await sideways(p)) <= (c.phone ? 390 : 1280));
    await p.waitForTimeout(1500);
    await shot(p, '02-compass', c);
    await p.close();
  });

  if (want('radio')) await safe(`Radio ${T}`, async () => {
    const p = await page(c, seed(c.theme));
    await p.goto(URL); await p.waitForTimeout(1200);
    await openArtist(p, c, 'khruangbin');
    await p.getByRole('button', { name: /Start radio from Khruangbin/ }).first().click();
    const started = await waitFor(p, () => window.__atlasPlayer.state.current?.radio && document.querySelectorAll('[data-up-next]').length >= 3, null, 10000);
    const next = await p.evaluate(() => document.querySelector('[data-up-next]')?.dataset.upNext);
    await p.getByRole('button', { name: 'Skip to the next artist' }).first().click();
    const skipped = await waitFor(p, (id) => window.__atlasPlayer.state.current?.artistId === id, next, 8000);
    const before = await p.evaluate(() => [...document.querySelectorAll('[data-up-next]')].map((e) => e.dataset.upNext));
    await p.locator(`[data-up-next="${before[0]}"] button`).first().click(); await p.waitForTimeout(250);
    const after = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-up-next]')].map((e) => e.dataset.upNext))]);
    out(`Radio ${T}: starts from Khruangbin (${started}), Skip plays ${next} (${skipped}), removing ${before[0]} refills Up next (${after.join(', ')})`, started && skipped && !after.includes(before[0]) && after.length === 3);
    await waitFor(p, () => window.__atlasPlayer.state.playing && (window.__atlasPlayer.yt?.getCurrentTime?.() ?? 0) > 1, null, 20000);
    await shot(p, '03-radio', c);
    await p.reload(); await p.waitForTimeout(1500);
    const back = await p.evaluate(() => ({ strip: !!document.querySelector('[data-radio-strip]'), playing: window.__atlasPlayer.state.playing }));
    await p.getByRole('button', { name: 'Resume radio' }).first().click();
    const resumed = await waitFor(p, () => window.__atlasPlayer.state.current?.radio && window.__atlasPlayer.state.playing, null, 15000);
    out(`Radio ${T}: after reload the strip is there and paused (${JSON.stringify(back)}), Resume plays (${resumed})`, back.strip && !back.playing && resumed);
    await p.close();
  });

  if (want('passport')) await safe(`Passport ${T}`, async () => {
    const p = await page(c, passportSeed(c.theme));
    await p.goto(URL); await p.waitForTimeout(1200);
    await view(p, c, 'Passport'); await p.locator('[data-passport]').waitFor();
    const before = await p.locator('[data-stamp="mpb"]').innerText();
    const local = await p.evaluate(() => [...document.querySelectorAll('[data-stamp][data-local]')].map((s) => s.dataset.stamp));
    if (!c.phone) await view(p, c, 'Mindmap');
    await openArtist(p, c, 'marcos-valle');
    await p.getByRole('button', { name: /^Play / }).first().click().catch(() => {});
    await waitFor(p, () => window.__atlasPlayer.state.current?.artistId === 'marcos-valle' && window.__atlasPlayer.state.playing, null, 15000);
    await p.waitForTimeout(1200);
    await view(p, c, 'Passport'); await p.locator('[data-passport]').waitFor(); await p.waitForTimeout(300);
    const after = await p.locator('[data-stamp="mpb"]').innerText();
    out(`Passport ${T}: MPB stamp ${before.split('\n')[0]} → ${after.split('\n')[0]} after hearing Marcos Valle; Local badge on ${local.join(', ')}`, before !== after && local.length === 1 && local[0] === 'jazz-bossa');
    await shot(p, '04-passport', c);
    await p.close();
  });

  if (want('foryou')) await safe(`For you ${T}`, async () => {
    const p = await page(c, passportSeed(c.theme));
    await p.goto(URL); await p.waitForTimeout(1200);
    const dockPicks = await p.locator('footer[aria-label="Player"] [data-pick]').count();
    await view(p, c, 'Passport'); await p.locator('[data-passport]').waitFor(); await p.waitForTimeout(300);
    const picks = await p.evaluate(() => [...document.querySelectorAll('[data-passport] [data-for-you] li[data-pick]')].map((li) => ({ id: li.dataset.pick, opens: li.hasAttribute('data-opens'), text: li.innerText.replace(/\s+/g, ' ') })));
    const favOk = picks.filter((x) => /Because you favourited/.test(x.text)).every((x) => /Laufey|Khruangbin/.test(x.text));
    const third = picks[2];
    const stampOfThird = third && await p.evaluate((txt) => {
      // a stamp's text is "<ring>\n<territory name>\n: n of m heard…"; the pick says "Opens a new territory: <name> …"
      const s = [...document.querySelectorAll('[data-stamp]')].find((e) => { const name = e.innerText.split('\n').map((l) => l.trim()).filter(Boolean)[1]; return !!name && txt.includes(`new territory: ${name}`); });
      return s ? s.innerText.replace(/\s+/g, ' ') : null;
    }, third.text);
    out(`For you ${T}: ${picks.length} picks, favourite reasons real (${favOk}), third opens a new territory (${third?.id}: ${stampOfThird}); ${c.phone ? 'phone: in the Passport tab' : `dock shows ${dockPicks}`}`,
      picks.length === 3 && favOk && third?.opens && !!stampOfThird && /–/.test(stampOfThird) && (c.phone || dockPicks === 3));
    await p.locator('[data-passport] [data-for-you]').first().scrollIntoViewIfNeeded();
    await shot(p, '05-for-you', c);
    await p.close();
  });

  if (want('share')) await safe(`Share ${T}`, async () => {
    const p = await page(c, passportSeed(c.theme), { acceptDownloads: true });
    await p.goto(URL); await p.waitForTimeout(1200);
    await view(p, c, 'Passport'); await p.locator('[data-passport]').waitFor();
    const [d1] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Passport image' }).click()]);
    const f1 = join(SHOTS, `06-share-${c.theme}-${c.phone ? 'phone' : 'desktop'}-` + d1.suggestedFilename()); await d1.saveAs(f1);
    await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Walk+through'); await p.waitForTimeout(1500);
    if (c.phone) await view(p, c, 'Route');
    const [d2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download route image' }).first().click()]);
    const f2 = join(SHOTS, `06-share-${c.theme}-${c.phone ? 'phone' : 'desktop'}-` + d2.suggestedFilename()); await d2.saveAs(f2);
    const dims = [];
    for (const f of [f1, f2]) {
      const v = await b.newPage(); await v.goto('file://' + f); await v.waitForTimeout(300);
      dims.push(await v.evaluate(() => { const i = document.querySelector('img'); return i ? `${i.naturalWidth}×${i.naturalHeight}` : 'none'; }) + ` ${Math.round(readFileSync(f).length / 1024)}kB`);
      await v.close();
    }
    out(`Share ${T}: passport and route images download and open (${dims.join(', ')})`, dims.every((d) => d.startsWith('1200×630')));
    await p.close();
  });

  if (want('sharelink')) await safe(`Share link ${T}`, async () => {
    const p = await page(c, seed(c.theme));
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
    await p.goto(URL); await p.waitForTimeout(1200);
    await p.getByRole('button', { name: c.phone ? 'Detour' : 'Take a Detour', exact: true }).first().click(); await p.waitForTimeout(1500);
    if (c.phone) await view(p, c, 'Route');
    await p.getByRole('button', { name: 'Copy share link' }).first().click(); await p.waitForTimeout(300);
    const link = await p.evaluate(() => navigator.clipboard.readText());
    await p.close();
    const q = await page(c, null); // fresh profile: nothing saved
    await q.goto(link); await q.waitForTimeout(1800);
    if (c.phone) await view(q, c, 'Route');
    const welcome = !!(await q.locator('[data-welcome]').count());
    await q.getByRole('button', { name: 'Play route' }).first().click();
    const plays = await waitFor(q, () => window.__atlasPlayer.state.isRoute && window.__atlasPlayer.state.current, null, 10000);
    out(`Share link ${T}: ${link.replace(URL, '/').slice(0, 60)}… opens in a fresh profile, no welcome (${!welcome}), Play route plays (${plays})`, /#route=/.test(link) && !welcome && plays);
    await shot(q, '07-shared-route', c);
    await q.close();
  });

  if (want('dead')) await safe(`Dead video ${T}`, async () => {
    const p = await page(c, seed(c.theme));
    await p.goto(URL + '#route=norah-jones,laufey,lamp&name=Dead+test'); await p.waitForTimeout(1500);
    if (c.phone) await view(p, c, 'Route');
    await p.getByRole('button', { name: 'Play route' }).first().click();
    await waitFor(p, () => window.__atlasPlayer.state.isRoute, null, 8000);
    await p.evaluate(() => {
      const s = window.__atlasPlayer.state;
      window.__atlasPlayer.playQueue(s.queue.map((q, i) => (i === 1 ? { ...q, track: { ...q.track, youtubeId: 'CCCCCCCCCCC', title: 'Dead Track' } } : q)), 1, { route: true });
    });
    const note = await waitFor(p, () => /Dead Track/.test(document.querySelector('[data-skip-note]')?.textContent ?? ''), null, 15000);
    const recovered = await waitFor(p, () => { const x = window.__atlasPlayer.state.current; return x && x.track.youtubeId !== 'CCCCCCCCCCC' && window.__atlasPlayer.state.playing; }, null, 20000);
    const now = await cur(p);
    await shot(p, '08-dead-route', c);
    out(`Dead video ${T} in a route: note shown (${note}), carries on with ${now}`, note && recovered && now === 'laufey');
    await p.close();

    const q = await page(c, seed(c.theme));
    await q.goto(URL); await q.waitForTimeout(1200);
    await openArtist(q, c, 'lamp');
    await q.getByRole('button', { name: /Start radio from Lamp/ }).first().click();
    await waitFor(q, () => window.__atlasPlayer.state.current?.radio && document.querySelectorAll('[data-up-next]').length >= 3, null, 10000);
    await q.evaluate(() => { const x = window.__atlasPlayer.state.current; window.__atlasPlayer.playQueue([{ ...x, track: { ...x.track, youtubeId: 'CCCCCCCCCCC', title: 'Dead Radio Track' }, radio: true }], 0); });
    const rnote = await waitFor(q, () => /Dead Radio Track/.test(document.querySelector('[data-skip-note]')?.textContent ?? ''), null, 15000);
    const moved = await waitFor(q, () => { const x = window.__atlasPlayer.state.current; return x && x.track.youtubeId !== 'CCCCCCCCCCC' && window.__atlasPlayer.state.playing && x.radio; }, null, 20000);
    await shot(q, '08-dead-radio', c);
    out(`Dead video ${T} in the radio: note shown (${rnote}), radio carries on (${moved}) with ${await cur(q)}`, rnote && moved);
    await q.close();
  });
}

await b.close();
console.log(errs.length ? `app errors: ${[...new Set(errs)].slice(0, 6).join(' | ')}` : 'app errors: none');
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) && !errs.length ? 0 : 1);
