/** Coarse discovery only: Stripe decides whether a payable wallet actually exists. */
export function canCheckApplePay(scope: {
  isSecureContext?: boolean;
  ApplePaySession?: { canMakePayments: () => boolean };
  navigator?: {
    userAgent?: string;
    platform?: string;
    maxTouchPoints?: number;
  };
}) {
  if (scope.isSecureContext !== true) return false;
  try {
    if (scope.ApplePaySession)
      return scope.ApplePaySession.canMakePayments() === true;
    // Some iOS browsers don't expose the native API. Let Stripe perform its own check.
    const browser = scope.navigator;
    return (
      /iPhone|iPad|iPod/.test(browser?.userAgent || '') ||
      (browser?.platform === 'MacIntel' && (browser.maxTouchPoints || 0) > 1)
    );
  } catch {
    return false;
  }
}
