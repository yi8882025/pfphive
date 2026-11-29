import { processingModes } from './apparel';
import pricing from './locale/messages/en/pages/pricing.json';

// Display-only purchase examples; checkout and credit rules are unchanged.
const packs = pricing.page.sections.pricing.items.filter(
  (item) => item.group === 'one-time'
);
const examples = [
  { photos: 10, ids: ['credits-20'] },
  { photos: 40, ids: ['credits-60'] },
  { photos: 200, ids: ['credits-150', 'credits-60', 'credits-20'] },
  { photos: 1000, ids: ['credits-2400'] },
];
export const generationBudgets = examples.map(({ photos, ids }) => {
  const selected = ids.map((id) => {
    const pack = packs.find((item) => item.product_id === id);
    if (!pack) throw new Error(`Missing budget pack: ${id}`);
    return pack;
  });
  return {
    photos,
    ids,
    generations:
      selected.reduce((sum, pack) => sum + pack.credits, 0) /
      processingModes.standard.creditsPerImage,
    amount: selected.reduce((sum, pack) => sum + pack.amount, 0),
  };
});
export const usdBudget = (amount: number) => `$${(amount / 100).toFixed(2)}`;
export const budget200Price = usdBudget(
  generationBudgets.find((row) => row.photos === 200)!.amount
);
