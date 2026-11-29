import { checkoutToolReturn } from '@/shared/lib/tool-return';
import {
  imageIdFromCheckoutInfo,
  SINGLE_IMAGE_PRODUCT_ID,
} from '@/shared/lib/single-image';
import { markExpiredWaffoCheckoutForReview } from '@/shared/models/waffo-checkout';
import { findOrderByOrderNo } from '@/shared/models/order';
import { getUserInfo } from '@/shared/models/user';
import { orderAnalyticsPurchase } from '@/shared/lib/order-analytics';
import {
  getPaymentService,
  handleCheckoutSuccess,
} from '@/shared/services/payment';

export async function GET(req: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const user = await getUserInfo();
  if (!user)
    return Response.json(
      { message: 'Authentication required' },
      { status: 401, headers }
    );
  const orderNo = new URL(req.url).searchParams.get('order_no');
  const order = orderNo ? await findOrderByOrderNo(orderNo) : undefined;
  if (!order || order.userId !== user.id)
    return Response.json(
      { message: 'Order not found' },
      { status: 404, headers }
    );
  if (order.paymentProvider === 'waffo') {
    try {
      const provider = (await getPaymentService()).getProvider('waffo');
      if (provider)
        await handleCheckoutSuccess({
          order,
          session: await provider.getPaymentSession({
            sessionId: order.orderNo,
          }),
        });
    } catch {
      // Preserve the last committed state. A reconciliation error never means paid.
      console.error('Waffo status reconciliation pending');
    }
  }
  await markExpiredWaffoCheckoutForReview(order);
  const current = (await findOrderByOrderNo(order.orderNo))!;
  const statuses: Record<string, string> = {
    paid: 'paid',
    failed: 'failed',
    completed: 'failed',
    refunded: 'refunded',
    manual_review: 'manual_review',
  };
  return Response.json(
    {
      status: statuses[current.status] || 'pending',
      ...(current.productId === SINGLE_IMAGE_PRODUCT_ID
        ? { imageTaskId: imageIdFromCheckoutInfo(current.checkoutInfo) }
        : {}),
      returnTo:
        current.status === 'paid'
          ? checkoutToolReturn(current.checkoutInfo)
          : undefined,
      credits: current.status === 'paid' ? current.creditsAmount || 0 : 0,
      currency: current.currency,
      amount: current.amount,
      analyticsPurchase: orderAnalyticsPurchase(current),
    },
    { headers }
  );
}
