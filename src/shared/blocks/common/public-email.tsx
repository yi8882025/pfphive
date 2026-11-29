import type { ReactNode } from 'react';

import { envConfigs } from '@/config';

const subjects = {
  report: '?subject=Content%20report',
  catalog: '?subject=Catalog%20photo%20question',
} as const;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character]!;
  });
}

/** Only the configured public support address can enter the HTML payload. */
export function PublicEmail({
  textOnly = false,
  subject,
  className,
  children,
}: {
  textOnly?: boolean;
  subject?: keyof typeof subjects;
  className?: string;
  children?: ReactNode;
}) {
  const email = envConfigs.support_email;
  if (!email) return null;
  const suffix = subject ? subjects[subject] || '' : '';

  // Keep rich labels/icons in React. Static, layout-free marker spans bracket
  // the entire link in the HTML stream consumed by Cloudflare.
  if (children) {
    return (
      <>
        <span hidden dangerouslySetInnerHTML={{ __html: '<!--email_off-->' }} />
        <a className={className} href={`mailto:${email}${suffix}`}>
          {children}
        </a>
        <span
          hidden
          dangerouslySetInnerHTML={{ __html: '<!--/email_off-->' }}
        />
      </>
    );
  }

  const escapedEmail = escapeHtml(email);
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{
        __html: `<!--email_off-->${textOnly ? escapedEmail : `<a href="mailto:${escapedEmail}${suffix}">${escapedEmail}</a>`}<!--/email_off-->`,
      }}
    />
  );
}
