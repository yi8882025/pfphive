// Sends every URL in the live sitemap to IndexNow (Bing, Yandex, Seznam,
// Naver share submissions). Run after a production deploy:
//   node scripts/indexnow-submit.mjs https://www.ghostmannequintool.com
// The key file public/<key>.txt must be live at the site root.
const site = (process.argv[2] || process.env.SITE_URL || '').replace(/\/$/, '');
const key = 'f59d3c4f209e19fc59af7cb1c845e912';

if (!/^https:\/\//.test(site)) {
  console.error('usage: node scripts/indexnow-submit.mjs https://<site>');
  process.exit(1);
}

const keyRes = await fetch(`${site}/${key}.txt`);
if (!keyRes.ok || (await keyRes.text()).trim() !== key) {
  console.error(`key file ${site}/${key}.txt is not live; not submitting`);
  process.exit(1);
}

const sitemap = await (await fetch(`${site}/sitemap.xml`)).text();
const host = new URL(site).host;
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1].trim())
  .filter((u) => new URL(u).host === host);

if (urls.length === 0) {
  console.error('no URLs found in the sitemap');
  process.exit(1);
}

// one request takes up to 10,000 URLs
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host,
    key,
    keyLocation: `${site}/${key}.txt`,
    urlList: urls.slice(0, 10000),
  }),
});

console.log(`IndexNow: ${urls.length} URLs, HTTP ${res.status}`);
// 200 = accepted, 202 = accepted, key validation pending
if (res.status !== 200 && res.status !== 202) {
  console.error(await res.text());
  process.exit(1);
}
