import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // relative asset paths: the built app works from any folder or sub-path (e.g. /portfolio/music-atlas/)
  base: './',
  plugins: [react(), tailwindcss()],
  server: { port: 5179 },
  build: {
    rolldownOptions: {
      output: {
        // Keep the libraries in their own cacheable chunks so no single file passes the 500 kB warning.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
            { name: 'xyflow', test: /node_modules[\\/](@xyflow|d3-[a-z]+|zustand|classcat)[\\/]/, priority: 15 },
            { name: 'vendor', test: /node_modules/, priority: 10 },
            // the artists, bridges, tracks and portrait credits: shared by every view, cached on its own
            { name: 'atlas-data', test: /[\\/]src[\\/]data[\\/]/, priority: 5 },
          ],
        },
      },
      onLog(level, log, handler) {
        // react-compiler-runtime (pulled in by @xyflow/react) starts with a "use no memo" hint that only
        // matters to the React Compiler; dropping it while bundling is harmless.
        if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.id?.includes('react-compiler-runtime')) return;
        handler(level, log);
      },
    },
  },
});
