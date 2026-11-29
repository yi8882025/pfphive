import type { ApparelExample } from '@/config/apparel-examples';

export const garmentCategories = [
  't-shirt',
  'hoodie',
  'denim-jacket',
  'dress',
  'jeans',
  'knit-sweater',
  'polo',
  'button-down-shirt',
  'puffer-jacket',
  'trench-coat',
  'cardigan',
  'shorts',
  'skirt',
  'romper',
  'tank-top',
  'joggers',
  'sweatshirt',
  'blazer',
  'silk-blouse',
  'leather-jacket',
  'knit-dress',
  'waistcoat',
  'jumpsuit',
  'track-top',
  'tunic',
  'other',
] as const;
export type GarmentCategory = (typeof garmentCategories)[number];
export function categoryOf(example: ApparelExample): GarmentCategory {
  if (example.category) return example.category;
  const value = example.garment.toLowerCase();
  if (value.includes('polo')) return 'polo';
  if (value.includes('hoodie')) return 'hoodie';
  if (value.includes('jeans')) return 'jeans';
  if (value.includes('dress')) return 'dress';
  if (value.includes('knit') || value.includes('sweater'))
    return 'knit-sweater';
  if (value.includes('denim')) return 'denim-jacket';
  if (value.includes('jacket')) return 'other';
  if (value.includes('t-shirt')) return 't-shirt';
  if (value.includes('button-down') || value.includes('shirt'))
    return 'button-down-shirt';
  return 'other';
}
export function garmentGroups(examples: ApparelExample[]) {
  const groups = new Map<string, ApparelExample[]>();
  for (const example of examples) {
    const match = example.id.match(/^[PCD]\d+/);
    if (!match) continue;
    const key = match[0];
    groups.set(key, [...(groups.get(key) || []), example]);
  }
  return [...groups.entries()].filter(
    ([, items]) =>
      items.some((e) => e.tool === 'ghost') &&
      items.some((e) => e.tool === 'flatlay') &&
      items.every((e) => e.before === items[0].before)
  );
}

export function backgroundOf(example: ApparelExample) {
  if (example.background) return example.background;
  return (
    ({ F2: 'lightgray', F4: 'wood', F6: 'linen' } as const)[
      example.id as 'F2' | 'F4' | 'F6'
    ] || 'white'
  );
}
