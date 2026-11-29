/**
 * Clothes color changer examples: a ghost mannequin result recoloured by
 * the live pipeline (GPT Image 2.5 ext 1K, the server prompt, calibration
 * and the white background painted back), 2026-10-06. Captions and the
 * difference notes live in pages/clothes-color-changer.json under
 * examples.items, keyed by id. How they were made: docs/example-sources.md.
 */
export interface RecolorExample {
  id: string;
  before: string;
  after: string;
  hex: string;
  method: 'swatch' | 'hex';
}

export const recolorExamples: RecolorExample[] = [
  {
    id: 'R1',
    before: '/examples/d14-ghost.jpg',
    after: '/examples/r1-recolor.jpg',
    hex: '#C8A0A0',
    method: 'swatch',
  },
  {
    id: 'R2',
    before: '/examples/d13-ghost.jpg',
    after: '/examples/r2-recolor.jpg',
    hex: '#B5885A',
    method: 'hex',
  },
  {
    id: 'R3',
    before: '/examples/d1-ghost.jpg',
    after: '/examples/r3-recolor.jpg',
    hex: '#9CAF88',
    method: 'hex',
  },
];
