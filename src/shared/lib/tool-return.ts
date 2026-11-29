/** Exact local tool routes only: no query, fragment, encoding or normalization. */
export function safeToolReturn(value: unknown): string | undefined {
  if (typeof value !== 'string' || /\s/.test(value)) return;
  return /^\/(?:(?:zh|es|pt|vi|ja)\/)?(?:ghost-mannequin|flat-lay|clothes-color-changer|ai-fashion-model)$/.test(
    value
  )
    ? value
    : undefined;
}
export function checkoutToolReturn(info: string | null | undefined) {
  try {
    return safeToolReturn(JSON.parse(info || '{}').returnTo);
  } catch {
    return undefined;
  }
}
