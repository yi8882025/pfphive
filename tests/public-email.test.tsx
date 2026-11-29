import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { envConfigs } from '../src/config';
import { PublicEmail } from '../src/shared/blocks/common/public-email';

test('public email brackets the address and mailto link with Cloudflare comments', () => {
  const html = renderToStaticMarkup(<PublicEmail />);
  assert(
    html.includes(
      `<!--email_off--><a href="mailto:${envConfigs.support_email}">${envConfigs.support_email}</a><!--/email_off-->`
    )
  );
  assert(
    renderToStaticMarkup(<PublicEmail subject="report" />).includes(
      '?subject=Content%20report'
    )
  );
  assert(
    renderToStaticMarkup(<PublicEmail textOnly />).includes(
      `<!--email_off-->${envConfigs.support_email}<!--/email_off-->`
    )
  );
});

test('rich email labels retain link classes, children and fixed mail subject', () => {
  const html = renderToStaticMarkup(
    <PublicEmail subject="catalog" className="link-u w-fit text-sm">
      <span>Support</span>
    </PublicEmail>
  );
  assert(html.indexOf('<!--email_off-->') < html.indexOf('<a '));
  assert(html.indexOf('<!--/email_off-->') > html.indexOf('</a>'));
  assert(html.includes('class="link-u w-fit text-sm"'));
  assert(
    html.includes(
      `href="mailto:${envConfigs.support_email}?subject=Catalog%20photo%20question"`
    )
  );
  assert(html.includes('<span>Support</span>'));
});

test('abnormal configured email is escaped and cannot inject markup or attributes', () => {
  const original = envConfigs.support_email;
  try {
    envConfigs.support_email = `x"'><script>alert(1)</script>&<!--/email_off-->`;
    for (const props of [{}, { textOnly: true }, { children: 'Support' }]) {
      const html = renderToStaticMarkup(<PublicEmail {...props} />);
      assert(!html.includes('<script>'));
      assert(html.includes('&lt;script&gt;'));
      assert(html.includes('&amp;'));
      assert.equal(html.split('<!--/email_off-->').length, 2);
    }
    envConfigs.support_email = '';
    assert.equal(renderToStaticMarkup(<PublicEmail />), '');
  } finally {
    envConfigs.support_email = original;
  }
});
