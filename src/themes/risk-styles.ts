import { textOn, tint } from './colour';

export interface RiskStyle {
  id: string;
  name: string;
  headFill: string | null;
  headText: string;
  /** Strength of the colour in L/I cells (1 = solid). */
  levelTint: number;
  ratingTint: number;
  zebra: string | null;
  rules: 'booktabs' | 'grid';
  ruleColour: string;
}

export const RISK_STYLES: RiskStyle[] = [
  { id: 'professional', name: 'Professional (navy header)', headFill: '1F3864', headText: 'FFFFFF', levelTint: 0.35, ratingTint: 1, zebra: null, rules: 'grid', ruleColour: 'BFBFBF' },
  { id: 'soft', name: 'Soft traffic light', headFill: 'DCE6F1', headText: '1F1F1F', levelTint: 0.4, ratingTint: 0.55, zebra: 'F7F7F7', rules: 'grid', ruleColour: 'D0D0D0' },
  { id: 'booktabs', name: 'Minimal (booktabs)', headFill: null, headText: '000000', levelTint: 0.3, ratingTint: 0.45, zebra: null, rules: 'booktabs', ruleColour: '000000' },
  { id: 'warm', name: 'Warm', headFill: 'C55A11', headText: 'FFFFFF', levelTint: 0.35, ratingTint: 0.8, zebra: 'FBF3EC', rules: 'grid', ruleColour: 'E2C4AE' },
];

export function getRiskStyle(id: string): RiskStyle {
  return RISK_STYLES.find((s) => s.id === id) ?? RISK_STYLES[0];
}

/** Background and text colour of a table cell in a given style (shared by
 *  every table renderer). `row` is the body row index. */
export function cellColours(
  cell: { fill?: string; strength?: 'level' | 'rating' },
  st: RiskStyle,
  row: number,
  totals = false,
): { fill?: string; text: string } {
  if (cell.fill) {
    const fill = tint(cell.fill, cell.strength === 'rating' ? st.ratingTint : st.levelTint);
    return { fill, text: textOn(fill) };
  }
  if (totals) return { fill: st.rules === 'booktabs' ? undefined : (st.zebra ?? 'F2F2F2'), text: '1A1A1A' };
  return { fill: st.zebra && row % 2 === 1 ? st.zebra : undefined, text: '1A1A1A' };
}
