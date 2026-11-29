/**
 * AI fashion model examples: published ghost mannequin results dressed on
 * library models by the live pipeline (GPT Image 2.5 ext 1K, the server
 * prompt, 3:4), 2026-10-07. Captions and difference notes live in
 * pages/ai-fashion-model.json under examples.items, keyed by id. How they
 * were made: docs/example-sources.md.
 */
export interface OnModelExample {
  id: string;
  before: string;
  after: string;
  model: string;
}

export const onModelExamples: OnModelExample[] = [
  {
    id: 'O1',
    before: '/examples/d14-ghost.jpg',
    after: '/examples/o1-onmodel.jpg',
    model: 'w20-1',
  },
  {
    id: 'O2',
    before: '/examples/p3-ghost.jpg',
    after: '/examples/o2-onmodel.jpg',
    model: 'm35-2',
  },
  {
    id: 'O3',
    before: '/examples/d1-ghost.jpg',
    after: '/examples/o3-onmodel.jpg',
    model: 'g7-1',
  },
  {
    id: 'O4',
    before: '/examples/d16-ghost.jpg',
    after: '/examples/o4-onmodel.jpg',
    model: 'wp-2',
  },
];
