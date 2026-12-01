// Gantt chart themes. A theme is only a bag of design tokens; the layout
// engine and every renderer (SVG, TikZ, Office) read the same tokens, so a new
// theme needs no renderer changes unless it introduces a new token value.

/** 'tiles': one rounded tile per period. 'dumbbell': thin line with round end caps. */
export type BarShape = 'rect' | 'rounded' | 'pill' | 'tiles' | 'dumbbell';
export type WpShape = BarShape | 'summary' | 'thin';
export type MarkerShape = 'diamond' | 'square' | 'circle' | 'triangle' | 'flag' | 'star';

export interface Theme {
  id: string;
  name: string;
  description: string;
  /** Palette applied when the user picks this theme. */
  palette: string;
  font: 'sans' | 'serif';
  header: {
    /** band: grey title cells; coloured: year cells take palette colours;
     *  plain: text only with a rule; */
    style: 'band' | 'coloured' | 'plain';
    fill: string;
    text: string;
    border: string;
    bold: boolean;
  };
  grid: {
    border: string | null;
    h: string | null;
    v: string | null;
    /** Stronger line at year boundaries. */
    vMajor: string | null;
    zebra: string | null;
    /** Rule above each WP group. */
    groupRule: string | null;
    /** Tinted rounded band behind each WP group (swimlanes). */
    lanes?: boolean;
  };
  wp: {
    shape: WpShape;
    /** 1 = solid colour; < 1 = tint. */
    tint: number;
    height: number; // fraction of row height
    labelBold: boolean;
    labelUpper: boolean;
    /** Label column colour: none / coloured text / filled banner (white text). */
    labelStyle: 'plain' | 'coloured' | 'banner';
    /** Coloured stripe at the far left of every row in the group. */
    stripe: boolean;
  };
  task: {
    shape: BarShape;
    tint: number;
    height: number;
    border: boolean;
    /** Grey track behind every bar (pill style), or empty tiles (tiles shape). */
    track: string | null;
    codeBold: boolean;
    /** Hatch task bars with a line pattern per work package (print themes). */
    hatch?: boolean;
  };
  /** 'outline': white tag with coloured border and text. */
  deliverable: { shape: 'cell' | 'square' | 'circle' | 'outline'; tint: number };
  milestone: {
    shape: MarkerShape;
    colour: string | null;
    size: number;
    labelBold: boolean;
    /** 'end' (default): at the end of the due period; 'centre': in the middle of it. */
    at?: 'end' | 'centre';
  };
  event: { fill: string; border: string };
  arrow: { colour: string | null; style: 'elbow' | 'straight'; width: number };
  barLabels: 'none' | 'right' | 'inside';
  /** Convert every colour to grey (print-safe themes). */
  greyscale?: boolean;
}

const classic: Theme = {
  id: 'classic',
  name: 'Proposal classic',
  description: 'Clean grid, quarter headings, bold work-package bands, deliverable cells and red milestone diamonds. Ideal for funding bodies.',
  palette: 'office',
  font: 'sans',
  header: { style: 'band', fill: 'EBEBEB', text: '1A1A1A', border: '8C8C8C', bold: true },
  grid: { border: '8C8C8C', h: 'D9D9D9', v: 'E0E0E0', vMajor: '8C8C8C', zebra: null, groupRule: null },
  wp: { shape: 'rect', tint: 1, height: 0.82, labelBold: true, labelUpper: false, labelStyle: 'plain', stripe: false },
  task: { shape: 'rect', tint: 0.28, height: 0.82, border: true, track: null, codeBold: true },
  deliverable: { shape: 'cell', tint: 1 },
  milestone: { shape: 'diamond', colour: 'C00000', size: 0.86, labelBold: true },
  event: { fill: 'FFFFFF', border: '737373' },
  arrow: { colour: '595959', style: 'elbow', width: 0.6 },
  barLabels: 'none',
};

const manager: Theme = {
  id: 'manager',
  name: 'Project manager',
  description: 'Summary bars with end caps, rounded task bars, labels next to bars and elbow dependency arrows.',
  palette: 'vivid',
  font: 'sans',
  header: { style: 'plain', fill: 'F4F5F7', text: '555555', border: 'C8CCD2', bold: false },
  grid: { border: null, h: 'ECEEF1', v: 'F0F1F3', vMajor: 'C8CCD2', zebra: null, groupRule: 'DADDE2' },
  wp: { shape: 'summary', tint: 1, height: 0.42, labelBold: true, labelUpper: true, labelStyle: 'plain', stripe: false },
  task: { shape: 'rounded', tint: 0.42, height: 0.62, border: true, track: null, codeBold: false },
  deliverable: { shape: 'square', tint: 1 },
  milestone: { shape: 'diamond', colour: null, size: 0.7, labelBold: false },
  event: { fill: 'FFFFFF', border: '8C8C8C' },
  arrow: { colour: '6E6E6E', style: 'elbow', width: 0.5 },
  barLabels: 'right',
};

const pill: Theme = {
  id: 'pill',
  name: 'Modern pill',
  description: 'Rounded bars on soft grey tracks, minimal grid. Good for posters, slides and student projects.',
  palette: 'teal',
  font: 'sans',
  header: { style: 'plain', fill: 'FFFFFF', text: '4D4D4D', border: 'FFFFFF', bold: false },
  grid: { border: null, h: null, v: null, vMajor: null, zebra: null, groupRule: null },
  wp: { shape: 'pill', tint: 1, height: 0.5, labelBold: true, labelUpper: true, labelStyle: 'coloured', stripe: false },
  task: { shape: 'pill', tint: 1, height: 0.56, border: false, track: 'ECECEC', codeBold: false },
  deliverable: { shape: 'circle', tint: 1 },
  milestone: { shape: 'circle', colour: null, size: 0.6, labelBold: true },
  event: { fill: 'FFFFFF', border: '8C8C8C' },
  arrow: { colour: '9A9A9A', style: 'elbow', width: 0.5 },
  barLabels: 'none',
};

const timeline: Theme = {
  id: 'timeline',
  name: 'Colour timeline',
  description: 'Colourful year headings, striped rows and square milestone markers.',
  palette: 'vivid',
  font: 'sans',
  header: { style: 'coloured', fill: 'F2F2F2', text: '333333', border: 'FFFFFF', bold: true },
  grid: { border: 'BFBFBF', h: null, v: 'E3E3E3', vMajor: 'BFBFBF', zebra: 'F6F7F9', groupRule: null },
  wp: { shape: 'rect', tint: 0.55, height: 0.64, labelBold: true, labelUpper: false, labelStyle: 'coloured', stripe: false },
  task: { shape: 'rect', tint: 0.35, height: 0.5, border: false, track: null, codeBold: true },
  deliverable: { shape: 'square', tint: 1 },
  milestone: { shape: 'square', colour: null, size: 0.6, labelBold: true },
  event: { fill: 'FFFFFF', border: '8C8C8C' },
  arrow: { colour: '8C8C8C', style: 'elbow', width: 0.5 },
  barLabels: 'none',
};

const bands: Theme = {
  id: 'bands',
  name: 'Phase banners',
  description: 'Each work package starts with a coloured banner and a stripe down the left; coloured arrows link tasks.',
  palette: 'vivid',
  font: 'sans',
  header: { style: 'band', fill: 'E7EAEE', text: '2B2B2B', border: 'B9BFC7', bold: true },
  grid: { border: 'B9BFC7', h: 'E4E7EB', v: 'EDEFF2', vMajor: 'B9BFC7', zebra: null, groupRule: '9AA2AD' },
  wp: { shape: 'summary', tint: 1, height: 0.38, labelBold: true, labelUpper: true, labelStyle: 'banner', stripe: true },
  task: { shape: 'rounded', tint: 0.85, height: 0.62, border: true, track: null, codeBold: true },
  deliverable: { shape: 'square', tint: 1 },
  milestone: { shape: 'diamond', colour: null, size: 0.72, labelBold: true },
  event: { fill: 'FFFFFF', border: '737373' },
  arrow: { colour: null, style: 'elbow', width: 0.6 },
  barLabels: 'right',
};

const mono: Theme = {
  id: 'mono',
  name: 'Monochrome print',
  description: 'Greyscale and high-contrast, for black-and-white printing or strict funder templates. Each work package gets its own hatch pattern, so they stay apart without colour.',
  palette: 'mono',
  font: 'serif',
  header: { style: 'band', fill: 'E6E6E6', text: '000000', border: '000000', bold: true },
  grid: { border: '000000', h: 'BFBFBF', v: 'D0D0D0', vMajor: '000000', zebra: null, groupRule: null },
  wp: { shape: 'rect', tint: 1, height: 0.7, labelBold: true, labelUpper: false, labelStyle: 'plain', stripe: false },
  task: { shape: 'rect', tint: 0.18, height: 0.7, border: true, track: null, codeBold: true, hatch: true },
  deliverable: { shape: 'cell', tint: 1 },
  milestone: { shape: 'diamond', colour: '000000', size: 0.8, labelBold: true },
  event: { fill: 'FFFFFF', border: '000000' },
  arrow: { colour: '000000', style: 'elbow', width: 0.5 },
  barLabels: 'none',
  greyscale: true,
};

const lanes: Theme = {
  id: 'lanes',
  name: 'Swimlanes',
  description:
    'Each work package is a tinted lane. Tasks are drawn as start-to-end lines with round caps, deliverables as tags and milestones as flags: easy to see who owns what and when each task begins and ends.',
  palette: 'vivid',
  font: 'sans',
  header: { style: 'plain', fill: 'FFFFFF', text: '3A3F47', border: 'C9CED6', bold: false },
  grid: { border: null, h: null, v: 'E9ECF0', vMajor: 'C9CED6', zebra: null, groupRule: null, lanes: true },
  wp: { shape: 'thin', tint: 1, height: 0.14, labelBold: true, labelUpper: false, labelStyle: 'coloured', stripe: false },
  task: { shape: 'dumbbell', tint: 1, height: 0.62, border: false, track: null, codeBold: true },
  deliverable: { shape: 'outline', tint: 1 },
  milestone: { shape: 'flag', colour: null, size: 0.8, labelBold: true },
  event: { fill: 'FFFFFF', border: '8C8C8C' },
  arrow: { colour: null, style: 'elbow', width: 0.5 },
  barLabels: 'right',
};

const tiles: Theme = {
  id: 'tiles',
  name: 'Period tiles',
  description:
    'One tile per period, filled when the task is active and pale when it is not. The effort in each quarter (or month) can be counted at a glance, and it stays readable in black and white.',
  palette: 'okabe',
  font: 'sans',
  header: { style: 'plain', fill: 'FFFFFF', text: '4D4D4D', border: 'FFFFFF', bold: true },
  grid: { border: null, h: null, v: null, vMajor: null, zebra: null, groupRule: null },
  wp: { shape: 'tiles', tint: 1, height: 0.72, labelBold: true, labelUpper: true, labelStyle: 'coloured', stripe: false },
  task: { shape: 'tiles', tint: 0.5, height: 0.72, border: false, track: 'EEF0F3', codeBold: true },
  deliverable: { shape: 'square', tint: 1 },
  milestone: { shape: 'star', colour: '263238', size: 0.78, labelBold: true, at: 'centre' },
  event: { fill: 'FFFFFF', border: '8C8C8C' },
  arrow: { colour: '9AA0A6', style: 'elbow', width: 0.5 },
  barLabels: 'none',
};

export const THEMES: Theme[] = [classic, manager, pill, timeline, bands, lanes, tiles, mono];

/** Line patterns, one per work package (cycled). */
export type Hatch = 'ne' | 'h' | 'nw' | 'v' | 'cross' | 'diag';
export const HATCHES: Hatch[] = ['ne', 'h', 'nw', 'v', 'cross', 'diag'];
/** Spacing between hatch lines and their width, in mm. */
export const HATCH_GAP = 1.15;
export const HATCH_WIDTH = 0.2;

export function hatchFor(t: Theme, pattern: number): Hatch | null {
  return t.task.hatch ? HATCHES[((pattern % HATCHES.length) + HATCHES.length) % HATCHES.length] : null;
}

/** Hatch line segments clipped to a rectangle (mm, y down). */
export function hatchSegments(kind: Hatch, x0: number, y0: number, w: number, h: number, gap = HATCH_GAP): [number, number, number, number][] {
  const x1 = x0 + w;
  const y1 = y0 + h;
  const out: [number, number, number, number][] = [];
  const diag = (dir: 1 | -1) => {
    // dir 1: x + y = c (rising to the right); dir -1: x - y = c (falling).
    const step = gap * Math.SQRT2;
    const cMin = dir === 1 ? x0 + y0 : x0 - y1;
    const cMax = dir === 1 ? x1 + y1 : x1 - y0;
    for (let c = cMin + step / 2; c < cMax; c += step) {
      const lo = dir === 1 ? Math.max(x0, c - y1) : Math.max(x0, c + y0);
      const hi = dir === 1 ? Math.min(x1, c - y0) : Math.min(x1, c + y1);
      if (hi - lo > 0.05) out.push(dir === 1 ? [lo, c - lo, hi, c - hi] : [lo, lo - c, hi, hi - c]);
    }
  };
  const hor = () => {
    for (let y = y0 + gap / 2; y < y1; y += gap) out.push([x0, y, x1, y]);
  };
  const ver = () => {
    for (let x = x0 + gap / 2; x < x1; x += gap) out.push([x, y0, x, y1]);
  };
  if (kind === 'ne' || kind === 'diag') diag(1);
  if (kind === 'nw' || kind === 'diag') diag(-1);
  if (kind === 'h' || kind === 'cross') hor();
  if (kind === 'v' || kind === 'cross') ver();
  return out;
}

/** Gap between period tiles (mm). */
export function tileGap(periodW: number): number {
  return Math.min(0.9, periodW * 0.14);
}

/** Where a milestone marker sits, as a column boundary plus mm offset, and
 *  how far it extends left/right of that point (mm). Shared by all renderers. */
export function milestoneAnchor(t: Theme, to: number, rowH: number, n = Infinity) {
  const s = rowH * t.milestone.size;
  if (t.milestone.at === 'centre') return { col: to - 0.5, dx: 0, left: s / 2, right: s / 2, s };
  // A flag points right; in the last period it is pulled inside the chart.
  if (t.milestone.shape === 'flag') return { col: to, dx: to >= n ? -(s * 0.7 + 0.3) : -0.25, left: 0.1, right: s * 0.7, s };
  return { col: to, dx: -(s / 2 + 0.15), left: s / 2, right: s / 2, s };
}

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? classic;
}

export const FONT_STACK = {
  // Arial first: metric-compatible with our Helvetica measurements and
  // understood by Word/OnlyOffice/LibreOffice SVG renderers.
  sans: 'Arial, Helvetica, sans-serif',
  serif: "'Times New Roman', Times, 'Liberation Serif', 'TeX Gyre Termes', serif",
};
