import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Everything (JS, CSS) is inlined into one HTML file; `npm run build` renames
// it to dist/Planner.html. The app must work from file:// and offline.
export default defineConfig({
  plugins: [svelte(), viteSingleFile()],
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
  // Svelte components must resolve to their browser build under Vitest.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
