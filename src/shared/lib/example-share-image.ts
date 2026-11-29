import { getTranslations } from 'next-intl/server';

import { envConfigs } from '@/config';
import { shotExamples } from '@/config/apparel-examples';
import type { ApparelTool } from '@/config/apparel';

/** Localized social preview from our public, generated sample garments. */
export async function exampleShareImage(
  tool: ApparelTool,
  locale: string,
  exampleId = tool === 'ghost' ? 'P2G' : 'P2F'
) {
  const [example] = shotExamples([exampleId]);
  if (!example?.after?.startsWith('/examples/')) {
    throw new Error(`Missing public share sample: ${exampleId}`);
  }
  const t = await getTranslations({ locale, namespace: 'apparel.example' });
  return {
    url: new URL(example.after, envConfigs.app_url).toString(),
    width: example.width || 1024,
    height: example.height || 1024,
    alt: t('after_alt', {
      garment: t(`cases.${example.id}.garment`),
      output: t(`output.${example.tool}`),
    }),
  };
}
