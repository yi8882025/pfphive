import { envConfigs } from '@/config';
import {
  apparelExamples,
  heroExampleIds,
  shotExamples,
} from '@/config/apparel-examples';
import { loadUseCases } from '@/config/keyword-pages';
import { loadMessages } from '@/core/i18n/request';

// Accept only original JPG paths from the static public sample catalog.
// Uploads, database records, provider URLs and signed URLs are never inputs.
const samplePath = /^\/examples\/[a-z0-9-]+\.jpg$/;

export function sampleImageUrls(ids: string[]): string[] {
  return [...new Set(shotExamples(ids).flatMap((e) => [e.before!, e.after!]))]
    .filter((path) => samplePath.test(path))
    .map((path) => new URL(path, envConfigs.app_url).toString());
}

/** Samples available in the page's gallery and interactive comparisons. */
export async function sitemapImages(path: string, locale: string) {
  if (path === '/examples') {
    return sampleImageUrls(apparelExamples.map((e) => e.id));
  }
  if (!['/', '/ghost-mannequin', '/flat-lay'].includes(path)) return [];

  const useCases = await loadUseCases(locale);
  if (path === '/') {
    const content = await loadMessages('pages/index', locale);
    return sampleImageUrls([
      ...heroExampleIds,
      ...content.examples.ids,
      ...content.tools.items.map((item: { example: string }) => item.example),
      ...useCases.map((u) => u.page.example),
    ]);
  }

  const tool = path === '/ghost-mannequin' ? 'ghost' : 'flatlay';
  const content = await loadMessages(`pages${path}`, locale);
  return sampleImageUrls([
    ...content.examples.items.flatMap((item: { ids: string[] }) => item.ids),
    ...useCases.filter((u) => u.page.tool === tool).map((u) => u.page.example),
  ]);
}
