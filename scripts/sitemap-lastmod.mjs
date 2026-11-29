/** Commit verifiable content dates; Vercel's shallow checkout cannot derive them.
 * Run after text changes: node scripts/sitemap-lastmod.mjs
 * CI guard (full Git history): node scripts/sitemap-lastmod.mjs --check
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const locales = ['en', 'zh', 'es', 'pt', 'vi', 'ja'];
const messagePages = {
  '/': 'index',
  '/ghost-mannequin': 'ghost-mannequin',
  '/flat-lay': 'flat-lay',
  '/ai-fashion-model': 'ai-fashion-model',
  '/clothes-color-changer': 'clothes-color-changer',
  '/use-cases': 'use-cases',
  '/examples': 'examples',
  '/pricing': 'pricing',
  '/ghost-mannequin-app': 'ghost-mannequin-app',
  '/about': 'about',
  '/contact': 'contact',
  '/guides': 'guides',
};
const generatedFile = 'src/config/sitemap-lastmod.json';
const mdx = (base, locale) =>
  locale === 'en' ? `${base}.mdx` : `${base}.${locale}.mdx`;
// Preserve the published dates from the first synchronized GEO release.
const imported = 'b202fccaa80504715cd0140dabef863e98a3220a';
const importedDates = JSON.parse(
  execFileSync('git', ['show', imported + ':' + generatedFile], {
    encoding: 'utf8',
  })
);
const knownDates = new Map();
export function factSignature(file, text) {
  // Keyword pages consume only these tool-copy fields, not the tool page's
  // metadata, examples, FAQ or editorial sections.
  if (/\/pages\/(ghost-mannequin|flat-lay)\.json$/.test(file)) {
    const { h1, sign_in, limit_note, input_notes } = JSON.parse(text);
    return JSON.stringify({ h1, sign_in, limit_note, input_notes });
  }
  if (file.endsWith('/pages/pricing.json')) {
    return JSON.stringify(
      JSON.parse(text)
        .page.sections.pricing.items.filter((i) => i.group === 'one-time')
        .map(({ product_id, amount, credits, valid_days }) => ({
          product_id,
          amount,
          credits,
          valid_days,
        }))
    );
  }
  if (file === 'src/config/apparel.ts') {
    const standard = text.match(/standard:\s*\{[\s\S]*?\n\s*\}/)?.[0];
    const resolution = standard?.match(/resolution:\s*['"]([^'"]+)['"]/i)?.[1];
    const credits = standard?.match(/creditsPerImage:\s*(\d+)/)?.[1];
    const shortEdge = text.match(/shortEdge:\s*(\d+)/)?.[1];
    if (!resolution || !credits || !shortEdge)
      return JSON.stringify({ legacySource: text });
    return JSON.stringify({ resolution, credits, shortEdge });
  }
  if (file.endsWith('trial-policy.ts'))
    return JSON.stringify(
      [...text.matchAll(/TRIAL_(?:CREDITS|STANDARD_LIMIT)\s*=\s*(\d+)/g)].map(
        (m) => m[0]
      )
    );
  if (file.endsWith('single-image.ts'))
    return text.match(/SINGLE_IMAGE_AMOUNT\s*=\s*(\d+)/)?.[0] || '';
  return text;
}
function lastChanged(file, factsOnly = false, faqSlug = '') {
  if (!existsSync(file)) return null;
  const key = `${file}:${factsOnly}:${faqSlug}`;
  if (knownDates.has(key)) return knownDates.get(key);
  const signature = (text) => {
    if (faqSlug)
      return JSON.stringify(
        JSON.parse(text).find((item) => item.slug === faqSlug)
      );
    return factsOnly ? factSignature(file, text) : text;
  };
  const current = signature(readFileSync(file, 'utf8'));
  const dirty = execFileSync(
    'git',
    ['--literal-pathspecs', 'status', '--porcelain', '--', file],
    {
      encoding: 'utf8',
    }
  ).trim();
  const show = (revision) => {
    try {
      return execFileSync('git', ['show', `${revision}:${file}`], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      return null;
    }
  };
  let date;
  const head = show('HEAD');
  if (dirty && (head === null || signature(head) !== current))
    date = new Date().toISOString();
  else if (!factsOnly && !faqSlug)
    date = execFileSync(
      'git',
      [
        '--literal-pathspecs',
        'log',
        '-1',
        '--format=%cI',
        imported + '..HEAD',
        '--',
        file,
      ],
      {
        encoding: 'utf8',
      }
    ).trim();
  else {
    const commits = execFileSync(
      'git',
      [
        '--literal-pathspecs',
        'log',
        '--format=%H %cI',
        imported + '..HEAD',
        '--',
        file,
      ],
      { encoding: 'utf8' }
    )
      .trim()
      .split('\n')
      .filter(Boolean);
    for (const entry of commits) {
      const [sha, stamp] = entry.split(' '),
        before = show(`${sha}^`),
        after = show(sha);
      if (
        after !== null &&
        (before === null || signature(after) !== signature(before))
      ) {
        date = stamp;
        break;
      }
    }
  }
  const normalized = date
    ? new Date(date).toISOString().replace(/\.\d+Z$/, 'Z')
    : null;
  knownDates.set(key, normalized);
  return normalized;
}

// Only dependencies that supply substantive visible copy, example metadata or
// task links. Styling, build time, billing implementation and this script itself
// never bump every URL. Keep legal/about/contact dates independent of tool copy.
export function contentDependencies(path, locale, file, keyword = false) {
  const deps = [file];
  if (path === '/ghost-mannequin-app') {
    deps.push(
      'src/app/[locale]/(landing)/ghost-mannequin-app/page.tsx',
      'src/config/apparel-copy-facts.ts',
      'src/config/locale/messages/en/pages/pricing.json',
      'src/config/apparel.ts',
      'src/shared/lib/trial-policy.ts',
      'src/shared/lib/single-image.ts'
    );
  }
  if (
    (path === '/pricing' && locale !== 'zh') ||
    path === '/batch-clothing-photo-editor'
  )
    deps.push('src/config/generation-budgets.ts');
  const examples =
    keyword ||
    ['/', '/ghost-mannequin', '/flat-lay', '/examples'].includes(path);
  if (examples)
    deps.push(
      `src/config/locale/messages/${locale}/apparel.json`,
      'src/config/apparel-examples.ts'
    );
  if (['/', '/ghost-mannequin', '/examples'].includes(path))
    deps.push(
      'src/config/apparel-examples-v3.ts',
      `src/config/locale/messages/${locale}/pages/examples.json`
    );
  if (keyword)
    deps.push(
      'src/themes/default/pages/keyword-page.tsx',
      `src/config/locale/messages/${locale}/pages/ghost-mannequin.json`,
      `src/config/locale/messages/${locale}/pages/flat-lay.json`
    );
  if (
    keyword ||
    ['/', '/ghost-mannequin', '/flat-lay', '/pricing', '/examples'].includes(
      path
    )
  ) {
    deps.push('src/config/apparel-copy-facts.ts');
    // Once a page uses facts, its rendered numbers also depend on these files.
    deps.push(
      'src/config/apparel.ts',
      'src/shared/lib/trial-policy.ts',
      'src/shared/lib/single-image.ts',
      'src/config/locale/messages/en/pages/pricing.json'
    );
  }
  if (locale === 'en' && ['/', '/pricing', '/ghost-mannequin'].includes(path)) {
    deps.push(
      'src/app/[locale]/(landing)' + (path === '/' ? '' : path) + '/page.tsx'
    );
  }
  return [...new Set(deps)];
}
export function createLastmods() {
  const out = {};
  const add = (path, locale, file, keyword = false) => {
    if (!existsSync(file)) return;
    const dates = contentDependencies(path, locale, file, keyword)
      .map((dependency) =>
        lastChanged(
          dependency,
          dependency !== file &&
            [
              `src/config/locale/messages/${locale}/pages/ghost-mannequin.json`,
              `src/config/locale/messages/${locale}/pages/flat-lay.json`,
              'src/config/apparel.ts',
              'src/shared/lib/trial-policy.ts',
              'src/shared/lib/single-image.ts',
              'src/config/locale/messages/en/pages/pricing.json',
            ].includes(dependency)
        )
      )
      .filter(Boolean)
      .sort();
    if (importedDates[locale + ':' + path])
      dates.push(importedDates[locale + ':' + path]);
    dates.sort();
    if (dates.length) out[`${locale}:${path}`] = dates.at(-1);
  };
  for (const locale of locales) {
    for (const [path, name] of Object.entries(messagePages))
      add(
        path,
        locale,
        `src/config/locale/messages/${locale}/pages/${name}.json`
      );
    for (const name of [
      'privacy-policy',
      'terms-of-service',
      'acceptable-use-policy',
    ])
      add(`/${name}`, locale, `content/pages/${mdx(name, locale)}`);
    const dir = `src/config/locale/keywords/${locale}`;
    if (existsSync(dir))
      for (const file of readdirSync(dir))
        if (file.endsWith('.json'))
          add(`/${file.slice(0, -5)}`, locale, `${dir}/${file}`, true);
  }
  const batch = '/batch-clothing-photo-editor';
  add(batch, 'en', 'src/app/[locale]/(landing)' + batch + '/page.tsx');
  const helpFile = 'src/config/clothing-help.json';
  const questions = JSON.parse(readFileSync(helpFile, 'utf8'));
  add('/help', 'en', helpFile);
  for (const { slug } of questions) {
    const key = 'en:/help/' + slug;
    out[key] = lastChanged(helpFile, false, slug) || importedDates[key];
  }
  for (const file of readdirSync('content/pages/guides')) {
    const match = file.match(/^(.+?)(?:\.([a-z]{2}))?\.mdx$/);
    if (match)
      add(
        `/guides/${match[1]}`,
        match[2] || 'en',
        `content/pages/guides/${file}`
      );
  }
  for (const file of readdirSync('content/pages/compare')) {
    if (file.endsWith('.mdx'))
      add(
        `/compare/${file.slice(0, -4)}`,
        'en',
        `content/pages/compare/${file}`
      );
  }
  return Object.fromEntries(
    Object.entries(out).sort(([a], [b]) => a.localeCompare(b))
  );
}
export function staleEntries(expected, actual) {
  // Dates are content revisions, not build timestamps; compare calendar days
  // so generating before the content commit remains stable in CI.
  return Object.entries(expected)
    .filter(
      ([key, date]) =>
        !actual[key] || actual[key].slice(0, 10) < date.slice(0, 10)
    )
    .map(([key]) => key);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  let out = createLastmods();
  const scoped = process.argv.find((arg) => arg.startsWith('--paths='));
  if (scoped) {
    const keys = scoped.slice('--paths='.length).split(',');
    for (const key of keys) {
      if (!out[key]) throw new Error(`Unknown lastmod key: ${key}`);
    }
    const selected = Object.fromEntries(keys.map((key) => [key, out[key]]));
    out = process.argv.includes('--check')
      ? selected
      : Object.fromEntries(
          Object.entries({
            ...JSON.parse(readFileSync(generatedFile, 'utf8')),
            ...selected,
          }).sort(([a], [b]) => a.localeCompare(b))
        );
  }
  if (process.argv.includes('--check')) {
    const stale = staleEntries(
      out,
      JSON.parse(readFileSync(generatedFile, 'utf8'))
    );
    if (stale.length) {
      console.error('Stale sitemap dates:', stale.join(', '));
      process.exitCode = 1;
    } else console.log(`Verified ${Object.keys(out).length} content dates`);
  } else {
    writeFileSync(generatedFile, JSON.stringify(out, null, 2) + '\n');
    console.log(`${Object.keys(out).length} content dates written`);
  }
}
