/** Never send pending, sandbox or unverified settlement amounts to marketing analytics. */
// New instrumentation must not turn old order revisits into current-period revenue.
export const PURCHASE_ANALYTICS_STARTED_AT = Date.parse('2026-11-04T04:52:03Z');
export function orderAnalyticsPurchase(order: {
  status: string;
  orderNo: string;
  productId?: string | null;
  paymentEnvironment?: string | null;
  paymentAmount?: number | null;
  paymentCurrency?: string | null;
  paidAt?: Date | null;
}) {
  if (
    order.status !== 'paid' ||
    !order.paidAt ||
    order.paidAt.getTime() < PURCHASE_ANALYTICS_STARTED_AT ||
    order.paymentEnvironment !== 'prod' ||
    !Number.isSafeInteger(order.paymentAmount) ||
    order.paymentAmount! < 0 ||
    !/^[A-Za-z]{3}$/.test(order.paymentCurrency || '')
  )
    return null;
  return {
    transaction_id: order.orderNo,
    value: order.paymentAmount! / 100,
    currency: order.paymentCurrency!.toUpperCase(),
    item_id: order.productId || 'clothing-image',
  };
}
