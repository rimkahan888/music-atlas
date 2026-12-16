// Computes every artist's map position at build time and writes
//   src/data/positions.generated.json    (artist id → node centre)
//   src/data/territories.generated.json  (territory id → centre of its name area)
//   node --experimental-strip-types scripts/layout-positions.ts
//
// Two levels, no randomness (the same input always gives the same output):
// 1. Inside each territory: a clear name area sits at the centre, sized for the overview name at its
//    smallest zoom (LABEL_FLOOR_ZOOM). Members start where they were (the original 34 keep their direction
//    from their territory's middle, new artists start on a spiral), then a relaxation pulls them toward the
//    middle, keeps them out of the name area and pushes apart any two whose label boxes (both themes) touch.
//    Home bases join the territory they lead into and keep a portrait-sized space.
// 2. Territories are moved as rigid blocks: each is pulled toward its old place (stretched a little wider
//    to suit a laptop screen) and pushed off any neighbour, so no two regions overlap and a gap stays between.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANCHORS, CLUSTERS, SEED_ARTISTS } from '../src/data/seedGraph.ts';
import { EXPANSION_ARTISTS } from '../src/data/expansion.ts';
import { hullBox, MIN_SPACING, type LBox } from '../src/data/labelBoxes.ts';
import { FIT_MARGIN, LABEL_FLOOR_ZOOM, OVERVIEW_DOT_PX, namePatch } from '../src/components/map/detail.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tracks = JSON.parse(readFileSync(join(root, 'src/data/tracks.generated.json'), 'utf8')) as Record<string, unknown[]>;

const SCALE = 1.75; // original hand-placed coordinates → current map units
const GAP = 14; // between two artists' label boxes
const ZF = LABEL_FLOOR_ZOOM;
const REGION_GAP = 90; // between two territories' outer label boxes, side by side (flow units)
const REGION_GAP_Y = 160; // … and one above the other (label boxes reach only a little above a dot, so add more here)
const STRETCH = { x: 1.25, y: 0.82 }; // the free map area on a laptop is about 2.3 : 1
const HOME_PORTRAIT = 300; // a home base portrait in overview is ~288 flow units across

// Old places of the new territories (flow units), beside the territories they bridge to.
const NEW_CENTRES: Record<string, { x: number; y: number }> = {
  mpb: { x: -650, y: 250 },
  'new-jazz': { x: -700, y: 1350 },
  'afro-groove': { x: -450, y: 2500 },
  'jazz-rap': { x: 1050, y: 2700 },
  'neo-soul': { x: 2500, y: 2800 },
  ambient: { x: 2700, y: -700 },
  downtempo: { x: 5250, y: 1500 },
  folk: { x: 4300, y: 2900 },
};

type N = { id: string; name: string; home: boolean; x: number; y: number; ox: number; oy: number; original: boolean };
type T = { id: string; tx: number; ty: number; patch: LBox; nodes: N[]; dx: number; dy: number; box: LBox };

const seedById = new Map(SEED_ARTISTS.map((a) => [a.id, a]));
const terr = (id: string) => {
  const a = seedById.get(id)!;
  return a.cluster === 'home-base' ? a.leadsInto! : a.cluster;
};

// Old territory centres: the six original ones from their scaled artists (home bases left out), the new ones by hand.
const oldCentre = new Map<string, { x: number; y: number }>();
for (const c of CLUSTERS) {
  if (NEW_CENTRES[c.id]) { oldCentre.set(c.id, NEW_CENTRES[c.id]); continue; }
  const m = Object.entries(ANCHORS).filter(([id]) => seedById.get(id)?.cluster === c.id);
  oldCentre.set(c.id, { x: (m.reduce((s, [, p]) => s + p.x, 0) / m.length) * SCALE, y: (m.reduce((s, [, p]) => s + p.y, 0) / m.length) * SCALE });
}

/** Name area for a territory, in flow units around (0,0) (shared with the map through namePatch). */
function patchFor(id: string): LBox {
  const c = CLUSTERS.find((x) => x.id === id)!;
  const { hw, hh } = namePatch(c.label, c.lightLabel);
  return { x0: -hw, x1: hw, y0: -hh, y1: hh };
}

// ── 1. lay out each territory around its name area (local coordinates, name area centred on 0,0)
const added = new Set(EXPANSION_ARTISTS.filter((a) => (tracks[a.id]?.length ?? 0) >= 2).map((a) => a.id));
const territories: T[] = CLUSTERS.map((c) => {
  const oc = oldCentre.get(c.id)!;
  const ids = SEED_ARTISTS.filter((a) => terr(a.id) === c.id && (ANCHORS[a.id] || added.has(a.id))).map((a) => a.id);
  let spiral = 0;
  const nodes: N[] = ids.map((id) => {
    const a = seedById.get(id)!;
    const anchor = ANCHORS[id];
    let x: number, y: number;
    if (anchor) {
      // keep the direction the artist had from the middle of its territory
      x = anchor.x * SCALE - oc.x; y = anchor.y * SCALE - oc.y;
      const r = Math.hypot(x, y) || 1;
      const want = 500 + r * 0.25;
      x = (x / r) * want; y = (y / r) * want;
    } else {
      const i = spiral++;
      const ang = i * 2.39996 + (c.id.length % 7);
      const r = 520 + 140 * Math.sqrt(i + 1);
      x = Math.cos(ang) * r * 1.3; y = Math.sin(ang) * r;
    }
    return { id, name: a.name, home: !!a.isHomeBase, x, y, ox: x, oy: y, original: !!anchor };
  });
  return { id: c.id, tx: oc.x * STRETCH.x, ty: oc.y * STRETCH.y, patch: patchFor(c.id), nodes, dx: 0, dy: 0, box: { x0: 0, y0: 0, x1: 0, y1: 0 } };
});

const homeBox = (n: N, x = n.x, y = n.y): LBox => {
  const h = hullBox(n.name, x, y);
  const r = HOME_PORTRAIT / 2;
  return { x0: Math.min(h.x0, x - r), x1: Math.max(h.x1, x + r), y0: Math.min(h.y0, y - r), y1: Math.max(h.y1, y + r) };
};
const box = (n: N, x = n.x, y = n.y) => (n.home ? homeBox(n, x, y) : hullBox(n.name, x, y));
/** What a member shows in overview: a small dot (or a home portrait), plus air, at the floor zoom. */
const dotBox = (n: N, x = n.x, y = n.y): LBox => {
  const r = n.home ? HOME_PORTRAIT / 2 + 8 / ZF : (OVERVIEW_DOT_PX / 2 + 8) / ZF;
  return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
};

for (const t of territories) {
  const nodes = t.nodes, P = t.patch;
  for (let it = 0; it < 900; it++) {
    const pull = it < 500 ? 0.02 : it < 700 ? 0.006 : 0; // last rounds only separate
    for (const n of nodes) {
      // originals lean toward their old direction, everyone toward the middle
      const k = n.original ? 0.5 : 0;
      n.x += ((n.ox * k) - n.x) * pull;
      n.y += ((n.oy * k) - n.y) * pull;
    }
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const p = box(a), q = box(b);
        const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) + GAP, oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) + GAP;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (ox > 0 && oy > 0) {
          const alongX = ox < oy;
          const need = Math.max(alongX ? ox : oy, 1) / 2;
          const sx = alongX ? Math.sign(b.x - a.x || 1) : 0, sy = alongX ? 0 : Math.sign(b.y - a.y || 1);
          a.x -= sx * need; a.y -= sy * need; b.x += sx * need; b.y += sy * need;
        } else if (dist < MIN_SPACING + 10) {
          const need = (MIN_SPACING + 10 - dist) / 2, ux = (b.x - a.x) / (dist || 1), uy = (b.y - a.y) / (dist || 1);
          a.x -= ux * need; a.y -= uy * need; b.x += ux * need; b.y += uy * need;
        }
      }
    // nothing a member shows in overview may sit in the name area
    for (const n of nodes) {
      const b = dotBox(n);
      const ox = Math.min(b.x1, P.x1) - Math.max(b.x0, P.x0), oy = Math.min(b.y1, P.y1) - Math.max(b.y0, P.y0);
      if (ox > 0 && oy > 0) {
        // leave by the nearer side, scaled so a wide name area pushes members up/down rather than far sideways
        const rx = (P.x1 - P.x0) / 2, ry = (P.y1 - P.y0) / 2;
        if (ox / rx < oy / ry) n.x += Math.sign(n.x || 1) * ox; else n.y += Math.sign(n.y || 1) * oy;
      }
    }
  }
}

// Finisher: any artist still touching a neighbour or the name area moves to the nearest free spot (spiral search).
for (const t of territories) {
  const P = t.patch;
  const clashes = (n: N, x: number, y: number) => {
    const b = box(n, x, y), d = dotBox(n, x, y);
    if (d.x0 < P.x1 && P.x0 < d.x1 && d.y0 < P.y1 && P.y0 < d.y1) return true;
    return t.nodes.some((m) => {
      if (m === n) return false;
      if (Math.hypot(m.x - x, m.y - y) < MIN_SPACING + 10) return true;
      const q = box(m);
      return b.x0 < q.x1 + GAP && q.x0 < b.x1 + GAP && b.y0 < q.y1 + GAP && q.y0 < b.y1 + GAP;
    });
  };
  for (const n of t.nodes) {
    if (!clashes(n, n.x, n.y)) continue;
    search: for (let r = 20; r < 1500; r += 20)
      for (let k = 0; k < 32; k++) {
        const x = n.x + Math.cos((k / 32) * Math.PI * 2) * r, y = n.y + Math.sin((k / 32) * Math.PI * 2) * r;
        if (!clashes(n, x, y)) { n.x = x; n.y = y; break search; }
      }
  }
}

const shift = (b: LBox, dx: number, dy: number): LBox => ({ x0: b.x0 + dx, x1: b.x1 + dx, y0: b.y0 + dy, y1: b.y1 + dy });
const union = (bs: LBox[]): LBox => ({ x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) });
for (const t of territories) t.box = union([t.patch, ...t.nodes.map((n) => box(n))]);

// ── 2. place territories as blocks, keeping the old arrangement: three rows by old height, ordered left to
// right by old x, each row packed edge to edge and centred; then a short pass pulls the blocks together
// (rows interlock like bricks) while keeping them apart.
const ROWS = [5, 5, 4];
const byY = [...territories].sort((a, b) => a.ty - b.ty);
const rows: T[][] = [];
{ let k = 0; for (const n of ROWS) { rows.push(byY.slice(k, k + n).sort((a, b) => a.tx - b.tx)); k += n; } }
const rowH = rows.map((r) => Math.max(...r.map((t) => t.box.y1 - t.box.y0)));
let yCursor = 0;
rows.forEach((r, ri) => {
  const width = r.reduce((s, t) => s + (t.box.x1 - t.box.x0), 0) + REGION_GAP * (r.length - 1);
  let x = -width / 2;
  const cy = yCursor + rowH[ri] / 2;
  for (const t of r) {
    t.dx = x - t.box.x0;
    t.dy = cy - (t.box.y0 + t.box.y1) / 2;
    x += t.box.x1 - t.box.x0 + REGION_GAP;
  }
  yCursor += rowH[ri] + REGION_GAP_Y;
});
const ASPECT = Number(process.env.ASPECT ?? 3.2); // squeeze toward this shape: wide, like the free map area
for (let it = 0; it < 2500; it++) {
  const pull = it < 2000 ? 0.004 : 0;
  const cy0 = yCursor / 2;
  for (const t of territories) {
    const cx = t.dx + (t.box.x0 + t.box.x1) / 2, cy = t.dy + (t.box.y0 + t.box.y1) / 2;
    t.dx -= cx * pull;
    t.dy -= (cy - cy0) * pull * ASPECT;
  }
  for (let i = 0; i < territories.length; i++)
    for (let j = i + 1; j < territories.length; j++) {
      const a = territories[i], b = territories[j];
      const p = shift(a.box, a.dx, a.dy), q = shift(b.box, b.dx, b.dy);
      const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) + REGION_GAP, oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) + REGION_GAP_Y;
      if (ox > 0 && oy > 0) {
        const alongX = ox < oy;
        const need = (alongX ? ox : oy) / 2 + 0.5;
        const acx = (p.x0 + p.x1) / 2, bcx = (q.x0 + q.x1) / 2, acy = (p.y0 + p.y1) / 2, bcy = (q.y0 + q.y1) / 2;
        const sx = alongX ? Math.sign(bcx - acx || 1) : 0, sy = alongX ? 0 : Math.sign(bcy - acy || 1);
        a.dx -= sx * need; a.dy -= sy * need; b.dx += sx * need; b.dy += sy * need;
      }
    }
}

// ── checks and output
const problems: string[] = [];
for (let i = 0; i < territories.length; i++)
  for (let j = i + 1; j < territories.length; j++) {
    const a = territories[i], b = territories[j];
    const p = shift(a.box, a.dx, a.dy), q = shift(b.box, b.dx, b.dy);
    if (p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1) problems.push(`regions ${a.id} and ${b.id} overlap`);
  }
const all = territories.flatMap((t) => t.nodes.map((n) => ({ n, x: n.x + t.dx, y: n.y + t.dy })));
for (let i = 0; i < all.length; i++)
  for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    const p = box(a.n, a.x, a.y), q = box(b.n, b.x, b.y);
    if (p.x0 < q.x1 + GAP / 2 && q.x0 < p.x1 + GAP / 2 && p.y0 < q.y1 + GAP / 2 && q.y0 < p.y1 + GAP / 2) problems.push(`${a.n.id} touches ${b.n.id}`);
  }
for (const t of territories)
  for (const n of t.nodes) {
    const b = dotBox(n), P = t.patch;
    if (b.x0 < P.x1 && P.x0 < b.x1 && b.y0 < P.y1 && P.y0 < b.y1) problems.push(`${n.id} sits in the ${t.id} name area`);
  }

const out: Record<string, { x: number; y: number }> = {};
for (const a of all) out[a.n.id] = { x: Math.round(a.x), y: Math.round(a.y) };
const terrOut: Record<string, { x: number; y: number }> = {};
for (const t of territories) terrOut[t.id] = { x: Math.round(t.dx), y: Math.round(t.dy) };
writeFileSync(join(root, 'src/data/positions.generated.json'), JSON.stringify(out, null, 1) + '\n');
writeFileSync(join(root, 'src/data/territories.generated.json'), JSON.stringify(terrOut, null, 1) + '\n');

const xs = all.map((a) => a.x), ys = all.map((a) => a.y);
const W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys);
// default-view zoom at the two laptop sizes (same margins as fitAll in MindmapCanvas)
const MX = FIT_MARGIN.l + FIT_MARGIN.r, MY = FIT_MARGIN.t + FIT_MARGIN.b;
const fits = [
  ['dark 1376×768', 1376 - MX, 768 - 96 - 78 - MY], ['light 1376×768', 1376 - MX, 768 - 104 - 96 - MY],
  ['dark 1280×800', 1280 - MX, 800 - 96 - 78 - MY], ['light 1280×800', 1280 - MX, 800 - 104 - 96 - MY],
].map(([k, aw, ah]) => `${k} ${Math.min((aw as number) / W, (ah as number) / H).toFixed(3)}`);
console.log(`${all.length} positions · ${territories.length} territories · extent ${Math.round(W)}×${Math.round(H)} (${(W / H).toFixed(2)}:1)`);
console.log(`default zoom: ${fits.join(' · ')} · label floor ${ZF}`);
if (problems.length && !process.argv.includes("--debug")) { console.error(`${problems.length} layout problems:\n- ` + problems.slice(0, 20).join('\n- ')); process.exit(1); }
if (process.argv.includes('--debug')) for (const t of territories) console.log(t.id, 'box', Math.round(t.box.x1 - t.box.x0), Math.round(t.box.y1 - t.box.y0), 'patch', Math.round(t.patch.x1 - t.patch.x0), Math.round(t.patch.y1 - t.patch.y0), 'n', t.nodes.length, 'at', Math.round(t.dx), Math.round(t.dy));
