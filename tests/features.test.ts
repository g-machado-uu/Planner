// Page sizes, document tables, the "share rows" fit strategy, hatching,
// dragging from the preview and hit targets.
import { describe, expect, it } from 'vitest';
import { computeCodes } from '../src/model/codes';
import { emptyProject } from '../src/model/defaults';
import { applyDrag, beginDrag } from '../src/model/drag';
import { migrate } from '../src/model/migrate';
import { addTask, duplicateTask } from '../src/model/ops';
import { deliverableTable, docTable, effortTable, hasTable, milestoneTable, TABLES } from '../src/model/tables';
import { epsrcProject, fypProject, phdProject } from '../src/model/templates';
import { buildLayout, mergeCandidates } from '../src/layout/gantt-layout';
import { computeGeometry } from '../src/layout/geometry';
import { pageTargets } from '../src/layout/hit';
import { pageSize, paperSize, PAPERS } from '../src/layout/paper';
import { planChart } from '../src/layout/plan';
import { renderGanttSvg } from '../src/render/svg';
import { getTheme, HATCHES, hatchSegments } from '../src/themes/themes';
import { latexBundle } from '../src/export/latex/bundle';
import { defaultLatexOptions } from '../src/export/latex/gantt-tex';
import { ganttGrid } from '../src/export/table-model';

describe('paper sizes', () => {
  it('knows the standard sizes, portrait first', () => {
    for (const pp of PAPERS) {
      const s = paperSize({ paper: pp.id, custom: { w: 1, h: 1 } });
      expect(s.w).toBeLessThanOrEqual(s.h);
    }
    expect(paperSize({ paper: 'a4', custom: { w: 1, h: 1 } })).toEqual({ w: 210, h: 297 });
    expect(paperSize({ paper: 'letter', custom: { w: 1, h: 1 } }).w).toBeCloseTo(215.9, 1);
  });
  it('uses and orients a custom size', () => {
    const p = epsrcProject();
    p.page.paper = 'custom';
    p.page.custom = { w: 400, h: 250 };
    p.page.orientation = 'landscape';
    expect(pageSize(p.page)).toEqual({ w: 400, h: 250 });
    p.page.orientation = 'portrait';
    expect(pageSize(p.page)).toEqual({ w: 250, h: 400 });
    const { G } = planChart(p);
    expect(G.pageW).toBe(250);
    const bundle = latexBundle(p, { ...defaultLatexOptions(), gantt: true, tables: [] });
    expect(bundle.find((f) => f.path === 'example-main.tex')!.content).toMatch(/paperwidth=250(\.0+)?mm/);
  });
  it('fits more on A3 than on A5', () => {
    const p = epsrcProject();
    p.page.fit = 'none';
    p.page.paper = 'a3';
    const big = planChart(p).G;
    p.page.paper = 'a5';
    const small = planChart(p).G;
    expect(big.fit.fits).toBe(true);
    expect(small.fit.overflowMm).toBeGreaterThan(0);
  });
});

describe('header labels in narrow columns', () => {
  it('labels every k-th week when two-digit numbers do not fit one column', () => {
    const p = fypProject();
    p.duration = 39;
    p.page.orientation = 'portrait';
    const { L, G } = planChart(p);
    const last = G.headerLabels.length - 1;
    const shown = G.headerLabels[last].filter(Boolean);
    expect(shown.length).toBeGreaterThan(5);
    expect(shown.at(-1)).toMatch(/3\d$/); // reaches the end of the chart, not just week 9
    // Each label gets the room up to its labelled neighbours, and fits it.
    G.headerLabels[last].forEach((s, i) => {
      if (s) expect(G.headerRoom[last][i]).toBeGreaterThan(1);
    });
    // Word/ODT table form: labelled weeks span to the next label, covering every column.
    const grid = ganttGrid(p, L, G);
    const row = grid.header[last].slice(1 + G.extras.length);
    expect(row.reduce((a, c) => a + (c.span ?? 1), 0)).toBe(39);
    expect(row.filter((c) => c.text).map((c) => c.text)).toEqual(shown);
    // LaTeX gives the label the wider room.
    const gantt = latexBundle(p, { ...defaultLatexOptions(), gantt: true, tables: [] }).find((f) => f.path.endsWith('gantt.tex'))!.content;
    expect(gantt).toContain(`{${shown.at(-1)}}}`);
  });
  it('keeps one label per period when they fit', () => {
    const p = fypProject();
    p.page.orientation = 'landscape';
    const { G } = planChart(p);
    expect(G.headerLabels.at(-1)!.every(Boolean)).toBe(true);
    expect(G.headerRoom.at(-1)!.every((r) => r === 1)).toBe(true);
  });
});

describe('document tables', () => {
  const p = epsrcProject();
  const codes = computeCodes(p);
  it('lists deliverables with lead, type and due month', () => {
    const T = deliverableTable(p, codes);
    expect(T.rows).toHaveLength(p.deliverables.length);
    expect(T.columns.map((c) => c.title)).toEqual(expect.arrayContaining(['Lead', 'Due']));
    expect(T.rows.every((r) => /^M\d+$/.test(r[r.length - 1].text))).toBe(true);
    expect(T.columns.reduce((a, c) => a + c.frac, 0)).toBeCloseTo(1, 6);
  });
  it('lists milestones with their means of verification', () => {
    const T = milestoneTable(p, codes);
    expect(T.rows).toHaveLength(p.milestones.length);
    expect(T.rows.some((r) => r.some((c) => c.text.length > 20))).toBe(true);
  });
  it('adds up person-months per partner and per work package', () => {
    const T = effortTable(p, codes);
    expect(T.totals).toBe(true);
    const totals = T.rows[T.rows.length - 1];
    const sum = p.wps.reduce((a, w) => a + Object.values(w.effort ?? {}).reduce((x, y) => x + y, 0), 0);
    expect(Number(totals[totals.length - 1].text)).toBeCloseTo(sum, 6);
    expect(T.columns.length).toBe(2 + p.partners.length + 1);
  });
  it('falls back to one total per work package without partners', () => {
    const q = epsrcProject();
    q.partners = [];
    q.wps.forEach((w, i) => {
      w.effort = undefined;
      w.personMonths = 10 + i;
    });
    const T = effortTable(q);
    expect(T.columns.map((c) => c.title)).not.toContain('UoS');
    expect(T.rows[T.rows.length - 1].at(-1)!.text).toBe(String(10 + 11 + 12 + 13));
  });
  it('knows which tables have content', () => {
    expect(TABLES.every((t) => hasTable(p, t.id))).toBe(true);
    const s = fypProject();
    expect(hasTable(s, 'deliverables')).toBe(false);
    expect(hasTable(s, 'effort')).toBe(false);
    expect(docTable(s, 'milestones').rows.length).toBe(s.milestones.length);
  });
  it('writes one LaTeX file per table', () => {
    const files = latexBundle(p, { ...defaultLatexOptions(), gantt: false, tables: ['deliverables', 'milestones', 'effort'] });
    const paths = files.map((f) => f.path);
    expect(paths).toEqual(expect.arrayContaining(['planner/deliverables.tex', 'planner/milestones.tex', 'planner/effort.tex']));
    expect(paths).not.toContain('planner/gantt.tex');
    expect(files.find((f) => f.path === 'planner/effort.tex')!.content).toContain('\\begin{longtable}');
  });
});

describe('sharing rows (fit strategy)', () => {
  /** EPSRC example plus short tasks that follow each other in WP2. */
  function sequential() {
    const p = epsrcProject();
    for (let i = 0; i < 8; i++) {
      const id = addTask(p, p.wps[1].id);
      p.tasks.find((t) => t.id === id)!.segments = [{ start: 1 + (i % 2) * 6, end: 3 + (i % 2) * 6 }];
    }
    return p;
  }
  it('pairs tasks that follow each other in the same work package', () => {
    const p = sequential();
    expect(mergeCandidates(p).length).toBeGreaterThanOrEqual(4);
    for (const c of mergeCandidates(p)) {
      const a = p.tasks.find((t) => t.id === c.first)!;
      const b = p.tasks.find((t) => t.id === c.second)!;
      expect(a.wpId).toBe(b.wpId);
      expect(Math.max(...a.segments.map((s) => s.end))).toBeLessThan(Math.min(...b.segments.map((s) => s.start)));
    }
  });
  it('shares only as many rows as needed and names them T1.3/T1.4', () => {
    const p = sequential();
    p.page.fit = 'merge';
    const { L, G } = planChart(p);
    const shared = L.rows.filter((r) => r.ids.length > 1);
    expect(shared.length).toBeGreaterThan(0);
    expect(shared[0].code).toMatch(/^T\d+\.\d+\/T\d+\.\d+$/);
    expect(G.fit.messages[0]).toMatch(/share a row/);
    expect(G.fit.effectiveFontPt).toBeGreaterThanOrEqual(p.page.minFontSizePt);
    // Nothing is shared when everything fits already.
    p.page.paper = 'a3';
    p.page.orientation = 'portrait';
    expect(planChart(p).L.rows.every((r) => r.ids.length <= 1)).toBe(true);
  });
});

describe('hatching (monochrome)', () => {
  it('keeps every hatch line inside its box', () => {
    for (const k of HATCHES)
      for (const [x1, y1, x2, y2] of hatchSegments(k, 10, 20, 17, 4)) {
        for (const x of [x1, x2]) expect(x).toBeGreaterThanOrEqual(10 - 1e-6), expect(x).toBeLessThanOrEqual(27 + 1e-6);
        for (const y of [y1, y2]) expect(y).toBeGreaterThanOrEqual(20 - 1e-6), expect(y).toBeLessThanOrEqual(24 + 1e-6);
      }
  });
  it('hatches task bars in the monochrome theme, in SVG and TikZ', () => {
    const p = epsrcProject();
    p.style.themeId = 'mono';
    expect(getTheme('mono').task.hatch).toBe(true);
    const plain = epsrcProject();
    const lines = (s: string) => (s.match(/<polyline /g) ?? []).length;
    const hatched = renderGanttSvg(p, buildLayout(p), computeGeometry(p, buildLayout(p)))[0];
    const flat = renderGanttSvg(plain, buildLayout(plain), computeGeometry(plain, buildLayout(plain)))[0];
    expect(lines(hatched)).toBeGreaterThan(lines(flat) + 50);
    const tex = latexBundle(p, { ...defaultLatexOptions(), gantt: true, tables: [] }).find((f) => f.path === 'planner/gantt.tex')!.content;
    expect(tex).toContain('planner hatch');
  });
});

describe('dragging in the preview', () => {
  it('moves a task with its deliverables and keeps it in the project', () => {
    const p = epsrcProject();
    const t = p.tasks.find((x) => p.deliverables.some((d) => d.taskId === x.id))!;
    const d = p.deliverables.find((x) => x.taskId === t.id)!;
    const s0 = { ...t.segments[0] };
    const d0 = d.period;
    const o = beginDrag(p, { kind: 'task', id: t.id, seg: 0 });
    applyDrag(p, o, 'move', 1);
    applyDrag(p, o, 'move', 2); // applied from the original, not cumulative
    expect(t.segments[0]).toEqual({ start: s0.start + 2, end: s0.end + 2 });
    expect(d.period).toBe(d0 + 2);
    const applied = applyDrag(p, o, 'move', 999);
    expect(t.segments[0].end).toBe(p.duration);
    expect(applied).toBe(p.duration - s0.end);
    applyDrag(p, o, 'move', 0);
    expect(t.segments[0]).toEqual(s0);
  });
  it('resizes either end but never past the other', () => {
    const p = phdProject();
    const t = p.tasks[0];
    const s0 = { ...t.segments[0] };
    const o = beginDrag(p, { kind: 'task', id: t.id, seg: 0 });
    applyDrag(p, o, 'end', 3);
    expect(t.segments[0]).toEqual({ start: s0.start, end: Math.min(p.duration, s0.end + 3) });
    applyDrag(p, o, 'end', -999);
    expect(t.segments[0]).toEqual({ start: s0.start, end: s0.start });
    applyDrag(p, o, 'start', -999);
    expect(t.segments[0].start).toBe(1);
  });
  it('moves a whole work package and its milestones', () => {
    const p = epsrcProject();
    const wp = p.wps.find((w) => p.milestones.some((m) => m.wpId === w.id))!;
    const ms = p.milestones.find((m) => m.wpId === wp.id)!;
    const m0 = ms.period;
    const o = beginDrag(p, { kind: 'wp', id: wp.id });
    const d = applyDrag(p, o, 'move', -1);
    expect(ms.period).toBe(m0 + d);
  });
  it('puts hit targets on the bars, inside the page', () => {
    const p = epsrcProject();
    const { L, G } = planChart(p);
    const T = pageTargets(p, L, G, 0);
    expect(T.targets.filter((t) => t.kind === 'task').length).toBeGreaterThanOrEqual(p.tasks.length);
    for (const t of T.targets) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.w).toBeLessThanOrEqual(G.pageW + 1e-6);
      expect(t.y + t.h).toBeLessThanOrEqual(G.pageH + 1e-6);
    }
  });
});

describe('password-protected files', () => {
  it('round-trips, rejects a wrong password and hides the content', async () => {
    const { decryptFile, encryptText, isEncrypted, WrongPasswordError } = await import('../src/model/crypto');
    const json = JSON.stringify(epsrcProject());
    const text = await encryptText(json, 'correct horse');
    const raw = JSON.parse(text);
    expect(isEncrypted(raw)).toBe(true);
    expect(text).not.toContain('AQUASENSE');
    expect(text).not.toContain('correct horse');
    expect(await decryptFile(raw, 'correct horse')).toBe(json);
    await expect(decryptFile(raw, 'wrong')).rejects.toBeInstanceOf(WrongPasswordError);
    // A fresh salt and IV every time.
    expect(await encryptText(json, 'correct horse')).not.toBe(text);
  });
});

describe('files and operations', () => {
  it('fills partners, tables and custom paper into older files', () => {
    const old = epsrcProject() as unknown as Record<string, unknown>;
    delete old.partners;
    delete old.tables;
    delete (old.page as Record<string, unknown>).custom;
    const m = migrate(JSON.parse(JSON.stringify(old)));
    expect(m.partners).toEqual([]);
    expect(m.tables.effort.caption).toBeTruthy();
    expect(m.page.custom).toEqual(emptyProject().page.custom);
  });
  it('duplicates a task below the original with an automatic code', () => {
    const p = epsrcProject();
    const id = addTask(p, p.wps[0].id);
    const copy = duplicateTask(p, id)!;
    const i = p.tasks.findIndex((t) => t.id === id);
    expect(p.tasks[i + 1].id).toBe(copy);
    expect(p.tasks[i + 1].code).toBeUndefined();
    expect(p.tasks[i + 1].segments).toEqual(p.tasks[i].segments);
    expect(p.tasks[i + 1].segments).not.toBe(p.tasks[i].segments);
  });
});
