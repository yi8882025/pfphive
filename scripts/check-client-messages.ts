import ts from 'typescript';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  pickClientMessages,
  sharedClientNamespaces,
} from '../src/core/i18n/client-messages';

// Run from the repository root: pnpm exec tsx scripts/check-client-messages.ts
const root = process.cwd();
const localeRoot = join(root, 'src/config/locale/messages');
const files = (path: string): string[] =>
  readdirSync(path, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(path, e.name)) : [join(path, e.name)]
  );
const namespaces = [
  ...new Set(
    files(join(root, 'src'))
      .filter((f) => f.endsWith('.tsx'))
      .flatMap((f) =>
        [
          ...readFileSync(f, 'utf8').matchAll(/namespaces=\{\[([\s\S]*?)\]\}/g),
        ].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((k) => k[1]))
      )
  ),
];
for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
  const messages: any = {};
  for (const base of files(join(localeRoot, 'en')).filter((f) =>
    f.endsWith('.json')
  )) {
    const relative = base.slice(join(localeRoot, 'en').length + 1);
    const localPath = join(localeRoot, locale, relative);
    const local = JSON.parse(
      readFileSync(existsSync(localPath) ? localPath : base, 'utf8')
    );
    const keys = relative.replace(/\.json$/, '').split('/');
    let target = messages;
    for (const key of keys.slice(0, -1)) target = target[key] ??= {};
    target[keys.at(-1)!] = local;
  }
  const baseline = JSON.stringify(messages);
  const shared = pickClientMessages(messages, sharedClientNamespaces);
  assert.equal(shared.admin, undefined);
  assert.equal(shared.settings, undefined);
  assert.equal(shared.pages, undefined);
  for (const namespace of namespaces)
    pickClientMessages(messages, [...sharedClientNamespaces, namespace]);
  assert.equal(
    JSON.stringify(messages),
    baseline,
    'message selection must not mutate request config'
  );
  assert.throws(() => pickClientMessages(messages, ['missing.namespace']));
  console.log(
    JSON.stringify({
      locale,
      namespacesChecked: namespaces.length,
      sharedBytes: Buffer.byteLength(JSON.stringify(shared)),
    })
  );
}

// This placement manifest describes mounted client consumers. Every new client
// translator must be assigned a route here. It is checked against actual JSX
// provider arrays, not a second copy of the selected message namespaces.
const landing = 'src/app/[locale]/(landing)/layout.tsx';
const tool = 'src/themes/default/pages/tool-page.tsx';
const keyword = 'src/themes/default/pages/keyword-page.tsx';
const home = 'src/themes/default/pages/home.tsx';
const examples = 'src/app/[locale]/(landing)/examples/page.tsx';
const pricing = 'src/app/[locale]/(landing)/pricing/page.tsx';
const settings = 'src/app/[locale]/(landing)/settings/layout.tsx';
const admin = 'src/app/[locale]/(admin)/layout.tsx';
const placements: Record<string, string[][]> = {
  'src/themes/default/blocks/header.tsx': [[landing]],
  'src/themes/default/blocks/site/apparel-tool.tsx': [[tool], [keyword]],
  'src/themes/default/blocks/site/apparel-batch.tsx': [[tool], [keyword]],
  'src/themes/default/blocks/site/studio-canvas.tsx': [
    [tool],
    [keyword],
    ['src/themes/default/pages/recolor-page.tsx'],
    ['src/themes/default/pages/onmodel-page.tsx'],
    ['src/app/[locale]/(landing)/my-images/page.tsx'],
  ],
  'src/themes/default/blocks/site/result-viewer.tsx': [
    [tool],
    [keyword],
    ['src/themes/default/pages/recolor-page.tsx'],
    ['src/themes/default/pages/onmodel-page.tsx'],
    ['src/app/[locale]/(landing)/my-images/page.tsx'],
  ],
  'src/themes/default/blocks/site/hero-compare.tsx': [[home]],
  'src/themes/default/blocks/site/recolor-tool.tsx': [
    ['src/themes/default/pages/recolor-page.tsx'],
  ],
  'src/themes/default/blocks/site/onmodel-tool.tsx': [
    ['src/themes/default/pages/onmodel-page.tsx'],
  ],
  'src/themes/default/blocks/site/tool-kit.tsx': [
    ['src/themes/default/pages/recolor-page.tsx'],
    ['src/themes/default/pages/onmodel-page.tsx'],
  ],
  'src/themes/default/blocks/site/example-pair.tsx': [[home], [examples]],
  'src/themes/default/blocks/site/examples-gallery.tsx': [[examples]],
  'src/themes/default/blocks/site/example-viewer.tsx': [[home], [examples]],
  'src/themes/default/blocks/site/garment-stages.tsx': [[home], [examples]],
  'src/themes/default/blocks/site/credit-packs.tsx': [[pricing]],
  'src/themes/default/blocks/site/delete-image-button.tsx': [
    ['src/app/[locale]/(landing)/my-images/page.tsx'],
  ],
  'src/shared/blocks/common/image-uploader.tsx': [
    [tool],
    [keyword],
    [settings],
    [admin],
  ],
  'src/shared/blocks/dashboard/apimart-balance.tsx': [[admin]],
  'src/shared/blocks/payment/payment-result.tsx': [
    ['src/app/[locale]/(landing)/payment/result/page.tsx'],
  ],
  // Root shared messages cover the sign/payment/sidebar consumers on all routes.
};
const sharedConsumers = [
  'sign-in',
  'sign-in-form',
  'sign-up',
  'sign-up-form',
  'sign-modal',
  'sign-user',
  'social-providers',
  'verify-email',
].map((name) => `src/shared/blocks/sign/${name}.tsx`);
sharedConsumers.push(
  'src/shared/blocks/payment/payment-modal.tsx',
  'src/shared/blocks/payment/payment-providers.tsx',
  'src/shared/blocks/dashboard/sidebar-user.tsx'
);
for (const path of sharedConsumers) placements[path] = [[]];
// ShipAny's old pricing block is not mounted by this site's current pages.
// Keep its namespace visible in the inventory; don't send unused template copy.
const unmounted = new Set(['src/themes/default/blocks/pricing.tsx']);
const providers = (paths: string[]) => [
  ...sharedClientNamespaces,
  ...paths.flatMap((path) =>
    [
      ...readFileSync(join(root, path), 'utf8').matchAll(
        /namespaces=\{\[([\s\S]*?)\]\}/g
      ),
    ].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((k) => k[1]))
  ),
];
const covers = (selected: string[], path: string) =>
  selected.some(
    (namespace) => path === namespace || path.startsWith(namespace + '.')
  );
let consumers = 0;
let clientComponents = 0;
for (const file of files(join(root, 'src')).filter((f) =>
  /\.[jt]sx?$/.test(f)
)) {
  const source = readFileSync(file, 'utf8');
  const client = /^\s*['"]use client['"];/.test(source);
  // Shared hook modules can execute inside a client importer without a directive.
  const hookModule = /export function use[A-Z][\s\S]*useTranslations\(/.test(
    source
  );
  if (!client && !hookModule) continue;
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const hooks: { namespace: string; keys: string[] }[] = [];
  function walk(
    node: ts.Node,
    bindings = new Map<string, (typeof hooks)[number]>()
  ) {
    // Functions can reuse translator names (Header and MenuPanel both use t).
    const scope = ts.isFunctionLike(node) ? new Map(bindings) : bindings;
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(tree) === 'useTranslations'
    ) {
      const arg = node.initializer.arguments[0];
      assert(
        arg && ts.isStringLiteral(arg),
        `Use a literal namespace for ${file}`
      );
      const hook = { namespace: arg.text, keys: [] as string[] };
      hooks.push(hook);
      scope.set(node.name.text, hook);
    }
    if (ts.isCallExpression(node)) {
      const name = ts.isIdentifier(node.expression)
        ? node.expression.text
        : ts.isPropertyAccessExpression(node.expression) &&
            ts.isIdentifier(node.expression.expression)
          ? node.expression.expression.text
          : '';
      const hook = scope.get(name);
      if (hook) {
        const arg = node.arguments[0];
        const key =
          arg && ts.isStringLiteral(arg)
            ? arg.text
            : arg && ts.isTemplateExpression(arg)
              ? arg.head.text.replace(/\.$/, '')
              : '';
        // Dynamic keys require the containing namespace (or literal prefix).
        hook.keys.push(key ? `${hook.namespace}.${key}` : hook.namespace);
      }
    }
    ts.forEachChild(node, (child) => walk(child, scope));
  }
  walk(tree);
  if (!hooks.length) continue;
  consumers++;
  if (client) clientComponents++;
  const relative = file.slice(root.length + 1);
  if (unmounted.has(relative)) {
    console.log(
      JSON.stringify({
        client: relative,
        mounted: false,
        namespaces: hooks.map((h) => h.namespace),
      })
    );
    continue;
  }
  const locations = placements[relative];
  assert(
    locations,
    `Unmapped client translator: ${relative}. Add its actual provider placement.`
  );
  for (const location of locations) {
    const selected = providers(location);
    for (const hook of hooks) {
      for (const path of hook.keys.length ? hook.keys : [hook.namespace])
        assert(
          covers(selected, path),
          `${relative}: ${path} is missing from ${location.join(', ') || 'root'}`
        );
    }
  }
  console.log(
    JSON.stringify({
      client: relative,
      namespaces: [...new Set(hooks.map((h) => h.namespace))],
      placements: locations,
    })
  );
}
// TrialText takes server-resolved text and has no translation hook. Generation
// logs also render on the server; they must not inflate the admin client payload.
assert(
  !readFileSync(
    join(root, 'src/themes/default/blocks/site/trial-text.tsx'),
    'utf8'
  ).includes('useTranslations')
);
assert(
  !readFileSync(
    join(root, 'src/shared/blocks/dashboard/generation-log.tsx'),
    'utf8'
  ).includes("'use client'")
);
console.log(
  JSON.stringify({
    clientComponentsChecked: clientComponents,
    clientConsumersChecked: consumers,
  })
);
