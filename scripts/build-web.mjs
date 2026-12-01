// After `vite build`: dist/index.html becomes
//   dist/Planner.html  the single offline file (double-click to open), and
//   dist/web/          the installable version for any static web host:
//                      the same page plus a manifest, icons and an offline cache.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
renameSync('dist/index.html', 'dist/Planner.html');

const head = [
  '<link rel="manifest" href="manifest.webmanifest" />',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png" />',
  '<meta name="apple-mobile-web-app-title" content="Planner" />',
].join('\n    ');
if (!html.includes('</head>')) throw new Error('build-web: no </head> in dist/index.html');
const page = html.replace('</head>', `    ${head}\n  </head>`);

rmSync('dist/web', { recursive: true, force: true });
mkdirSync('dist/web', { recursive: true });
writeFileSync('dist/web/index.html', page);
for (const f of ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) copyFileSync(`pwa/${f}`, `dist/web/${f}`);
const version = createHash('sha256').update(page).update(readFileSync('pwa/manifest.webmanifest')).digest('hex').slice(0, 12);
const sw = readFileSync('pwa/sw.js', 'utf8');
if (sw.split('__VERSION__').length !== 2) throw new Error('build-web: pwa/sw.js must contain __VERSION__ exactly once');
writeFileSync('dist/web/sw.js', sw.replace('__VERSION__', version));
console.log(`dist/Planner.html and dist/web/ (cache ${version})`);
