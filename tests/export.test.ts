import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import { latexBundle } from '../src/export/latex/bundle';
import { defaultLatexOptions } from '../src/export/latex/gantt-tex';
import { tex } from '../src/export/latex/escape';
import { exportDocx } from '../src/export/docx';
import { exportPptx } from '../src/export/pptx';
import { exportOdp, exportOdt } from '../src/export/odf';
import { epsrcProject, phdProject } from '../src/model/templates';

const parser = new new JSDOM('').window.DOMParser();
async function xmlParts(b: Blob) {
  const z = await JSZip.loadAsync(await b.arrayBuffer());
  const out: Record<string, string> = {};
  for (const name of Object.keys(z.files)) if (/\.(xml|rels)$/.test(name)) out[name] = await z.file(name)!.async('string');
  return { z, out };
}
function wellFormed(xml: string) {
  return parser.parseFromString(xml, 'application/xml').getElementsByTagName('parsererror').length === 0;
}

describe('LaTeX', () => {
  it('escapes special characters', () => {
    expect(tex('R&D 50% #1 a_b {x} ~ ^ \\')).toBe('R\\&D 50\\% \\#1 a\\_b \\{x\\} \\textasciitilde{} \\textasciicircum{} \\textbackslash{}');
  });
  it('produces a clean, includable bundle', () => {
    const files = latexBundle(epsrcProject(), { ...defaultLatexOptions(), gantt: true, tables: ['risks', 'deliverables', 'milestones', 'effort'] });
    const byPath = Object.fromEntries(files.map((f) => [f.path, f.content]));
    expect(Object.keys(byPath)).toEqual(expect.arrayContaining(['planner/planner.sty', 'planner/gantt.tex', 'planner/risks.tex', 'example-main.tex']));
    expect(byPath['planner/planner.sty']).toContain('\\ProvidesPackage{planner/planner}');
    expect(byPath['planner/gantt.tex']).toContain('\\begin{landscape}');
    expect(byPath['planner/gantt.tex']).not.toContain('\\documentclass');
    expect(byPath['example-main.tex']).toContain('\\usepackage{planner/planner}');
    for (const f of files) expect(f.content).not.toMatch(/NaN|undefined/);
  });
  it('respects portrait, the folder name and a separate legend', () => {
    const p = phdProject();
    p.page.orientation = 'portrait';
    const files = latexBundle(p, { ...defaultLatexOptions(), folder: 'figs/plan', legend: 'separate', gantt: true, tables: [] });
    const gantt = files.find((f) => f.path === 'figs/plan/gantt.tex')!.content;
    expect(gantt).not.toContain('landscape');
    expect(gantt).not.toContain('% legend');
    expect(files.some((f) => f.path === 'figs/plan/gantt-legend.tex')).toBe(true);
  });
});

describe('Office and OpenDocument', () => {
  const p = epsrcProject();
  it('writes a valid DOCX (table form)', async () => {
    const { out } = await xmlParts(await exportDocx(p, { gantt: 'table', tables: ['risks', 'deliverables', 'milestones', 'effort'] }));
    expect(Object.values(out).every(wellFormed)).toBe(true);
    expect(out['word/document.xml']).toContain('w:shd');
    expect(out['word/document.xml']).toContain('w:orient="landscape"');
  });
  it('writes a valid PPTX with one slide per page plus risks', async () => {
    const { z, out } = await xmlParts(await exportPptx(p, { gantt: true, tables: ['risks', 'deliverables', 'milestones', 'effort'] }));
    expect(Object.values(out).every(wellFormed)).toBe(true);
    expect(Object.keys(z.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length).toBeGreaterThanOrEqual(2);
  });
  it('writes valid ODT and ODP packages', async () => {
    for (const b of [await exportOdt(p, { gantt: 'table', tables: ['risks', 'deliverables', 'milestones', 'effort'] }), await exportOdp(p, { gantt: true, tables: ['risks', 'deliverables', 'milestones', 'effort'] })]) {
      const { z, out } = await xmlParts(b);
      expect(Object.values(out).every(wellFormed)).toBe(true);
      // The mimetype entry must come first and be stored uncompressed.
      expect(Object.keys(z.files)[0]).toBe('mimetype');
    }
  });
});
