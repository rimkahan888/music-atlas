# Portfolio index entry: Music Atlas

The portfolio root (`johan-portfolio/`) has no index page or project list yet, only the numbered project folders,
`DESIGN_TASTE_BRIEF.md` and `.claude/launch.json`. So no entry was added there. Paste this wherever the index ends up.

| Field | Value |
| --- | --- |
| Number | 19 |
| Title | Music Atlas |
| One line | A map of 192 artists in 14 territories, with detours, a mood compass, radio and a listening passport. |
| Path | `19-music-atlas/app/dist/` for the web (built with `npm run build`; works from any sub-path); `dist-disk/` opens from disk (`npm run build:all`) |
| Preview image | `19-music-atlas/app/public/og-image.png` (1200×630) |
| Stack | React 19, TypeScript, Vite, Tailwind v4, React Flow; YouTube embeds; no backend, everything stays in the browser |
| Themes | Dark ("Night") and light ("Day") |

HTML card, if the index is a plain page:

```html
<a class="project" href="19-music-atlas/app/dist/">
  <img src="19-music-atlas/app/public/og-image.png" alt="Music Atlas: territories of artists on a dark map" width="1200" height="630" />
  <h3>19 · Music Atlas</h3>
  <p>A map of 192 artists in 14 territories, with detours, a mood compass, radio and a listening passport.</p>
</a>
```
