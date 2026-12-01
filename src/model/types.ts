// Planner data model. Everything the user edits lives in a single `Project`
// object that is serialised as-is to `.planner.json`. Bump SCHEMA_VERSION and
// add a step to `migrate.ts` whenever a field is renamed or its meaning changes.

export const SCHEMA_VERSION = 1;

export type Id = string;

/** Simple: PhD / final-year projects (phases optional, no deliverables).
 *  Complete: funded proposals (work packages, tasks, deliverables, milestones). */
export type Mode = 'simple' | 'complete';

/** Unit of one chart column. Task positions are stored as 1-based, inclusive
 *  period numbers in this unit (e.g. quarter 3 to quarter 6). */
export type TimeUnit = 'week' | 'month' | 'quarter';

export interface Segment {
  start: number; // first period (1-based, inclusive)
  end: number; // last period (inclusive)
}

export type DepType = 'FS' | 'SS' | 'FF';

export interface Dependency {
  /** Id of the predecessor task or milestone. */
  from: Id;
  type: DepType;
}

export interface WorkPackage {
  id: Id;
  title: string;
  shortTitle?: string;
  /** Overrides automatic numbering ("WP3"); e.g. "MGT". */
  code?: string;
  /** Text shown after the code, e.g. "(O1)" objective link. */
  objective?: string;
  lead?: string;
  /** Total effort when no partners are defined (person-months). */
  personMonths?: number;
  /** Effort per partner (person-months), keyed by partner id. */
  effort?: Record<Id, number>;
  /** Hex colour without '#'; empty = palette colour by position. */
  colour?: string;
  /** Override the bar span; by default the WP spans all its tasks. */
  span?: Segment;
}

export interface Task {
  id: Id;
  /** null = ungrouped (only allowed in simple mode). */
  wpId: Id | null;
  title: string;
  shortTitle?: string;
  code?: string;
  segments: Segment[];
  lead?: string;
  deps: Dependency[];
}

export interface Milestone {
  id: Id;
  code?: string;
  title: string;
  period: number;
  /** Row where the diamond is drawn when milestones are inline. */
  wpId: Id | null;
  verification?: string;
  gate?: boolean;
  deps: Dependency[];
}

export type DeliverableType = 'report' | 'software' | 'dataset' | 'publication' | 'prototype' | 'other';

export interface Deliverable {
  id: Id;
  code?: string;
  title: string;
  period: number;
  /** Drawn on this task's row… */
  taskId: Id | null;
  /** …or, if no task, on the WP row. */
  wpId: Id | null;
  type: DeliverableType;
  dissemination?: 'PU' | 'SEN' | '';
  /** Lead partner (short name or free text). */
  lead?: string;
}

/** A partner (institution or company) in a funded proposal. */
export interface Partner {
  id: Id;
  /** Short name used in tables, e.g. "UoS". */
  short: string;
  /** Full name, e.g. "University of Somewhere". */
  name: string;
}

/** Short labelled markers: kick-off, meetings, papers (C1, J2), outreach. */
export interface ProjectEvent {
  id: Id;
  label: string;
  /** Meaning, used in the legend ("kick-off meeting"). */
  title: string;
  period: number;
  /** Row the marker sits on: a task row or a WP row. */
  taskId: Id | null;
  wpId: Id | null;
  /** 'outline' = meeting style, 'filled' = output style (like a deliverable). */
  style: 'outline' | 'filled';
}

/** Background shading, e.g. semester breaks or exam periods (simple mode). */
export interface ShadedPeriod {
  id: Id;
  label: string;
  start: number;
  end: number;
}

export interface Abbreviation {
  code: string;
  meaning: string;
}

// ---------------------------------------------------------------- risks ----

export type RiskScale = 3 | 5;

export interface Risk {
  id: Id;
  code?: string;
  description: string;
  wpIds: Id[];
  /** Free text when WPs are not a good fit ("All", "WP3-6"). */
  wpText?: string;
  likelihood: number; // 1..scale
  impact: number; // 1..scale
  mitigation: string;
  owner?: string;
  category?: string;
  residualLikelihood?: number;
  residualImpact?: number;
}

export interface RiskBand {
  label: string; // Low, Medium, High, Critical
  /** Inclusive lower bound of the score (likelihood × impact). */
  min: number;
  colour: string;
}

export type RiskColumn =
  | 'code'
  | 'description'
  | 'wps'
  | 'likelihood'
  | 'impact'
  | 'rating'
  | 'mitigation'
  | 'owner'
  | 'category'
  | 'residual';

export interface RiskSettings {
  scale: RiskScale;
  bands: RiskBand[];
  columns: RiskColumn[];
  /** Show L/I as words (Low/High) instead of numbers. */
  levelsAsWords: boolean;
  colourCells: boolean;
  tableStyle: string; // risk style preset id
  showMatrix: boolean;
  caption: string;
}

// ------------------------------------------------------- style and page ----

/** 'merge': put tasks that follow each other on one row (T1.3/T1.4), then compress. */
export type FitStrategy = 'none' | 'compress' | 'merge' | 'scale' | 'split';

export type PaperId = 'a4' | 'a3' | 'a5' | 'b5' | 'letter' | 'legal' | 'tabloid' | 'custom';

export interface PageSettings {
  paper: PaperId;
  /** Size in mm when paper = 'custom' (either way round; orientation decides). */
  custom: { w: number; h: number };
  orientation: 'portrait' | 'landscape';
  /** Margins in mm, should match the proposal document. */
  margins: { top: number; right: number; bottom: number; left: number };
  fontSizePt: number;
  /** Funder minimum; fitting never goes below this. */
  minFontSizePt: number;
  /** Row height as a multiple of the font size. */
  rowHeight: number;
  /** 0 = automatic. */
  labelWidthMm: number;
  useShortTitles: boolean;
  fit: FitStrategy;
  showHeading: boolean;
}

export interface HeaderSettings {
  top: 'projectYear' | 'calendarYear' | 'none';
  /** Add "(Oct 27 to Sep 28)" after "Year 1". */
  topDates: boolean;
  bottom: 'index' | 'calendar';
}

export interface StyleSettings {
  themeId: string;
  paletteId: string;
  /** Show labels on bars (theme default when undefined). */
  barLabels?: 'none' | 'right' | 'inside';
  milestonePlacement: 'inline' | 'ownRow';
  showDependencies: boolean;
  extraColumns: ('lead' | 'start' | 'end' | 'duration')[];
}

export interface LegendSettings {
  show: boolean;
  elements: boolean;
  milestones: boolean;
  deliverables: boolean;
  events: boolean;
  abbreviations: boolean;
  note: string;
}

/** Captions of the extra tables (deliverables, milestones, person-months). */
export interface TableSettings {
  deliverables: { caption: string };
  milestones: { caption: string };
  effort: { caption: string };
}

export interface ProjectMeta {
  title: string;
  acronym: string;
  author: string;
  institution: string;
  /** "YYYY-MM" */
  startDate: string;
}

export interface Project {
  schemaVersion: number;
  meta: ProjectMeta;
  mode: Mode;
  timeUnit: TimeUnit;
  /** Number of periods (in timeUnit). */
  duration: number;
  wps: WorkPackage[];
  tasks: Task[];
  milestones: Milestone[];
  deliverables: Deliverable[];
  events: ProjectEvent[];
  shaded: ShadedPeriod[];
  abbreviations: Abbreviation[];
  partners: Partner[];
  risks: Risk[];
  riskSettings: RiskSettings;
  tables: TableSettings;
  style: StyleSettings;
  header: HeaderSettings;
  page: PageSettings;
  legend: LegendSettings;
}
