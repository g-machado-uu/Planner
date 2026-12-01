import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import { mount } from 'svelte';
import App from './ui/App.svelte';
import './ui/app.css';
import { listenForLaunchFiles, restoreFile } from './store/files';
import { store } from './store/project.svelte';

mount(App, { target: document.getElementById('app')! });

// Reattach the file the restored project came from, so Save writes over it.
void restoreFile();

// Files opened from the operating system when Planner is installed as an app.
listenForLaunchFiles();

// Offline cache for the installable (hosted) version. Planner.html opened from
// disk has nothing to register: it already works offline.
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && document.querySelector('link[rel="manifest"]')) {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller)
            store.notify('A new version of Planner is ready.', 'info', {
              label: 'Reload',
              run: () => {
                navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
                (reg.waiting ?? next).postMessage('skip-waiting');
              },
            });
        });
      });
    })
    .catch(() => {
      /* Offline cache is a convenience; the app works without it. */
    });
}
