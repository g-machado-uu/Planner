// Compile the LaTeX export of every template × theme × orientation with
// pdflatex (and lualatex with --lua) and check: no errors, no overfull boxes
// in the chart, and the Gantt chart fits on the expected number of pages.
//   npx tsx scripts/check-latex.ts [--lua] [--keep] [--only=epsrc]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { TEMPLATES } from '../src/model/templates';
import { THEMES } from '../src/themes/themes';
import { latexBundle } from '../src/export/latex/bundle';
import { defaultLatexOptions } from '../src/export/latex/gantt-tex';
import { buildLayout } from '../src/layout/gantt-layout';
import { computeGeometry } from '../src/layout/geometry';

const args = process.argv.slice(2);
const engines = ['pdflatex', ...(args.includes('--lua') ? ['lualatex'] : [])];
const only = args.find((a) => a.startsWith('--only='))?.slice(7);
const root = mkdtempSync(join(process.env.PLANNER_TMP ?? tmpdir(), 'planner-latex-'));
let failures = 0;
let cases = 0;

for (const tpl of TEMPLATES) {
  if (tpl.id === 'blank' || (only && tpl.id !== only)) continue;
  for (const theme of THEMES) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      for (const engine of engines) {
        const p = tpl.make();
        p.style.themeId = theme.id;
        p.page.orientation = orientation;
        p.riskSettings.showMatrix = true;
        const expectedPages = computeGeometry(p, buildLayout(p)).pages.length;
        const dir = join(root, `${tpl.id}-${theme.id}-${orientation}-${engine}`);
        // Gantt only, to count pages.
        for (const f of latexBundle(p, { ...defaultLatexOptions(), gantt: true, risks: false })) {
          mkdirSync(dirname(join(dir, f.path)), { recursive: true });
          writeFileSync(join(dir, f.path), f.content);
        }
        cases++;
        const name = `${tpl.id} / ${theme.id} / ${orientation} / ${engine}`;
        try {
          execFileSync(engine, ['-interaction=nonstopmode', '-halt-on-error', 'example-main.tex'], { cwd: dir, stdio: 'pipe' });
          const log = readFileSync(join(dir, 'example-main.log'), 'latin1');
          const pages = +(/Output written on .*\((\d+) pages?/.exec(log)?.[1] ?? 0);
          const overfull = (log.match(/Overfull \\hbox \((\d+\.?\d*)pt/g) ?? []).filter((m) => parseFloat(m.split('(')[1]) > 1);
          const problems: string[] = [];
          if (pages !== expectedPages) problems.push(`${pages} page(s), expected ${expectedPages}`);
          if (overfull.length) problems.push(`${overfull.length} overfull box(es)`);
          if (problems.length) {
            failures++;
            console.log(`✗ ${name}: ${problems.join('; ')}  (${dir})`);
          } else console.log(`✓ ${name}`);
        } catch {
          failures++;
          const log = (() => {
            try {
              return readFileSync(join(dir, 'example-main.log'), 'latin1');
            } catch {
              return '';
            }
          })();
          const err = log.split('\n').filter((l) => l.startsWith('!')).slice(0, 3).join(' | ');
          console.log(`✗ ${name}: compile error ${err}  (${dir})`);
        }
      }
    }
  }
  // Risks (once per template).
  const p = tpl.make();
  if (!p.risks.length) continue;
  p.riskSettings.showMatrix = true;
  for (const style of ['professional', 'soft', 'booktabs', 'warm']) {
    p.riskSettings.tableStyle = style;
    p.riskSettings.columns = ['code', 'description', 'wps', 'likelihood', 'impact', 'rating', 'mitigation'];
    const dir = join(root, `${tpl.id}-risks-${style}`);
    for (const f of latexBundle(p, { ...defaultLatexOptions(), gantt: false, risks: true })) {
      mkdirSync(dirname(join(dir, f.path)), { recursive: true });
      writeFileSync(join(dir, f.path), f.content);
    }
    cases++;
    try {
      execFileSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', 'example-main.tex'], { cwd: dir, stdio: 'pipe' });
      const log = readFileSync(join(dir, 'example-main.log'), 'latin1');
      const overfull = (log.match(/Overfull \\hbox \((\d+\.?\d*)pt/g) ?? []).filter((m) => parseFloat(m.split('(')[1]) > 1);
      if (overfull.length) {
        failures++;
        console.log(`✗ ${tpl.id} risks ${style}: ${overfull.length} overfull box(es) (${dir})`);
      } else console.log(`✓ ${tpl.id} risks ${style}`);
    } catch {
      failures++;
      console.log(`✗ ${tpl.id} risks ${style}: compile error (${dir})`);
    }
  }
}

console.log(`\n${cases - failures}/${cases} passed.`);
if (!args.includes('--keep') && failures === 0) rmSync(root, { recursive: true, force: true });
else console.log(`Output kept in ${root}`);
process.exit(failures ? 1 : 0);
