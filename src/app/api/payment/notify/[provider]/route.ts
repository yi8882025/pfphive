import { settleRefund } from '@/shared/models/refund';
import { settleWaffoSession } from '@/shared/models/waffo-payment';
import type { WaffoSession } from '@/extensions/payment/waffo';
import {
  PaymentEventType,
  PaymentType,
  SubscriptionCycleType,
} from '@/extensions/payment/types';
import {
  findOrderByOrderNo,
  findOrderByTransactionId,
  OrderStatus,
} from '@/shared/models/order';
import { findSubscriptionByProviderSubscriptionId } from '@/shared/models/subscription';
import {
  getPaymentService,
  handleCheckoutSuccess,
  handleSubscriptionCanceled,
  handleSubscriptionRenewal,
  handleSubscriptionUpdated,
} from '@/shared/services/payment';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await params;

    if (!provider) {
      throw new Error('provider is required');
    }

    const paymentService = await getPaymentService();
    const paymentProvider = paymentService.getProvider(provider);
    if (!paymentProvider) {
      throw new Error('payment provider not found');
    }

    // get payment event from webhook notification
    const event = await paymentProvider.getPaymentEvent({ req });
    if (!event) {
      throw new Error('payment event not found');
    }

    if (provider === 'waffo') {
      await settleWaffoSession(event.paymentSession as WaffoSession);
      return Response.json({ message: 'success' });
    }

    if (event.eventType === PaymentEventType.PAYMENT_REFUNDED && event.refund) {
      const receipt = event.refund;
      const refundedOrder = receipt.orderNo
        ? await findOrderByOrderNo(receipt.orderNo)
        : receipt.transactionId
          ? await findOrderByTransactionId({
              transactionId: receipt.transactionId,
              paymentProvider: provider,
            })
          : undefined;
      if (!refundedOrder || refundedOrder.paymentProvider !== provider)
        throw new Error('Refund order unavailable');
      await settleRefund(refundedOrder.orderNo, receipt);
      return Response.json({ message: 'success' });
    }

    // a verified event the site doesn't act on (refunds, failed captures,
    // types we don't map) gets a 200: an error would only make the provider
    // retry it for days
    const eventType = event.eventType;
    const handled: (PaymentEventType | undefined)[] = [
      PaymentEventType.CHECKOUT_SUCCESS,
      PaymentEventType.PAYMENT_SUCCESS,
      PaymentEventType.SUBSCRIBE_UPDATED,
      PaymentEventType.SUBSCRIBE_CANCELED,
    ];
    if (!handled.includes(eventType)) {
      console.log(
        `payment notify ignored: ${event.eventResult?.event_type || eventType}`
      );
      return Response.json({ message: 'ignored' });
    }

    // payment session
    const session = event.paymentSession;
    if (!session) {
      throw new Error('payment session not found');
    }

    // console.log('notify payment session', session);

    if (eventType === PaymentEventType.CHECKOUT_SUCCESS) {
      // one-time payment or subscription first payment
      const orderNo = session.metadata.order_no;

      if (!orderNo) {
        throw new Error('order no not found');
      }

      const order = await findOrderByOrderNo(orderNo);
      if (!order) {
        throw new Error('order not found');
      }

      let checkoutSession = session;
      if (
        provider === "paypal" &&
        event.eventResult.event_type === "CHECKOUT.ORDER.APPROVED"
      ) {
        const paypalOrderId = event.eventResult.resource?.id;
        if (
          !paypalOrderId ||
          order.paymentProvider !== "paypal" ||
          order.paymentType !== PaymentType.ONE_TIME ||
          order.paymentSessionId !== paypalOrderId ||
          order.userId !== session.metadata?.user_id ||
          order.amount !== session.paymentInfo?.paymentAmount ||
          order.currency.toUpperCase() !==
            session.paymentInfo?.paymentCurrency?.toUpperCase()
        ) {
          throw new Error("PayPal approval does not match the local order");
        }
        if (
          order.status !== OrderStatus.CREATED &&
          order.status !== OrderStatus.PENDING
        ) {
          return Response.json({ message: "ignored" });
        }
        // Read the current PayPal order and use the same capture key as the browser callback.
        checkoutSession = await paymentProvider.getPaymentSession({
          sessionId: paypalOrderId,
        });
      }
      await handleCheckoutSuccess({
        order,
        session: checkoutSession,
      });
    } else if (eventType === PaymentEventType.PAYMENT_SUCCESS) {
      // handle subscription payment or one-time payment
      if (session.subscriptionId && session.subscriptionInfo) {
        // Find existing subscription in database
        const existingSubscription =
          await findSubscriptionByProviderSubscriptionId({
            provider: provider,
            subscriptionId: session.subscriptionId,
          });

        if (existingSubscription) {
          // Determine if this is a renewal or first payment
          const subscriptionCycleType =
            session.paymentInfo?.subscriptionCycleType;
          const transactionId = session.paymentInfo?.transactionId;

          // Method 1: Use subscriptionCycleType if available (Stripe, Creem, PayPal all provide this)
          if (subscriptionCycleType) {
            if (subscriptionCycleType === SubscriptionCycleType.CREATE) {
              console.log(
                `Subscription ${session.subscriptionId}: subscriptionCycleType is CREATE, ` +
                  'skipping PAYMENT_SUCCESS as this is the first payment (already handled)'
              );
              return Response.json({ message: 'success' });
            }

            if (subscriptionCycleType === SubscriptionCycleType.RENEWAL) {
              // Idempotency check: skip if transaction already processed
              if (transactionId) {
                const existingOrder = await findOrderByTransactionId({
                  transactionId,
                  paymentProvider: provider,
                });
                if (existingOrder) {
                  console.log(
                    `Subscription ${session.subscriptionId}: transaction ${transactionId} already processed, skipping`
                  );
                  return Response.json({ message: 'success' });
                }
              }

              console.log(
                `Subscription ${session.subscriptionId}: subscriptionCycleType is RENEWAL, treating as RENEWAL`
              );

              await handleSubscriptionRenewal({
                subscription: existingSubscription,
                session,
              });
              return Response.json({ message: 'success' });
            }
          }

          // Method 2: Fall back to transactionId-based idempotency check
          // If subscriptionCycleType is not available, check if this transaction already exists
          if (transactionId) {
            const existingOrder = await findOrderByTransactionId({
              transactionId,
              paymentProvider: provider,
            });
            if (existingOrder) {
              console.log(
                `Subscription ${session.subscriptionId}: transaction ${transactionId} already processed, skipping`
              );
              return Response.json({ message: 'success' });
            }

            // Transaction not found - treat as renewal (subscription exists but transaction is new)
            console.log(
              `Subscription ${session.subscriptionId}: new transaction ${transactionId}, treating as RENEWAL`
            );

            await handleSubscriptionRenewal({
              subscription: existingSubscription,
              session,
            });
          } else {
            console.log(
              `Subscription ${session.subscriptionId}: no subscriptionCycleType and no transactionId, cannot determine if renewal`
            );
          }
        } else {
          // Subscription not in database - this might be first payment
          // But first payment should be handled via CHECKOUT_SUCCESS or SUBSCRIBE_UPDATED
          console.log(
            `Subscription ${session.subscriptionId} not found in database, ` +
              `subscriptionCycleType: ${session.paymentInfo?.subscriptionCycleType}, ` +
              'not handling via PAYMENT_SUCCESS'
          );
        }
      } else {
        // handle one-time payment
        const orderNo = session.metadata?.order_no;

        if (!orderNo) {
          console.log(
            'one-time payment: order_no not found in metadata, skipping'
          );
          return Response.json({ message: 'success' });
        }

        const order = await findOrderByOrderNo(orderNo);
        if (!order) {
          throw new Error('order not found');
        }

        // handleCheckoutSuccess has idempotency check and optimistic lock
        await handleCheckoutSuccess({
          order,
          session,
        });
      }
    } else if (eventType === PaymentEventType.SUBSCRIBE_UPDATED) {
      // only handle subscription update
      if (!session.subscriptionId || !session.subscriptionInfo) {
        throw new Error('subscription id or subscription info not found');
      }

      const existingSubscription =
        await findSubscriptionByProviderSubscriptionId({
          provider: provider,
          subscriptionId: session.subscriptionId,
        });
      if (!existingSubscription) {
        throw new Error('subscription not found');
      }

      await handleSubscriptionUpdated({
        subscription: existingSubscription,
        session,
      });
    } else if (eventType === PaymentEventType.SUBSCRIBE_CANCELED) {
      // only handle subscription cancellation
      if (!session.subscriptionId || !session.subscriptionInfo) {
        throw new Error('subscription id or subscription info not found');
      }

      const existingSubscription =
        await findSubscriptionByProviderSubscriptionId({
          provider: provider,
          subscriptionId: session.subscriptionId,
        });
      if (!existingSubscription) {
        throw new Error('subscription not found');
      }

      await handleSubscriptionCanceled({
        subscription: existingSubscription,
        session,
      });
    } else {
      console.log('not handle other event type: ' + eventType);
    }

    return Response.json({
      message: 'success',
    });
  } catch (err: any) {
    console.error('Payment notification could not be processed');
    return Response.json(
      {
        message: 'Payment notification could not be processed',
      },
      {
        status: 500,
      }
    );
  }
}
