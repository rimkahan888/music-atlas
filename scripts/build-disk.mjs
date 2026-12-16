// Builds the copy of Music Atlas that opens straight from disk (file://), into app/dist-disk/.
//
// Browsers refuse <script type="module"> and crossorigin stylesheets on file:// pages, so the normal split build in
// dist/ needs a web server. This copy is the same source bundled as one classic script (no code splitting). It lives
// outside dist/ so it is never part of what gets deployed; the portfolio index links to it.
// Run by `npm run build:all` (and so by `npm run check`), or on its own: npm run build:disk
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(app, 'dist-disk');
rmSync(outDir, { recursive: true, force: true });

await build({
  configFile: false,
  root: app,
  base: './',
  logLevel: 'warn',
  plugins: [react(), tailwindcss()],
  build: {
    outDir,
    emptyOutDir: true,
    modulePreload: false,
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      output: { format: 'iife', codeSplitting: false },
      onLog(level, log, handler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.id?.includes('react-compiler-runtime')) return;
        if (log.code === 'EMPTY_IMPORT_META') return;
        handler(level, log);
      },
    },
  },
});

// A classic deferred script, and no crossorigin attributes: file:// pages reject both module scripts and CORS fetches.
const htmlPath = path.join(outDir, 'index.html');
const html = readFileSync(htmlPath, 'utf8')
  .replace(/<script type="module" crossorigin src=/g, '<script defer src=')
  .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=')
  .replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
if (/<script[^>]*type="module"|<script[^>]*crossorigin|<link rel="stylesheet" crossorigin/.test(html)) throw new Error('dist-disk/index.html still has a module script or crossorigin attribute');
writeFileSync(htmlPath, html);
console.log('disk copy built: dist-disk/index.html (opens from file://; music needs http, YouTube refuses file:// pages)');
