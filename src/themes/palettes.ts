export interface Palette {
  id: string;
  name: string;
  colours: string[];
  note?: string;
}

export const PALETTES: Palette[] = [
  { id: 'office', name: 'Office', colours: ['ED7D31', '5B9BD5', '70AD47', 'FFC000', '4472C4', '9E480E', '264478', 'A5A5A5'] },
  {
    id: 'okabe',
    name: 'Colour-blind safe',
    colours: ['E69F00', '56B4E9', '009E73', 'D55E00', '0072B2', 'CC79A7', 'F0E442', '999999'],
    note: 'Okabe–Ito palette, distinguishable with common colour-vision deficiencies.',
  },
  { id: 'vivid', name: 'Vivid', colours: ['3B7DD8', '45A85A', '8E4FB5', 'F08A24', 'D9473B', '2AA6A0', 'C9A100', '6B7A8F'] },
  { id: 'pastel', name: 'Pastel', colours: ['8CB4E0', 'F4A582', '9CD3A8', 'C6A8DA', 'F7D57A', '8FD3CF', 'E8A1B8', 'B8B8B8'] },
  { id: 'teal', name: 'Teal', colours: ['1FB89A', '0F5E66', '58C8B4', '137A7F', '8FDCCB', '0B464C', '35A08C', '6E8E8C'] },
  { id: 'navy', name: 'Navy & gold', colours: ['1F3864', 'C9A227', '2E75B6', '8C6D1F', '5B7DB1', 'B4955A', '203040', '9A9A9A'] },
  { id: 'mono', name: 'Greyscale', colours: ['404040', '707070', '595959', '8C8C8C', '262626', 'A6A6A6', '4D4D4D', 'BFBFBF'] },
];

export function getPalette(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}
