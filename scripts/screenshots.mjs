// Screenshots of dist/Planner.html for the README and design reviews.
// Drives headless Firefox over WebDriver BiDi (no extra packages).
//
//   npm run build && node scripts/screenshots.mjs [outDir]
//
// Each shot: a template, a section, an optional preview view, light or dark,
// and a viewport. Output defaults to docs/screenshots/.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'docs/screenshots');
const page = `file://${resolve('dist/Planner.html')}`;
const PORT = 9300 + Math.floor(Math.random() * 400);

const SHOTS = [
  { name: 'work-plan', template: 'Research grant', tab: 'Work plan', size: [1440, 900] },
  { name: 'work-plan-dark', template: 'Research grant', tab: 'Work plan', dark: true, size: [1440, 900] },
  { name: 'selected', template: 'Research grant', tab: 'Work plan', select: 1, size: [1440, 900] },
  { name: 'tables', template: 'Research grant', tab: 'Tables', view: 'Person-months', size: [1440, 900] },
  { name: 'risks', template: 'Research grant', tab: 'Risks', view: 'Risks', size: [1440, 900] },
  { name: 'style', template: 'PhD plan', tab: 'Style & page', size: [1440, 900] },
  { name: 'export', template: 'Research grant', tab: 'Export', size: [1440, 900] },
  { name: 'student', template: 'Final-year project', tab: 'Work plan', size: [1440, 900] },
  { name: 'checks', template: 'Research grant', paper: 'a5', tab: 'Work plan', size: [1440, 900] },
  { name: 'new', template: null, size: [1440, 900] },
  { name: 'save', template: 'Research grant', keepSaveDialog: true, size: [1440, 900] },
  { name: 'narrow', template: 'PhD plan', tab: 'Work plan', size: [820, 1100] },
  { name: 'phone', template: 'Final-year project', tab: 'Work plan', size: [390, 844] },
];

const profile = mkdtempSync(join(tmpdir(), 'planner-ff-'));
const ff = spawn('firefox', ['--headless', '--no-remote', '--profile', profile, `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let ready;
const started = new Promise((r) => (ready = r));
ff.stderr.on('data', (d) => /WebDriver BiDi listening/.test(String(d)) && ready());

let ws;
let seq = 0;
const pending = new Map();
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej, method }));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  await Promise.race([started, sleep(20000).then(() => Promise.reject(new Error('Firefox did not start')))]);
  ws = new WebSocket(`ws://127.0.0.1:${PORT}/session`);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.type === 'error') p.rej(new Error(`${p.method}: ${msg.error} ${msg.message}`));
    else p.res(msg.result);
  };
  await send('session.new', { capabilities: {} });
  const { contexts } = await send('browsingContext.getTree', {});
  const context = contexts[0].context;
  const js = async (expression) => {
    const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: true });
    if (r.type === 'exception') throw new Error(`${expression.slice(0, 80)}…: ${r.exceptionDetails.text}`);
    return r.result?.value;
  };
  mkdirSync(out, { recursive: true });

  for (const s of SHOTS) {
    await send('browsingContext.setViewport', { context, viewport: { width: s.size[0], height: s.size[1] } });
    await send('browsingContext.navigate', { context, url: 'about:blank', wait: 'complete' });
    await send('browsingContext.navigate', { context, url: page, wait: 'complete' });
    // Fresh start every time.
    await js(`localStorage.clear(); localStorage.setItem('planner.ui.v1', JSON.stringify({ appearance: '${s.dark ? 'dark' : 'light'}' })); true`);
    await send('browsingContext.reload', { context, wait: 'complete' });
    await sleep(400);
    const click = (sel, text) =>
      js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.textContent.trim().startsWith(${JSON.stringify(text ?? '')})); if (!el) throw new Error('missing ' + ${JSON.stringify(sel + ' ' + (text ?? ''))}); (el.closest('button') ?? el).click(); return true; })()`);
    if (s.template) {
      await click('dialog .tpl .name', s.template);
      await sleep(250);
      if (s.keepSaveDialog) {
        await sleep(400);
        const { data } = await send('browsingContext.captureScreenshot', { context });
        writeFileSync(join(out, `${s.name}.png`), Buffer.from(data, 'base64'));
        console.log(`${s.name}.png`);
        continue;
      }
      // Close the "Save the project" dialog a new project opens.
      await js(`(() => { const b = [...document.querySelectorAll('dialog form button')].find((e) => e.textContent.trim() === 'Cancel'); b?.click(); return true; })()`);
      await sleep(150);
      if (s.paper) {
        await click('[role=tab]', 'Style & page');
        await js(`(() => { const el = document.querySelector('[role=tabpanel] select'); el.value = ${JSON.stringify(s.paper)}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      }
      if (s.tab) await click('[role=tab]', s.tab);
      if (s.view) await click('.views button', s.view);
      if (s.select !== undefined)
        await js(`(() => { const el = document.querySelectorAll('article.wp')[${s.select}].querySelectorAll('.task input.title')[1]; el.focus(); el.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); return true; })()`);
    }
    await sleep(500);
    const { data } = await send('browsingContext.captureScreenshot', { context });
    writeFileSync(join(out, `${s.name}.png`), Buffer.from(data, 'base64'));
    console.log(`${s.name}.png`);
  }
  await send('session.end', {}).catch(() => {});
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  ws?.close();
  ff.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
