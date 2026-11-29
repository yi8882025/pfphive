import 'server-only';

import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

import {
  pickClientMessages,
  sharedClientNamespaces,
} from '@/core/i18n/client-messages';

export async function getClientMessages(namespaces: readonly string[] = []) {
  return pickClientMessages(await getMessages(), [
    ...sharedClientNamespaces,
    ...namespaces,
  ]);
}

/** Server translations remain complete; only these messages cross into the browser. */
export async function ClientMessages({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  return (
    <NextIntlClientProvider messages={await getClientMessages(namespaces)}>
      {children}
    </NextIntlClientProvider>
  );
}
