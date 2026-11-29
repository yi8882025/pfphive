import { aspectRatios } from './apparel';

export const englishAspectRatios = new Intl.ListFormat('en', { type: 'disjunction' }).format(aspectRatios).replace(', or ', ' or ');
