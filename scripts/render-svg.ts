// Dev helper: render every template to SVG in scripts/out/ (npx tsx scripts/render-svg.ts)
import { mkdirSync, writeFileSync } from 'node:fs';
import { TEMPLATES } from '../src/model/templates';
import { buildLayout } from '../src/layout/gantt-layout';
import { computeGeometry } from '../src/layout/geometry';
import { renderGanttSvg } from '../src/render/svg';
import { THEMES } from '../src/themes/themes';

const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const themes = process.argv.includes('--themes');
for (const t of TEMPLATES) {
  const list = themes ? THEMES.map((th) => th.id) : [null];
  for (const th of list) {
    const p = t.make();
    if (th) p.style.themeId = th;
    const L = buildLayout(p);
    const G = computeGeometry(p, L);
    renderGanttSvg(p, L, G, { pageFrame: true }).forEach((svg, i) =>
      writeFileSync(`${out}${t.id}${th ? '-' + th : ''}-${i + 1}.svg`, svg),
    );
    console.log(t.id, th ?? '', JSON.stringify(G.fit));
  }
}
