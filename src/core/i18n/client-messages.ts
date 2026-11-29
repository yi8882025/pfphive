import type { AbstractIntlMessages } from 'next-intl';

// Shared sign-in and payment dialogs can appear inside any local provider.
export const sharedClientNamespaces = [
  'common.sign',
  'common.payment',
  'common.purchase',
  'common.toast',
] as const;

/** Pick explicit message paths without sending unrelated server translations. */
export function pickClientMessages(
  messages: AbstractIntlMessages,
  namespaces: readonly string[]
): AbstractIntlMessages {
  const selected: AbstractIntlMessages = {};
  for (const namespace of namespaces) {
    const keys = namespace.split('.');
    let value: string | AbstractIntlMessages = messages;
    for (const key of keys) {
      if (typeof value === 'string' || value[key] === undefined) {
        throw new Error(`Missing client message namespace: ${namespace}`);
      }
      value = value[key];
    }
    let target = selected;
    for (const key of keys.slice(0, -1)) {
      target[key] ??= {};
      target = target[key] as AbstractIntlMessages;
    }
    target[keys[keys.length - 1]] = value;
  }
  return selected;
}
