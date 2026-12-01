// Starter projects. Every template is built through the same helpers the UI
// uses, so they double as realistic test fixtures.

import { emptyProject, uid } from './defaults';
import type { Deliverable, Milestone, Project, ProjectEvent, Risk, Task, WorkPackage } from './types';

class Builder {
  p: Project;
  constructor(p: Project) {
    this.p = p;
  }
  wp(title: string, extra: Partial<WorkPackage> = {}): string {
    const id = uid('wp');
    this.p.wps.push({ id, title, ...extra });
    return id;
  }
  task(wpId: string | null, title: string, start: number, end: number, extra: Partial<Task> = {}): string {
    const id = uid('t');
    this.p.tasks.push({ id, wpId, title, segments: [{ start, end }], deps: [], ...extra });
    return id;
  }
  del(taskId: string | null, wpId: string | null, period: number, title: string, extra: Partial<Deliverable> = {}): string {
    const id = uid('d');
    this.p.deliverables.push({ id, title, period, taskId, wpId, type: 'report', dissemination: 'PU', ...extra });
    return id;
  }
  ms(wpId: string | null, period: number, title: string, extra: Partial<Milestone> = {}): string {
    const id = uid('ms');
    this.p.milestones.push({ id, title, period, wpId, deps: [], ...extra });
    return id;
  }
  ev(label: string, title: string, period: number, row: { taskId?: string; wpId?: string }, style: ProjectEvent['style'] = 'outline') {
    this.p.events.push({ id: uid('e'), label, title, period, taskId: row.taskId ?? null, wpId: row.wpId ?? null, style });
  }
  dep(to: string, from: string, type: 'FS' | 'SS' | 'FF' = 'FS') {
    const t = this.p.tasks.find((x) => x.id === to) ?? this.p.milestones.find((x) => x.id === to);
    t?.deps.push({ from, type });
  }
  risk(description: string, wpIds: string[], likelihood: number, impact: number, mitigation: string, extra: Partial<Risk> = {}) {
    this.p.risks.push({ id: uid('r'), description, wpIds, likelihood, impact, mitigation, ...extra });
  }
}

/** Dummy EPSRC-style standard grant: 36 months in quarters, 4 WPs. */
export function epsrcProject(): Project {
  const b = new Builder(emptyProject('complete'));
  const p = b.p;
  p.meta = {
    title: 'Low-power acoustic sensing for leak detection in water networks',
    acronym: 'AQUASENSE',
    author: 'Dr A. N. Example',
    institution: 'University of Somewhere',
    startDate: `${new Date().getFullYear() + 1}-04`,
  };
  p.timeUnit = 'quarter';
  p.duration = 12;
  const [uos, ewu, sme] = ['UoS', 'EWU', 'ESL'].map((short) => uid(short));
  p.partners = [
    { id: uos, short: 'UoS', name: 'University of Somewhere' },
    { id: ewu, short: 'EWU', name: 'Example Water Utility' },
    { id: sme, short: 'ESL', name: 'Example Sensors Ltd' },
  ];

  const w1 = b.wp('Sensor design and modelling', { objective: '(O1)', lead: 'UoS', effort: { [uos]: 18, [sme]: 4 } });
  const t11 = b.task(w1, 'Requirements and use cases with utilities', 1, 2);
  b.del(t11, null, 2, 'Requirements and use-case report');
  const t12 = b.task(w1, 'Acoustic propagation model of buried pipes', 2, 5);
  b.dep(t12, t11, 'SS');
  b.del(t12, null, 5, 'Validated propagation model', { type: 'software' });
  const t13 = b.task(w1, 'Low-power sensor node design', 3, 6);
  b.dep(t13, t11);
  b.del(t13, null, 6, 'Sensor node design files', { type: 'prototype', lead: 'ESL' });
  b.ms(w1, 6, 'sensor design frozen', { verification: 'design review passed with partner' });

  const w2 = b.wp('Signal processing and detection', { objective: '(O2)', lead: 'UoS', effort: { [uos]: 24, [ewu]: 2 } });
  const t21 = b.task(w2, 'Labelled dataset from the test rig', 4, 7);
  b.dep(t21, t12, 'SS');
  b.del(t21, null, 7, 'Open acoustic leak dataset', { type: 'dataset' });
  const t22 = b.task(w2, 'Leak detection and localisation algorithms', 6, 9);
  b.dep(t22, t21, 'SS');
  b.del(t22, null, 9, 'Detection algorithms report');
  const t23 = b.task(w2, 'Embedded implementation on the sensor node', 8, 10);
  b.dep(t23, t13);
  b.ms(w2, 10, 'detection above 90% on the test rig', { verification: 'test-rig report with detection rates' });

  const w3 = b.wp('Field trials and evaluation', { objective: '(O3)', lead: 'EWU', effort: { [uos]: 10, [ewu]: 8, [sme]: 3 } });
  const t31 = b.task(w3, 'Pilot deployment in a district metered area', 9, 11);
  b.dep(t31, t23, 'SS');
  b.del(t31, null, 11, 'Field trial report', { lead: 'EWU' });
  const t32 = b.task(w3, 'Performance and cost-benefit evaluation', 11, 12);
  b.dep(t32, t31);
  b.del(t32, null, 12, 'Cost-benefit analysis');
  b.ms(w3, 12, 'field validation complete', { verification: 'trial report signed off by the utility' });

  const w4 = b.wp('Management, dissemination and impact', { code: '', colour: 'A5A5A5', effort: { [uos]: 6, [ewu]: 1, [sme]: 1 } });
  b.ev('KO', 'kick-off meeting', 1, { wpId: w4 });
  b.ev('SC', '', 5, { wpId: w4 });
  b.ev('SC', '', 9, { wpId: w4 });
  b.ev('End', 'final event', 12, { wpId: w4 });
  const m1 = b.task(w4, 'Publications and open data', 3, 12, { code: 'M1' });
  for (const [l, q] of [['C1', 4], ['J1', 6], ['C2', 8], ['J2', 11], ['J3', 12]] as const) b.ev(l, '', q, { taskId: m1 }, 'filled');
  const m2 = b.task(w4, 'Engagement with industry and the public', 2, 12, { code: 'M2' });
  for (const [l, q] of [['Web', 2], ['W1', 5], ['Sci', 7], ['W2', 10]] as const) b.ev(l, '', q, { taskId: m2 }, 'filled');
  p.abbreviations = [
    { code: 'SC', meaning: 'steering committee' },
    { code: 'C', meaning: 'conference paper' },
    { code: 'J', meaning: 'journal paper' },
    { code: 'W', meaning: 'stakeholder workshop' },
    { code: 'Web', meaning: 'project website' },
    { code: 'Sci', meaning: 'science festival' },
  ];
  p.legend.note = 'Project team meets monthly.';

  b.risk('Partner utility cannot provide a trial site on time', [w3], 2, 3, 'Two candidate sites agreed in the letter of support; test-rig trials can be extended if needed.');
  b.risk('Detection accuracy below target in noisy pipes', [w2], 2, 3, 'Several algorithm families explored in parallel; the target can be met with denser sensor spacing.');
  b.risk('Delays in component supply for the sensor nodes', [w1, w3], 2, 2, 'Order long-lead parts in the first quarter; keep a stock of spare nodes.');
  b.risk('Loss of key research staff', [], 1, 3, 'Shared documentation and overlapping roles; the PI can cover critical tasks.', { wpText: 'All' });
  return p;
}

/** Dummy 3-year PhD plan in months, with phases. */
export function phdProject(): Project {
  const b = new Builder(emptyProject('simple'));
  const p = b.p;
  const y = new Date().getFullYear() + 1;
  p.meta = { title: 'Machine learning for early detection of crop disease', acronym: '', author: 'A. Student', institution: 'University of Somewhere', startDate: `${y}-10` };
  p.timeUnit = 'month';
  p.duration = 36;
  p.header = { top: 'projectYear', topDates: false, bottom: 'calendar' };
  p.page.orientation = 'landscape';
  const ph1 = b.wp('Foundations');
  const lit = b.task(ph1, 'Literature review', 1, 8);
  const train = b.task(ph1, 'Training and pilot experiments', 3, 10);
  b.dep(train, lit, 'SS');
  const conf = b.ms(ph1, 10, 'Confirmation of registration');
  b.dep(conf, lit);
  const ph2 = b.wp('Research studies');
  const s1 = b.task(ph2, 'Study 1: image dataset and baseline models', 9, 18);
  b.dep(s1, lit);
  const s2 = b.task(ph2, 'Study 2: early-stage detection model', 19, 27);
  b.dep(s2, s1);
  const s3 = b.task(ph2, 'Study 3: field validation with growers', 28, 33);
  b.dep(s3, s2);
  b.ms(ph2, 16, 'Conference paper');
  b.ms(ph2, 26, 'Journal paper 1');
  b.ms(ph2, 34, 'Journal paper 2');
  const ph3 = b.wp('Thesis');
  const w = b.task(ph3, 'Thesis writing', 30, 36);
  b.dep(w, s3, 'SS');
  const sub = b.ms(ph3, 36, 'Thesis submission');
  b.dep(sub, w, 'FF');
  b.ms(null, 12, 'Annual progress review 1');
  b.ms(null, 24, 'Annual progress review 2');
  b.risk('Field data collection delayed by the growing season', [ph2], 2, 3, 'Plan field work a season ahead; use public datasets for Study 2 if needed.');
  b.risk('Model does not generalise to new farms', [ph2], 2, 2, 'Include data from at least three farms; report limits honestly in the thesis.');
  return p;
}

/** Dummy final-year undergraduate project: 30 weeks across two semesters. */
export function fypProject(): Project {
  const b = new Builder(emptyProject('simple'));
  const p = b.p;
  const y = new Date().getFullYear();
  p.meta = { title: 'Smart plant-watering system with a mobile app', acronym: '', author: 'A. Student', institution: 'School of Engineering', startDate: `${y}-09` };
  p.timeUnit = 'week';
  p.duration = 30;
  p.header = { top: 'calendarYear', topDates: false, bottom: 'index' };
  p.page.orientation = 'landscape';
  p.style.themeId = 'pill';
  p.style.paletteId = 'teal';
  const bg = b.task(null, 'Background research', 1, 5);
  b.ms(null, 4, 'Project proposal');
  const req = b.task(null, 'Requirements and design', 4, 10);
  b.dep(req, bg, 'SS');
  const impl = b.task(null, 'Implementation (hardware and app)', 11, 21);
  b.dep(impl, req);
  const test = b.task(null, 'Testing and evaluation', 18, 24);
  b.dep(test, impl, 'SS');
  const diss = b.task(null, 'Dissertation writing', 20, 29);
  b.ms(null, 12, 'Interim report');
  b.ms(null, 29, 'Dissertation submission');
  const demo = b.ms(null, 30, 'Demonstration and viva');
  b.dep(demo, diss);
  p.shaded = [
    { id: uid('s'), label: 'Winter break', start: 14, end: 16 },
    { id: uid('s'), label: 'Exams', start: 17, end: 18 },
  ];
  return p;
}

export const TEMPLATES = [
  { id: 'epsrc', name: 'Research grant (EPSRC-style)', description: '3 years in quarters: work packages, deliverables, milestones, management and impact.', make: epsrcProject },
  { id: 'phd', name: 'PhD plan', description: '3 years in months: phases, studies, papers, reviews and thesis.', make: phdProject },
  { id: 'fyp', name: 'Final-year project', description: '30 weeks across two semesters, with breaks and exams shaded.', make: fypProject },
  { id: 'blank', name: 'Blank project', description: 'Start from scratch.', make: () => emptyProject('complete') },
] as const;
