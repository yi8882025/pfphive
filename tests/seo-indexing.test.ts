import assert from 'node:assert/strict';
import test from 'node:test';
import {
  keywordPageAlternates,
  keywordPages,
} from '../src/config/keyword-pages';
import { locales } from '../src/config/locale';
import {
  isIndexed,
  languageAlternates,
  localizedUrl,
} from '../src/shared/lib/seo';

const exceptions = {
  ja: '/remove-hanger',
  vi: '/xoa-moc-treo-khoi-anh-quan-ao',
  pt: '/remover-cabide-foto-roupa',
};

test('only the three approved locale/path pairs bypass the topic noindex policy', () => {
  for (const [locale, path] of Object.entries(exceptions)) {
    assert.equal(isIndexed(path, locale), true);
    for (const other of ['es', 'ja', 'vi', 'pt'].filter((l) => l !== locale)) {
      assert.equal(isIndexed(path, other), false, `${other}:${path}`);
    }
  }
  assert.equal(isIndexed('/quitar-percha-foto-ropa', 'es'), false);
  for (const page of keywordPages.filter((p) =>
    ['es', 'ja', 'vi', 'pt'].includes(p.locale)
  )) {
    assert.equal(
      isIndexed(`/${page.slug}`, page.locale),
      exceptions[page.locale as keyof typeof exceptions] === `/${page.slug}`,
      `${page.locale}:${page.slug}`
    );
  }
});

test('core pages and full en/zh indexing keep their existing behavior', () => {
  for (const locale of locales) {
    for (const path of [
      '/',
      '/ghost-mannequin',
      '/flat-lay',
      '/ai-fashion-model',
      '/clothes-color-changer',
      '/pricing',
    ]) {
      assert.equal(isIndexed(path, locale), true, `${locale}:${path}`);
    }
    for (const path of [
      '/use-cases',
      '/examples',
      '/guides',
      '/about',
      '/contact',
      '/privacy-policy',
      '/unlisted-topic',
    ]) {
      assert.equal(
        isIndexed(path, locale),
        ['en', 'zh'].includes(locale),
        `${locale}:${path}`
      );
    }
  }
});

test('hanger hreflang is reciprocal across five indexed locales, with English x-default', () => {
  const expected = {
    en: localizedUrl('/remove-hanger-from-photo', 'en'),
    'zh-Hans': localizedUrl('/remove-hanger', 'zh'),
    ja: localizedUrl(exceptions.ja, 'ja'),
    vi: localizedUrl(exceptions.vi, 'vi'),
    'pt-BR': localizedUrl(exceptions.pt, 'pt'),
    'x-default': localizedUrl('/remove-hanger-from-photo', 'en'),
  };
  for (const page of keywordPages.filter(
    (p) => p.group === 'remove-hanger' && p.locale !== 'es'
  )) {
    assert.deepEqual(languageAlternates(keywordPageAlternates(page)), expected);
  }
});
