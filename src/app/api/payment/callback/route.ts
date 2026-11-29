import { recordEvent } from '@/shared/services/user-events';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import {
  PURCHASE_COOKIE,
  PLAUSIBLE_PURCHASE_COOKIE,
} from '@/shared/lib/purchase-analytics';
import { orderAnalyticsPurchase } from '@/shared/lib/order-analytics';

import { envConfigs } from '@/config';
import { PaymentType } from '@/extensions/payment/types';
import { findOrderByOrderNo } from '@/shared/models/order';
import { getUserInfo } from '@/shared/models/user';
import {
  getPaymentService,
  handleCheckoutSuccess,
} from '@/shared/services/payment';

export async function GET(req: Request) {
  let redirectUrl = '';

  try {
    // get callback params
    const { searchParams } = new URL(req.url);
    const orderNo = searchParams.get('order_no');

    if (!orderNo) {
      throw new Error('invalid callback params');
    }

    // get sign user
    const user = await getUserInfo();
    if (!user || !user.email) {
      throw new Error('no auth, please sign in');
    }

    // get order
    const order = await findOrderByOrderNo(orderNo);
    if (!order) {
      throw new Error('order not found');
    }

    // validate order and user
    if (
      (!order.paymentSessionId && order.paymentProvider !== 'waffo') ||
      !order.paymentProvider
    ) {
      throw new Error('invalid order');
    }

    if (order.userId !== user.id) {
      throw new Error('order and user not match');
    }

    if (searchParams.get('cancel') === '1') {
      await recordEvent({
        id: `cancel:${orderNo}`,
        kind: 'checkout_cancel',
        userId: user.id,
        detail: { orderNo, provider: order.paymentProvider },
      });
      return Response.redirect(`${envConfigs.app_url}/pricing`);
    }
    const paymentService = await getPaymentService();

    const paymentProvider = paymentService.getProvider(order.paymentProvider);
    if (!paymentProvider) {
      throw new Error('payment provider not found');
    }

    // get payment session
    const session = await paymentProvider.getPaymentSession({
      sessionId:
        order.paymentProvider === 'waffo'
          ? order.orderNo
          : order.paymentSessionId!,
    });

    // console.log('callback payment session', session);

    await handleCheckoutSuccess({
      order,
      session,
    });
    try {
      const settled = await findOrderByOrderNo(orderNo);
      if (settled && orderAnalyticsPurchase(settled)) {
        for (const name of [PURCHASE_COOKIE, PLAUSIBLE_PURCHASE_COOKIE]) {
          (await cookies()).set(name, orderNo, {
            path: '/',
            maxAge: 3600,
            sameSite: 'lax',
            secure: true,
          });
        }
      }
    } catch {
      /* Analytics cannot interrupt a reconciled payment return. */
    }

    redirectUrl =
      order.callbackUrl ||
      (order.paymentType === PaymentType.SUBSCRIPTION
        ? `${envConfigs.app_url}/settings/billing`
        : `${envConfigs.app_url}/settings/payments`);
  } catch (e: any) {
    console.error('Payment callback could not be reconciled');
    redirectUrl = `${envConfigs.app_url}/pricing`;
  }

  redirect(redirectUrl);
}
