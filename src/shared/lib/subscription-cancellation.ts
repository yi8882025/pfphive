/** Existing channels retain their active/trialing cancellation policy. */
export function canCancelSubscription(subscription: {
  status: string;
  paymentProvider: string;
}) {
  return (
    subscription.status === 'active' ||
    subscription.status === 'trialing' ||
    (subscription.paymentProvider === 'waffo' &&
      subscription.status === 'past_due')
  );
}
