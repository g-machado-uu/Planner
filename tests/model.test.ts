import { describe, expect, it } from 'vitest';
import { computeCodes, periodLabel } from '../src/model/codes';
import { emptyProject } from '../src/model/defaults';
import { migrate, ProjectFileError } from '../src/model/migrate';
import { addTask, addWP, changeTimeUnit, convertPeriod, deleteTask, deleteWP } from '../src/model/ops';
import { bandFor, riskTable } from '../src/model/risk';
import { epsrcProject, TEMPLATES } from '../src/model/templates';
import { validate, wouldCycle } from '../src/model/validate';

describe('codes', () => {
  it('numbers the EPSRC example automatically', () => {
    const p = epsrcProject();
    const c = computeCodes(p);
    expect(p.wps.map((w) => c.wp.get(w.id))).toEqual(['WP1', 'WP2', 'WP3', '']);
    expect(p.tasks.map((t) => c.task.get(t.id))).toEqual(['T1.1', 'T1.2', 'T1.3', 'T2.1', 'T2.2', 'T2.3', 'T3.1', 'T3.2', 'M1', 'M2']);
    const dels = p.deliverables.map((d) => c.deliverable.get(d.id));
    expect(dels).toEqual(['D1.1', 'D1.2', 'D1.3', 'D2.1', 'D2.2', 'D3.1', 'D3.2']);
    expect(p.milestones.map((m) => c.milestone.get(m.id))).toEqual(['MS1', 'MS2', 'MS3']);
  });
  it('lets merged custom codes consume numbers', () => {
    const p = emptyProject();
    const w = addWP(p);
    addTask(p, w);
    addTask(p, w);
    addTask(p, w);
    p.tasks[1].code = 'T1.2/T1.3';
    const c = computeCodes(p);
    expect(p.tasks.map((t) => c.task.get(t.id))).toEqual(['T1.1', 'T1.2/T1.3', 'T1.4']);
  });
  it('derives task codes from a custom WP code', () => {
    const p = emptyProject();
    const w = addWP(p);
    p.wps[0].code = 'WP0';
    addTask(p, w);
    expect([...computeCodes(p).task.values()]).toEqual(['T0.1']);
  });
  it('labels periods by unit', () => {
    const p = emptyProject();
    expect(periodLabel(p, 3)).toBe('Q3');
  });
});

describe('validation', () => {
  it('flags a task that starts before its predecessor finishes', () => {
    const p = emptyProject();
    const w = addWP(p);
    const a = addTask(p, w);
    const b = addTask(p, w);
    p.tasks[0].segments = [{ start: 1, end: 4 }];
    p.tasks[1].segments = [{ start: 2, end: 5 }];
    p.tasks[1].deps.push({ from: a, type: 'FS' });
    expect(validate(p).some((i) => i.ref === b && i.level === 'warning')).toBe(true);
  });
  it('detects cycles and prevents them in the picker', () => {
    const p = emptyProject();
    const a = addTask(p, null);
    const b = addTask(p, null);
    p.tasks[1].deps.push({ from: a, type: 'FS' });
    expect(wouldCycle(p, a, b)).toBe(true);
    p.tasks[0].deps.push({ from: b, type: 'FS' });
    expect(validate(p).some((i) => i.message.startsWith('Circular'))).toBe(true);
  });
  it('ships templates without any errors or warnings', () => {
    for (const t of TEMPLATES) expect(validate(t.make())).toEqual([]);
  });
});

describe('operations', () => {
  it('converts periods between units', () => {
    expect(convertPeriod(1, 'quarter', 'month', 'start')).toBe(1);
    expect(convertPeriod(1, 'quarter', 'month', 'end')).toBe(3);
    expect(convertPeriod(6, 'month', 'quarter', 'end')).toBe(2);
    expect(convertPeriod(4, 'month', 'quarter', 'start')).toBe(2);
  });
  it('round-trips quarters → months → quarters', () => {
    const p = epsrcProject();
    const before = p.tasks.map((t) => t.segments[0]);
    changeTimeUnit(p, 'month');
    expect(p.duration).toBe(36);
    changeTimeUnit(p, 'quarter');
    expect(p.tasks.map((t) => t.segments[0])).toEqual(before);
  });
  it('cleans up references when deleting', () => {
    const p = epsrcProject();
    const t = p.tasks.find((x) => x.deps.length)!;
    const pre = t.deps[0].from;
    deleteTask(p, pre);
    expect(p.tasks.some((x) => x.deps.some((d) => d.from === pre))).toBe(false);
    const wp = p.wps[1].id;
    deleteWP(p, wp);
    expect(p.tasks.some((x) => x.wpId === wp)).toBe(false);
  });
});

describe('project files', () => {
  it('round-trips through JSON', () => {
    const p = epsrcProject();
    expect(migrate(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
  it('fills in settings missing from older files', () => {
    const p = epsrcProject() as unknown as Record<string, unknown>;
    delete p.legend;
    delete (p.page as Record<string, unknown>).fit;
    const m = migrate(JSON.parse(JSON.stringify(p)));
    expect(m.legend.show).toBe(true);
    expect(m.page.fit).toBe('compress');
  });
  it('rejects other files and newer versions', () => {
    expect(() => migrate({ hello: 1 })).toThrow(ProjectFileError);
    expect(() => migrate({ ...epsrcProject(), schemaVersion: 99 })).toThrow(/newer version/);
  });
});

describe('risks', () => {
  it('rates by likelihood × impact', () => {
    const p = epsrcProject();
    expect(bandFor(p.riskSettings, 9).label).toBe('High');
    expect(bandFor(p.riskSettings, 4).label).toBe('Medium');
    expect(bandFor(p.riskSettings, 1).label).toBe('Low');
  });
  it('builds table columns that add up to the full width', () => {
    const p = epsrcProject();
    p.riskSettings.columns = ['code', 'description', 'wps', 'likelihood', 'impact', 'rating', 'mitigation', 'owner'];
    const T = riskTable(p, computeCodes(p));
    expect(T.columns.reduce((a, c) => a + c.frac, 0)).toBeCloseTo(1, 6);
    expect(T.rows).toHaveLength(p.risks.length);
    expect(T.rows[0][3].fill).toBeTruthy();
  });
});
