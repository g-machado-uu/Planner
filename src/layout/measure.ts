// Deterministic text measurement from Helvetica AFM widths (Arial and
// Liberation Sans are metric-compatible). Using metrics instead of the DOM
// keeps the layout identical in the browser, in tests and in every exporter.

const REG =
  '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584';
const BOLD =
  '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584';

const reg = REG.split(',').map(Number);
const bold = BOLD.split(',').map(Number);

export const PT_TO_MM = 25.4 / 72;

export type FontKind = 'sans' | 'serif';

/** Width of `text` in mm at `sizePt`. */
export function textWidth(text: string, sizePt: number, isBold = false, font: FontKind = 'sans'): number {
  const table = isBold ? bold : reg;
  let units = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c <= 126) units += table[c - 32];
    else if (c === 0xa0) units += table[0]; // no-break space
    else if (c === 0x2013) units += 556; // en dash
    else if (c === 0x2014) units += 1000;
    else if (c === 0x2192) units += 1000; // arrow
    else units += 600;
  }
  // Times is noticeably narrower than Helvetica.
  if (font === 'serif') units *= isBold ? 0.93 : 0.88;
  return (units / 1000) * sizePt * PT_TO_MM;
}

/** Longest prefix of `text` (plus an ellipsis) that fits in `maxMm`. */
export function truncate(text: string, maxMm: number, sizePt: number, isBold = false, font: FontKind = 'sans'): string {
  if (textWidth(text, sizePt, isBold, font) <= maxMm) return text;
  const chars = [...text];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textWidth(chars.slice(0, mid).join('') + '…', sizePt, isBold, font) <= maxMm) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? '' : chars.slice(0, lo).join('').trimEnd() + '…';
}
