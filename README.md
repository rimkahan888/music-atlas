# Music Atlas

An interactive map of about 200 artists across fourteen territories, joined by bridges that each say why the two connect. Click an artist to hear their starter tracks inside the page, or let **Take a Detour** plan a 3–6 stop listening route and play it start to finish. Comes in two themes: dark (Tokyo listening bar) and light (sunlit botanical lounge).

**Live app:** https://rimkahan888.github.io/music-atlas/

## Preview

![Music Atlas — Interactive Artist & Territory Map](docs/screenshots/music-atlas-preview.jpg)

## Run it

```bash
npm install
npm run dev        # http://localhost:5179
npm run build      # type-check + production build into dist/
npm run preview    # serve the build
```

## Data checks

```bash
npm run verify-tracks   # every YouTube id still resolves via oEmbed to the right artist/title
npm run check-graph     # ids, degrees, connectivity, cluster links, spacing, label overlaps
npm run test-routes     # route generator: every start × wander × length 3–6, reroll, diversity
npm run check           # all of the above
```

Track ids come only from `scripts/find-tracks.mjs` (YouTube search + oEmbed check) and are written to `src/data/tracks.generated.json`. Don't edit that file by hand. Change `scripts/track-candidates.json` and run `npm run find-tracks -- <ids>` (or `-- --missing` for every artist still short of three tracks). A run with no ids is refused: re-picking the original artists would shift track ids that saved favourites and history point at. Tracks already found are kept, and a throttled YouTube search stops the run instead of recording false misses. Both scripts share their matching rules (`scripts/yt-match.mjs`): whole-word title match, no live/cover/remix/instrumental uploads, artist or label channel only.

## The data

- `src/data/seedGraph.ts`: the original 34 artists and 63 bridges, plus the glue that builds the final lists.
- `src/data/expansion.ts` and `src/data/expansionBridges.ts`: the added territories, artists (with track search candidates) and bridges, as compact rows. `node --experimental-strip-types scripts/expansion-sync.ts` turns them into track candidates and the review list in `../artist-expansion.md`.
- An added artist with fewer than two verified tracks is left out automatically (`DROPPED`, printed by `check-graph`), together with its bridges.
- `scripts/layout-positions.ts` computes every position into `src/data/positions.generated.json` (deterministic). The original 34 keep their arrangement, spread evenly. New territories have hand-placed centres beside the ones they bridge to. New artists are relaxed into place so no two label boxes touch in either theme, using the same box maths as `check-graph` (`src/data/labelBoxes.ts`). Re-run it after the artist list changes.

## Browser checks

`scripts/browser-checks/` holds the Playwright scripts used for the end-to-end checks. Playwright isn't a project dependency, so install it somewhere first (`npm i -D playwright && npx playwright install chromium`). Then, with the dev server running:

- `node scripts/browser-checks/verify.mjs`: playback survives theme and view toggles; routes at every wander setting at lengths 3 and 6; reroll; Play Full Route through every stop; favourites, heard, saved routes and custom artists survive a reload; export, clear and import round trip; filters.
- `node scripts/browser-checks/layout.mjs`: the improvement-round checks. Route stops never under the rail, card, dock, top bar or zoom controls (every wander × lengths 3 and 6, 1376×768 and 1280×800, both themes); all three starter tracks and "Mark as heard" visible without scrolling for every artist at 1280×800; the overview shows dots, bundles and territory names; the video is always in a slot and keeps playing across card, tray, theme and view; grid padding; the phone sheet; zoom-control placement and icon tooltips; share links; shortcuts; Saved tab; and the v1 → v2 storage migration.
- `node scripts/browser-checks/widths.mjs`: label overlap and horizontal overflow checks at 1376, 1024 and 390 px, plus a fully zoomed-out view, in both themes.
- `node scripts/browser-checks/embeds.mjs`: starts every track in a muted embedded player and reports any that don't reach PLAYING.
- `node scripts/browser-checks/scene.mjs out.png dark norah-jones,laufey,lamp,khruangbin laufey`: renders a reference scene.

## Using it

- **Overview first.** Zoomed out, the map shows the six territories with artists as dots and one bundled line per pair of territories (its thickness is the bridge count; hover it for the reasons). Home bases keep their portraits. Point at a territory, select an artist, start a route or zoom in to see every name and bridge.
- **Routes.** Take a Detour opens the left rail: settings collapse into a one-line summary, then the itinerary with the bridge reason between stops. The camera fits the route into the space between the panels. Rename a route by clicking its name; the link button copies a share URL.
- **Share links** look like `#route=norah-jones,laufey,lamp&name=Sunday%20drift`. Opening one loads the route and then clears the hash. A stop this atlas doesn't have (someone else's custom artist) ends the route there with a note.
- **Keyboard:** Space play/pause · → next stop or track (starts a loaded route) · ← previous · `/` search · `?` shortcut sheet · Esc closes the card, then the rail. Shortcuts stay quiet while you type in a field or use a slider.
- **Progress:** the "Your atlas" chip counts heard artists and territories; heard artists get a check on the map and in the grid.
- **Saved** (bookmark button, or the rail's Saved tab): saved routes, favourite artists and tracks, and the last 40 tracks played.
- **Phone (≤ 480 px):** the map on top, one bottom sheet with a mini player and Map / Artist / Route / Queue / Saved tabs.

## Notes

- **Layout model.** `src/layout.ts` gives every panel (top bar, toolbar, left rail, card, dock, video tray, zoom controls) a rectangle for the current window size and theme, plus the free area between them. The camera fit, the light dock's centring, the zoom controls, the hop-pill placement and the grid padding all read from it, so they can't disagree.
- **One video player.** There is one YouTube player for the whole app (`src/player/PlayerSurface.tsx`). It moves between two slots and is never remounted, so theme and view switches don't interrupt playback: the light artist card, or a "Now playing" tray attached to the dock. The dock's thumbnail (dark) or vinyl (light) opens and folds the tray; folding pauses. There is no thumbnail-sized live video because YouTube's API terms require the player viewport to be at least 200×200 px.
- **Portraits.** `npm run find-portraits` reads each artist's English Wikipedia lead image and keeps it only if it is hosted on Wikimedia Commons under a free licence (CC0, CC BY, CC BY-SA, public domain). Kept images are saved in `public/portraits/`; credit, licence and source go into `src/data/portraits.generated.json` and show under the artist card. It needs no API key. Artists without a free photo (or without a page) keep their YouTube thumbnail. At the last run that was 25 of 34.
- **Your data** (favourites, heard, saved routes, custom artists, theme, recently played) lives in `localStorage` under `music-atlas:v1`. The stored shape is version 2; a version 1 save, or an imported v1 backup, is upgraded on load (it gains an empty history). Export and Import in the ⋯ menu move it between browsers.
