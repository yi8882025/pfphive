// Copy and ICU checks only: no provider, storage, email, or DB access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createTranslator } = require('next-intl');
const locales = ['en', 'zh', 'es', 'pt', 'vi', 'ja'];
const firstWord = {
  en: 'Yes.',
  zh: '要。',
  es: 'Sí.',
  pt: 'Sim.',
  vi: 'Có.',
  ja: 'はい。',
};
const refund = {
  en: 'Failed generations return the full charge.',
  zh: '生成失败全额退回该张扣除的积分。',
  es: 'Si falla, se devuelve el importe completo.',
  pt: 'Se falhar, o valor integral é devolvido.',
  vi: 'Nếu lỗi, toàn bộ tín dụng đã trừ được hoàn lại.',
  ja: '生成に失敗した分は全額返還されます。',
};
const removed = {
  en: 'Failed images are refunded automatically.',
  zh: '生成失败自动退回积分。',
  es: 'Si falla una imagen, sus créditos se devuelven.',
  pt: 'Imagens que falham têm os créditos devolvidos.',
  vi: 'Ảnh bị lỗi được tự động hoàn tín dụng.',
  ja: '生成に失敗した分は自動返還されます。',
};
const result = [];
for (const locale of locales) {
  const base = `src/config/locale/messages/${locale}`;
  const apparel = JSON.parse(fs.readFileSync(`${base}/apparel.json`, 'utf8'));
  const t = createTranslator({ locale, messages: apparel });
  assert(apparel.tool.processing.charge.includes('plural,'));
  const charges = [1, 2].map((cost) => t('tool.processing.charge', { cost }));
  assert(!charges.some((text) => /\{|\}/.test(text)));
  assert(charges[0].includes('1') && charges[1].includes('2'));
  const costCopy = {};
  for (const key of [
    'cost_line',
    'try_again_note',
    'cost_short',
    'batch.price',
  ]) {
    assert(
      key
        .split('.')
        .reduce((value, part) => value[part], apparel.tool)
        .includes('{cost, plural,')
    );
    costCopy[key] = [1, 2].map((cost) =>
      t(`tool.${key}`, { cost, count: cost, total: cost * cost })
    );
    assert(!costCopy[key].some((text) => /\{|\}/.test(text)));
    if (['en', 'es', 'pt'].includes(locale)) {
      assert(apparel.tool.processing.charge.includes('one {'));
      assert(
        costCopy[key][0].includes(locale === 'en' ? '1 credit' : '1 crédito')
      );
      assert(
        costCopy[key][1].includes(locale === 'en' ? '2 credits' : '2 créditos')
      );
    }
  }
  if (locale === 'en')
    assert.deepEqual(charges, ['1 credit per image', '2 credits per image']);
  if (['es', 'pt'].includes(locale)) {
    assert(charges[0].includes('1 crédito'));
    assert(charges[1].includes('2 créditos'));
  }
  for (const name of ['ghost-mannequin', 'flat-lay']) {
    const page = JSON.parse(
      fs.readFileSync(`${base}/pages/${name}.json`, 'utf8')
    );
    assert.equal(page.pricing.body.split(refund[locale]).length - 1, 1);
    assert(!page.pricing.body.includes(removed[locale]));
  }
  const pricing = JSON.parse(
    fs.readFileSync(`${base}/pages/pricing.json`, 'utf8')
  );
  assert(pricing.faq.items[3].answer.startsWith(firstWord[locale]));
  assert(
    pricing.faq.items[3].answer.includes('1') &&
      pricing.faq.items[3].answer.includes('2')
  );
  for (const item of pricing.page.sections.pricing.items) {
    const text = item.features[0];
    assert(
      text.includes(String(item.credits)) &&
        text.includes(String(item.credits / 2))
    );
    if (locale === 'zh')
      assert.equal(
        text,
        `基础：${item.credits} 张 · 标准：${item.credits / 2} 张`
      );
    else if (locale === 'ja')
      assert.equal(
        text,
        `基本：${item.credits}枚 · 標準：${item.credits / 2}枚`
      );
    else assert(/: \d+/.test(text));
  }
  if (locale === 'zh')
    for (const file of [
      'apparel.json',
      'pages/index.json',
      'pages/pricing.json',
      'pages/ghost-mannequin.json',
      'pages/flat-lay.json',
    ])
      assert(!/[。！？；] +/.test(fs.readFileSync(`${base}/${file}`, 'utf8')));
  result.push({ locale, charges, retryAnswer: pricing.faq.items[3].answer });
}
console.log(
  JSON.stringify({ passed: true, apiCostUsd: 0, locales: result }, null, 2)
);
