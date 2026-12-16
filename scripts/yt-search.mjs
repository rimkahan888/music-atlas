// Prints the top YouTube search results (id · channel · title · length) with their oEmbed status, for picking tracks by hand.
//   node scripts/yt-search.mjs "artist track"
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
function walk(o, out) { if (!o || typeof o !== 'object') return; if (o.videoRenderer) out.push(o.videoRenderer); for (const v of Object.values(o)) walk(v, out); }
for (const q of process.argv.slice(2)) {
  const html = await (await fetch('https://www.youtube.com/results?hl=en&gl=US&search_query=' + encodeURIComponent(q), { headers: { 'user-agent': UA, cookie: 'SOCS=CAI; CONSENT=YES+1' } })).text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  const vr = []; if (m) walk(JSON.parse(m[1]), vr);
  console.log(`\n# ${q}`);
  for (const v of vr.slice(0, 8)) {
    const o = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${v.videoId}&format=json`);
    console.log(`${v.videoId}  ${o.status}  ${(v.ownerText?.runs?.[0]?.text ?? '').padEnd(28).slice(0, 28)}  ${(v.lengthText?.simpleText ?? '').padEnd(6)} ${v.title?.runs?.map((r) => r.text).join('')}`);
  }
}
