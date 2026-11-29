import {
  WaffoPancake,
  verifyWebhook,
  type WebhookEvent,
  type WebhookEventData,
} from '@waffo/pancake-ts';
import { createHash } from 'node:crypto';

import {
  PaymentInterval,
  PaymentStatus,
  type PaymentOrder,
  type PaymentProvider,
  type PaymentSession,
  type CheckoutSession,
  type PaymentEvent,
} from './types';

export type WaffoEnvironment = 'test' | 'prod';
export interface WaffoConfigs {
  environment: WaffoEnvironment;
  merchantId: string;
  storeId: string;
  enabled: boolean;
}
export interface WaffoAmount {
  subtotal?: string;
  total: string;
  taxAmount: string;
  currency?: string;
}
export interface WaffoRefund {
  id: string;
  status: string;
  pspAmountDetails?: { amount: string; currency: string };
}
export interface WaffoPayment {
  id: string;
  status: string;
  createdAt: string;
  pspAmountDetails?: { amount: string; currency: string };
  snapshotAmountDetails: WaffoAmount;
  refunds: WaffoRefund[];
}
export interface WaffoOrderSnapshot {
  id: string;
  status: string;
  testMode: boolean;
  updatedAt: string;
  store: { id: string };
  orderMerchantExternalId: string;
  merchantProvidedBuyerIdentity: string;
  onetimeProduct?: { id: string };
  subscriptionProduct?: { id: string };
  billingPeriod?: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  canceledAt?: string;
  payments: WaffoPayment[];
}
export interface WaffoSession extends PaymentSession {
  // Positive, scoped evidence from a successful merchant-side query of BOTH
  // order collections. An unavailable query must never look like an empty one.
  absentOrder?: {
    environment: WaffoEnvironment;
    storeId: string;
    orderNo: string;
  };
  waffo?: {
    environment: WaffoEnvironment;
    storeId: string;
    snapshot: WaffoOrderSnapshot;
    event?: WebhookEvent;
  };
}

export function paymentKey(...parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

// Waffo's money strings are display amounts (despite the API-reference preamble).
// Never round or parseFloat: reject unexpected precision and unsupported currencies.
export function moneyMinor(value: unknown, currency: string): number {
  const digits: Record<string, number> = {
    USD: 2,
    EUR: 2,
    GBP: 2,
    CAD: 2,
    AUD: 2,
    JPY: 0,
  };
  const precision = digits[currency.toUpperCase()];
  if (
    precision === undefined ||
    typeof value !== 'string' ||
    !/^\d+(\.\d+)?$/.test(value)
  )
    throw new Error('Invalid Waffo money');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > precision)
    throw new Error('Invalid Waffo money precision');
  const minor = Number(whole + fraction.padEnd(precision, '0'));
  if (!Number.isSafeInteger(minor))
    throw new Error('Invalid Waffo money range');
  return minor;
}

const paymentFields = `id status createdAt
  pspAmountDetails { amount currency }
  snapshotAmountDetails { currency subtotal total taxAmount }
  refunds { id status pspAmountDetails { amount currency } }`;
const commonOrderFields = `id status testMode updatedAt store { id }
  orderMerchantExternalId merchantProvidedBuyerIdentity
  payments { ${paymentFields} }`;

export class WaffoCheckoutValidationError extends Error {}

export class WaffoProvider implements PaymentProvider {
  readonly name = 'waffo';
  private client: WaffoPancake;
  constructor(
    public configs: WaffoConfigs,
    client?: WaffoPancake
  ) {
    if (!['test', 'prod'].includes(configs.environment))
      throw new Error('Explicit Waffo environment required');
    if (
      process.env.VERCEL_ENV === 'production' &&
      configs.environment !== 'prod'
    )
      throw new Error('Test payments are disabled on production deployments');
    // Never accept the private key from the DB config object or expose it via configs.
    const privateKey =
      process.env.WAFFO_PRIVATE_KEY || process.env.waffo_private_key;
    if (!client && !privateKey)
      throw new Error('Waffo server key is not configured');
    this.client =
      client ||
      new WaffoPancake({
        merchantId: configs.merchantId,
        privateKey: privateKey!,
        environment: configs.environment,
      });
  }
  async createPayment({
    order,
  }: {
    order: PaymentOrder;
  }): Promise<CheckoutSession> {
    if (!this.configs.enabled) throw new Error('Waffo checkout disabled');
    if (
      !order.orderNo ||
      !order.customer?.id ||
      !order.productId ||
      !order.price
    )
      throw new Error('Invalid checkout order');
    if (order.plan && order.plan.interval !== PaymentInterval.MONTH)
      throw new Error('Only monthly subscriptions are supported');
    try {
      const productField = order.plan
        ? 'subscriptionProduct'
        : 'onetimeProduct';
      const productResponse = await this.client.graphql.query<
        Record<
          string,
          {
            id: string;
            store: { id: string };
            status: string;
            billingPeriod?: string;
            prices: { currency: string; priceInfo: { amount: string } }[];
          }
        >
      >({
        query: `query ($id: String!) { ${productField}(id: $id) {
      id store { id } status ${order.plan ? 'billingPeriod' : ''}
      prices { currency priceInfo { amount } }
    } }`,
        variables: { id: order.productId },
      });
      const product = productResponse.data?.[productField];
      const price = product?.prices.find(
        (p) => p.currency.toUpperCase() === order.price!.currency.toUpperCase()
      );
      if (
        productResponse.errors?.length ||
        !product ||
        product.id !== order.productId ||
        product.store?.id !== this.configs.storeId ||
        product.status !== 'active' ||
        (order.plan && product.billingPeriod !== 'monthly') ||
        moneyMinor(price?.priceInfo.amount, order.price.currency) !==
          order.price.amount
      ) {
        throw new Error('Waffo product configuration mismatch');
      }
    } catch {
      throw new WaffoCheckoutValidationError(
        'Waffo product is not ready for checkout'
      );
    }
    const params = {
      productId: order.productId,
      currency: order.price.currency.toUpperCase(),
      buyerIdentity: order.customer.id,
      buyerEmail: order.customer.email,
      orderMerchantExternalId: order.orderNo,
      successUrl: order.successUrl,
      withTrial: false,
      metadata: { order_no: order.orderNo, user_id: order.customer.id },
    };
    const result = await this.client.checkout.authenticated.create(params, {
      idempotencyKey: paymentKey(
        'waffo-checkout',
        this.configs.environment,
        this.configs.storeId,
        order.orderNo
      ),
    });
    const url = new URL(result.checkoutUrl);
    if (url.protocol !== 'https:')
      throw new Error('Invalid Waffo checkout URL');
    return {
      provider: this.name,
      checkoutParams: params,
      checkoutInfo: {
        sessionId: result.sessionId,
        checkoutUrl: result.checkoutUrl,
      },
      // The full URL and token are deliberately absent from the persistence payload.
      checkoutResult: {
        sessionId: result.sessionId,
        expiresAt: result.expiresAt,
      },
      metadata: params.metadata,
    };
  }
  async getPaymentSession({
    sessionId,
  }: {
    sessionId: string;
  }): Promise<WaffoSession> {
    // For Waffo this is the site's orderNo, never the checkout session id.
    const response = await this.client.graphql.query<{
      onetimeOrders: WaffoOrderSnapshot[];
      subscriptionOrders: WaffoOrderSnapshot[];
    }>({
      query: `query ($store: String!, $ref: String!) {
        onetimeOrders(storeId: $store, filter: { orderMerchantExternalId: { eq: $ref } }, limit: 2) {
          ${commonOrderFields} onetimeProduct { id }
        }
        subscriptionOrders(storeId: $store, filter: { orderMerchantExternalId: { eq: $ref } }, limit: 2) {
          ${commonOrderFields} subscriptionProduct { id } billingPeriod currentPeriodStart currentPeriodEnd canceledAt
        }
      }`,
      variables: { store: this.configs.storeId, ref: sessionId },
    });
    if (response.errors?.length || !response.data)
      throw new Error('Waffo reconciliation unavailable');
    const orders = [
      ...response.data.onetimeOrders,
      ...response.data.subscriptionOrders,
    ];
    if (!orders.length)
      return {
        provider: this.name,
        paymentStatus: PaymentStatus.PROCESSING,
        absentOrder: {
          environment: this.configs.environment,
          storeId: this.configs.storeId,
          orderNo: sessionId,
        },
      };
    if (orders.length !== 1) throw new Error('Ambiguous Waffo order reference');
    const snapshot = orders[0];
    this.validateSnapshot(snapshot, sessionId);
    return {
      provider: this.name,
      waffo: {
        environment: this.configs.environment,
        storeId: this.configs.storeId,
        snapshot,
      },
    };
  }
  validateSnapshot(snapshot: WaffoOrderSnapshot, orderNo: string) {
    if (
      snapshot.testMode !== (this.configs.environment === 'test') ||
      snapshot.store?.id !== this.configs.storeId ||
      snapshot.orderMerchantExternalId !== orderNo
    )
      throw new Error('Waffo order scope mismatch');
  }
  async getPaymentEvent({ req }: { req: Request }): Promise<PaymentEvent> {
    const raw = await req.text();
    const event = verifyWebhook<WebhookEventData>(
      raw,
      req.headers.get('x-waffo-signature'),
      { environment: this.configs.environment }
    );
    if (
      event.mode !== this.configs.environment ||
      event.storeId !== this.configs.storeId ||
      !event.id ||
      !event.eventId
    )
      throw new Error('Waffo event scope mismatch');
    const orderNo = event.data.orderMerchantExternalId;
    if (!orderNo) throw new Error('Waffo order reference missing');
    const session = await this.getPaymentSession({ sessionId: orderNo });
    if (
      !session.waffo ||
      session.waffo.snapshot.id !== event.data.orderId ||
      session.waffo.snapshot.merchantProvidedBuyerIdentity !==
        event.data.merchantProvidedBuyerIdentity
    )
      throw new Error('Waffo event order mismatch');
    session.waffo.event = event;
    return {
      eventResult: {
        id: event.id,
        eventId: event.eventId,
        eventType: event.eventType,
      },
      paymentSession: session,
    };
  }
  async cancelSubscription({
    subscriptionId,
  }: {
    subscriptionId: string;
  }): Promise<PaymentSession> {
    const result = await this.client.orders.cancelSubscription(
      { orderId: subscriptionId },
      {
        idempotencyKey: paymentKey(
          'waffo-cancel',
          this.configs.environment,
          subscriptionId
        ),
      }
    );
    if (!['canceling', 'canceled'].includes(result.status))
      throw new Error('Cancellation not confirmed');
    // Timestamp-free acknowledgment only. Billing must reconcile via
    // cancelWaffoSubscription, never persist this status directly.
    return {
      provider: this.name,
      subscriptionId,
      metadata: {
        cancellationStatus:
          result.status === 'canceling' ? 'pending_cancel' : 'canceled',
      },
    };
  }
}
