/** Escape user text for LaTeX. */
export function tex(s: string): string {
  return s
    .replace(/\\/g, '\u0000')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\u0000/g, '\\textbackslash{}')
    .replace(/…/g, '\\ldots{}')
    .replace(/ /g, '~')
    .replace(/–/g, '--')
    .replace(/—/g, '---')
    .replace(/→/g, '$\\rightarrow$')
    .replace(/×/g, '$\\times$')
    .replace(/</g, '\\textless{}')
    .replace(/>/g, '\\textgreater{}');
}

/** Compact number for TikZ coordinates. */
export function num(v: number, digits = 3): string {
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  return Object.is(r, -0) ? '0' : String(r);
}
