export const SINGLE_IMAGE_PRODUCT_ID = 'single-image';
export const SINGLE_IMAGE_AMOUNT = 50;

/** Server-owned binding survives provider-specific checkout parameter replacement. */
export function imageIdFromCheckoutInfo(
  raw: string | null | undefined
): string | undefined {
  try {
    const value = JSON.parse(raw || '{}').imageTaskId;
    return typeof value === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(value)
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}
