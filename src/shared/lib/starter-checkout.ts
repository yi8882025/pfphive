export function starterCheckoutHref(
  locale: string,
  path: string,
  entry: string,
  mode = 'standard',
  product: 'starter' | 'single-image' = 'starter',
  imageId?: string
) {
  const prefix = locale === 'en' ? '' : `/${locale}`;
  const params = new URLSearchParams({
    checkout: product,
    entry,
    mode,
    from: path,
  });
  if (product === 'single-image' && imageId) params.set('image', imageId);
  return `${prefix}/pricing?${params}`;
}
