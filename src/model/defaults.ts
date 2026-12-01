import {
  SCHEMA_VERSION,
  type Mode,
  type Project,
  type RiskBand,
  type RiskScale,
  type RiskSettings,
  type Task,
  type WorkPackage,
  type Milestone,
  type Deliverable,
} from './types';

let counter = 0;
/** Short unique id; collisions are irrelevant at the sizes we handle. */
export function uid(prefix = 'x'): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function defaultRiskBands(scale: RiskScale): RiskBand[] {
  if (scale === 3) {
    return [
      { label: 'Low', min: 1, colour: '70AD47' },
      { label: 'Medium', min: 3, colour: 'FFC000' },
      { label: 'High', min: 6, colour: 'E0453A' },
    ];
  }
  return [
    { label: 'Low', min: 1, colour: '70AD47' },
    { label: 'Medium', min: 5, colour: 'FFC000' },
    { label: 'High', min: 10, colour: 'ED7D31' },
    { label: 'Critical', min: 20, colour: 'C00000' },
  ];
}

export function defaultRiskSettings(): RiskSettings {
  return {
    scale: 3,
    bands: defaultRiskBands(3),
    columns: ['code', 'description', 'wps', 'likelihood', 'impact', 'mitigation'],
    levelsAsWords: true,
    colourCells: true,
    tableStyle: 'professional',
    showMatrix: false,
    caption: 'Risk register',
  };
}

function startOfNextYear(): string {
  const y = new Date().getFullYear() + 1;
  return `${y}-01`;
}

export function emptyProject(mode: Mode = 'complete'): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    meta: { title: 'Untitled project', acronym: '', author: '', institution: '', startDate: startOfNextYear() },
    mode,
    timeUnit: mode === 'complete' ? 'quarter' : 'month',
    duration: mode === 'complete' ? 12 : 12,
    wps: [],
    tasks: [],
    milestones: [],
    deliverables: [],
    events: [],
    shaded: [],
    abbreviations: [],
    partners: [],
    risks: [],
    riskSettings: defaultRiskSettings(),
    tables: {
      deliverables: { caption: 'List of deliverables' },
      milestones: { caption: 'List of milestones' },
      effort: { caption: 'Effort per work package (person-months)' },
    },
    style: {
      themeId: 'classic',
      paletteId: 'office',
      milestonePlacement: mode === 'complete' ? 'inline' : 'ownRow',
      showDependencies: true,
      extraColumns: [],
    },
    header: { top: 'projectYear', topDates: true, bottom: mode === 'complete' ? 'index' : 'calendar' },
    page: {
      paper: 'a4',
      custom: { w: 210, h: 297 },
      orientation: 'landscape',
      margins: { top: 20, right: 20, bottom: 20, left: 20 },
      fontSizePt: 11,
      minFontSizePt: 11,
      rowHeight: 1.55,
      labelWidthMm: 0,
      useShortTitles: false,
      fit: 'compress',
      showHeading: true,
    },
    legend: {
      show: true,
      elements: true,
      milestones: true,
      deliverables: false,
      events: true,
      abbreviations: true,
      note: '',
    },
  };
}

export function newWP(title = 'New work package'): WorkPackage {
  return { id: uid('wp'), title };
}

export function newTask(wpId: string | null, start = 1, end = 2, title = 'New task'): Task {
  return { id: uid('t'), wpId, title, segments: [{ start, end }], deps: [] };
}

export function newMilestone(wpId: string | null, period = 1, title = 'New milestone'): Milestone {
  return { id: uid('ms'), title, period, wpId, deps: [] };
}

export function newDeliverable(taskId: string | null, wpId: string | null, period = 1, title = 'New deliverable'): Deliverable {
  return { id: uid('d'), title, period, taskId, wpId, type: 'report', dissemination: 'PU' };
}
