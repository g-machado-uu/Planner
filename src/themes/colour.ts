// Colours are stored as 6-digit hex without '#', so they can go straight into
// LaTeX (\definecolor{..}{HTML}{..}), OOXML and ODF.

export function normHex(h: string | undefined | null, fallback = '808080'): string {
  if (!h) return fallback;
  const s = h.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^[0-9a-fA-F]{3}$/.test(s)) return s.split('').map((c) => c + c).join('').toUpperCase();
  return fallback;
}

function rgb(h: string): [number, number, number] {
  const s = normHex(h);
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

function hex(r: number, g: number, b: number): string {
  return [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** `amount` of `a` mixed with (1-amount) of `b`, like xcolor's a!amount!b. */
export function mix(a: string, b: string, amount: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const t = Math.max(0, Math.min(1, amount));
  return hex(r1 * t + r2 * (1 - t), g1 * t + g2 * (1 - t), b1 * t + b2 * (1 - t));
}

/** Tint towards white: tint(c, 0.28) == xcolor c!28. */
export const tint = (c: string, amount: number) => mix(c, 'FFFFFF', amount);
/** Shade towards black: shade(c, 0.65) == xcolor c!65!black. */
export const shade = (c: string, amount: number) => mix(c, '000000', amount);

export function luminance(c: string): number {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white, whichever reads better on `bg`. */
export function textOn(bg: string): string {
  return luminance(bg) > 0.4 ? '1A1A1A' : 'FFFFFF';
}

/** Grey of similar perceived lightness, kept within a printable range. */
export function toGrey(c: string): string {
  const l = Math.sqrt(luminance(c));
  const v = Math.round(0x38 + l * (0xb0 - 0x38));
  return hex(v, v, v);
}
