import type { Id, Project, Task } from './types';

/** Display codes for every item (WP1, T1.2, D2.1, MS3, R1).
 *  A `code` field of `undefined` means automatic; `''` means "no code". */
export interface Codes {
  wp: Map<Id, string>;
  wpNumber: Map<Id, number | null>;
  task: Map<Id, string>;
  deliverable: Map<Id, string>;
  milestone: Map<Id, string>;
  risk: Map<Id, string>;
}

export function computeCodes(p: Project): Codes {
  const wp = new Map<Id, string>();
  const wpNumber = new Map<Id, number | null>();
  const task = new Map<Id, string>();
  const deliverable = new Map<Id, string>();
  const milestone = new Map<Id, string>();
  const risk = new Map<Id, string>();
  const complete = p.mode === 'complete';

  let n = 0;
  for (const w of p.wps) {
    if (w.code !== undefined) {
      wp.set(w.id, w.code);
      wpNumber.set(w.id, null);
    } else {
      n += 1;
      wp.set(w.id, complete ? `WP${n}` : '');
      wpNumber.set(w.id, n);
    }
  }

  // Tasks: T<wp>.<k> in list order within each WP.
  const perWp = new Map<Id | null, number>();
  let flat = 0;
  for (const t of p.tasks) {
    let k = (perWp.get(t.wpId) ?? 0) + 1;
    flat += 1;
    if (t.code !== undefined) {
      // A merged code such as "T1.3/T1.4" consumes numbers up to 4.
      const nums = [...t.code.matchAll(/\.(\d+)/g)].map((m) => +m[1]);
      if (nums.length) k = Math.max(k, ...nums);
      perWp.set(t.wpId, k);
      task.set(t.id, t.code);
      continue;
    }
    perWp.set(t.wpId, k);
    if (!complete) {
      task.set(t.id, '');
      continue;
    }
    const num = t.wpId ? wpNumber.get(t.wpId) : null;
    const custom = t.wpId ? wp.get(t.wpId) : '';
    if (num != null) task.set(t.id, `T${num}.${k}`);
    else if (custom && /^WP/i.test(custom)) task.set(t.id, `T${custom.replace(/^WP/i, '')}.${k}`);
    else if (custom) task.set(t.id, `${custom}${k}`);
    else task.set(t.id, `T${flat}`);
  }

  // Deliverables: D<wp>.<k>, ordered by due period then list order.
  const taskById = new Map<Id, Task>(p.tasks.map((t) => [t.id, t]));
  const delWp = (d: { taskId: Id | null; wpId: Id | null }): Id | null =>
    (d.taskId ? taskById.get(d.taskId)?.wpId : null) ?? d.wpId ?? null;
  const dels = p.deliverables.map((d, i) => ({ d, i })).sort((a, b) => a.d.period - b.d.period || a.i - b.i);
  const perWpD = new Map<Id | null, number>();
  let flatD = 0;
  for (const { d } of dels) {
    const w = delWp(d);
    const k = (perWpD.get(w) ?? 0) + 1;
    perWpD.set(w, k);
    flatD += 1;
    if (d.code !== undefined) {
      deliverable.set(d.id, d.code);
      continue;
    }
    const num = w ? wpNumber.get(w) : null;
    deliverable.set(d.id, num != null ? `D${num}.${k}` : `D${flatD}`);
  }

  // Milestones: MS<k> by due period.
  const ms = p.milestones.map((m, i) => ({ m, i })).sort((a, b) => a.m.period - b.m.period || a.i - b.i);
  // Simple mode: milestones are named by their title, no codes unless set.
  ms.forEach(({ m }, i) => milestone.set(m.id, m.code !== undefined ? m.code : complete ? `MS${i + 1}` : ''));

  p.risks.forEach((r, i) => risk.set(r.id, r.code !== undefined ? r.code : `R${i + 1}`));

  return { wp, wpNumber, task, deliverable, milestone, risk };
}

export function unitPrefix(unit: Project['timeUnit']): string {
  return unit === 'quarter' ? 'Q' : unit === 'month' ? 'M' : 'W';
}

/** "Q8", "M14", "W3". */
export function periodLabel(p: Project, period: number): string {
  return `${unitPrefix(p.timeUnit)}${period}`;
}
