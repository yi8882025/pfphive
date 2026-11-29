import { safeToolReturn } from '@/shared/lib/tool-return';
import { SINGLE_IMAGE_PRODUCT_ID } from '@/shared/lib/single-image';
import { hasImageDownloadAccess } from '@/shared/services/purchase-access';
import { findAITaskById } from '@/shared/models/ai_task';
import { parseTaskOptions, outputKeyFor } from '@/shared/services/apparel';
import { recordEvent } from '@/shared/services/user-events';
import { eq } from 'drizzle-orm';
import { db } from '@/core/db';
import { checkoutEnvironment } from '@/shared/lib/payment-environment';
import {
  paymentCheckoutSlot,
  paymentSubscriptionSlot,
} from '@/config/db/schema';
import {
  paymentKey,
  WaffoCheckoutValidationError,
} from '@/extensions/payment/waffo';
import {
  reserveWaffoOrder,
  rejectWaffoCheckout,
  settleWaffoSession,
  assertAtomicPaymentDatabase,
} from '@/shared/models/waffo-payment';
import { resumeWaffoCheckout } from '@/shared/models/waffo-checkout';
import { findOrderByOrderNo } from '@/shared/models/order';

import {
  PaymentInterval,
  PaymentOrder,
  PaymentPrice,
  PaymentType,
} from '@/extensions/payment/types';
import { getSnowId, getUuid } from '@/shared/lib/hash';
import { respData, respErr } from '@/shared/lib/resp';
import { isStripeCheckoutConfigured } from '@/shared/lib/stripe-config';
import { getAllConfigs } from '@/shared/models/config';
import {
  createOrder,
  NewOrder,
  OrderStatus,
  updateOrderByOrderNo,
} from '@/shared/models/order';
import { findUserById, getUserInfo } from '@/shared/models/user';
import { getPaymentService } from '@/shared/services/payment';
import { filterEventDetail } from '@/config/events';
import { getRemainingCredits } from '@/shared/models/credit';
import { PricingCurrency } from '@/shared/types/blocks/pricing';
import { pfpProduct } from '@/config/pfp-pricing';

export async function POST(req: Request) {
  // PFPHive sells only the catalog in src/config/pfp-pricing.ts, through Waffo.
  return inheritedGhostCheckout(req);
}

async function inheritedGhostCheckout(req: Request) {
  try {
    const {
      return_to,
      product_id,
      currency,
      locale,
      payment_provider,
      payment_ui,
      image_task_id,
      metadata,
    } = await req.json();
    if (!product_id) {
      return respErr('product_id is required');
    }

    // Server-side catalog only; the inherited translated pricing table is not sold anymore.
    const pricingItem: any = pfpProduct(product_id);

    if (!pricingItem) {
      return respErr('pricing item not found');
    }

    if (!pricingItem.product_id && !pricingItem.amount) {
      return respErr('invalid pricing item');
    }

    if (!['one-time', 'month'].includes(pricingItem.interval))
      return respErr('invalid pricing item');

    // get sign user
    const user = await getUserInfo();
    if (!user || !user.email) {
      return respErr('no auth, please sign in');
    }

    let imageTaskId: string | undefined;
    if (product_id === SINGLE_IMAGE_PRODUCT_ID) {
      const image =
        typeof image_task_id === 'string'
          ? await findAITaskById(image_task_id)
          : null;
      const options = image ? parseTaskOptions(image.options) : null;
      const ext = options?.outputFormat || 'jpg';
      if (
        !image ||
        image.userId !== user.id ||
        image.deletedAt ||
        image.status !== 'success' ||
        !image.scene.startsWith('apparel-') ||
        !['jpg', 'png'].includes(ext) ||
        options?.outputKey !== outputKeyFor(user.id, image.id, ext)
      )
        return respErr('image_not_available');
      if (await hasImageDownloadAccess(user.id, image.id))
        return respErr('image_already_unlocked');
      imageTaskId = image.id;
    }

    // get configs
    const configs = await getAllConfigs();

    // choose payment provider
    let paymentProviderName = payment_provider || '';
    if (!paymentProviderName) {
      paymentProviderName = configs.default_payment_provider;
    }
    if (!paymentProviderName) {
      return respErr('no payment provider configured');
    }
    if (
      payment_ui &&
      (payment_ui !== 'apple_pay' || paymentProviderName !== 'stripe')
    ) {
      return respErr('unsupported wallet checkout');
    }

    if (
      paymentProviderName === 'stripe' &&
      !isStripeCheckoutConfigured(configs, process.env.VERCEL_ENV)
    ) {
      return respErr('Stripe checkout is not available');
    }

    // Validate payment provider against allowed providers
    // First check currency-specific payment_providers if currency is provided
    let allowedProviders: string[] | undefined;

    if (
      currency &&
      currency.toLowerCase() !== (pricingItem.currency || 'usd').toLowerCase()
    ) {
      const selectedCurrencyData = pricingItem.currencies?.find(
        (c: PricingCurrency) =>
          c.currency.toLowerCase() === currency.toLowerCase()
      );
      allowedProviders = selectedCurrencyData?.payment_providers;
    }

    // Fallback to default payment_providers if not found in currency config
    if (!allowedProviders || allowedProviders.length === 0) {
      allowedProviders = pricingItem.payment_providers;
    }

    // If payment_providers is configured, validate the selected provider
    if (allowedProviders && allowedProviders.length > 0) {
      if (!allowedProviders.includes(paymentProviderName)) {
        return respErr(
          `payment provider ${paymentProviderName} is not supported for this currency`
        );
      }
    }

    // get default payment provider
    const paymentService = await getPaymentService();

    const paymentProvider = paymentService.getProvider(paymentProviderName);
    if (!paymentProvider || paymentProvider.name !== paymentProviderName) {
      return respErr('no payment provider configured');
    }

    if (paymentProviderName === 'waffo' && configs.waffo_enabled !== 'true')
      return respErr('Waffo checkout is disabled');

    // checkout currency and amount - calculate from server-side data only (never trust client input)
    // Security: currency can be provided by frontend, but amount must be calculated server-side
    const defaultCurrency = (pricingItem.currency || 'usd').toLowerCase();
    let checkoutCurrency = defaultCurrency;
    let checkoutAmount = pricingItem.amount;

    // If currency is provided, validate it and find corresponding amount from server-side data
    if (currency) {
      const requestedCurrency = currency.toLowerCase();

      // Check if requested currency is the default currency
      if (requestedCurrency === defaultCurrency) {
        checkoutCurrency = defaultCurrency;
        checkoutAmount = pricingItem.amount;
      } else if (pricingItem.currencies && pricingItem.currencies.length > 0) {
        // Find amount for the requested currency in currencies list
        const selectedCurrencyData = pricingItem.currencies.find(
          (c: PricingCurrency) => c.currency.toLowerCase() === requestedCurrency
        );
        if (selectedCurrencyData) {
          // Valid currency found, use it
          checkoutCurrency = requestedCurrency;
          checkoutAmount = selectedCurrencyData.amount;
        }
        // If currency not found in list, fallback to default (already set above)
      }
      // If no currencies list exists, fallback to default (already set above)
    }

    // get payment interval
    const paymentInterval: PaymentInterval =
      pricingItem.interval || PaymentInterval.ONE_TIME;

    // get payment type
    const paymentType =
      paymentInterval === PaymentInterval.ONE_TIME
        ? PaymentType.ONE_TIME
        : PaymentType.SUBSCRIPTION;

    if (
      paymentType === PaymentType.SUBSCRIPTION &&
      paymentProviderName !== 'waffo'
    ) {
      return respErr('New monthly subscriptions require Waffo');
    }
    if (
      paymentType === PaymentType.SUBSCRIPTION &&
      paymentProviderName === 'waffo' &&
      paymentInterval !== PaymentInterval.MONTH
    )
      return respErr('Only monthly subscriptions are supported');
    const orderNo = getSnowId();

    // get payment product id from pricing table in local file
    // First try to get currency-specific payment_product_id
    let paymentProductId = '';

    // If currency is provided and different from default, check currency-specific payment_product_id
    if (currency && currency.toLowerCase() !== defaultCurrency) {
      const selectedCurrencyData = pricingItem.currencies?.find(
        (c: PricingCurrency) =>
          c.currency.toLowerCase() === currency.toLowerCase()
      );
      if (selectedCurrencyData?.payment_product_id) {
        paymentProductId = selectedCurrencyData.payment_product_id;
      }
    }

    // Fallback to default payment_product_id if not found in currency config
    if (!paymentProductId) {
      paymentProductId = pricingItem.payment_product_id || '';
    }

    // If still not found, get from payment provider's config
    if (!paymentProductId) {
      paymentProductId = await getPaymentProductId(
        pricingItem.product_id,
        paymentProviderName,
        checkoutCurrency
      );
    }

    if (paymentProviderName === 'waffo') {
      paymentProductId =
        (await getPaymentProductId(
          pricingItem.product_id,
          'waffo',
          checkoutCurrency
        )) || '';
      if (!paymentProductId) return respErr('Waffo product is not configured');
      assertAtomicPaymentDatabase();
    }

    // get preset promotion code for product_id
    const promotionCode = await getPromotionCode(
      product_id,
      paymentProviderName,
      checkoutCurrency
    );

    // build checkout price with correct amount for selected currency
    const checkoutPrice: PaymentPrice = {
      amount: checkoutAmount,
      currency: checkoutCurrency,
    };

    if (!paymentProductId) {
      // checkout price validation
      if (!checkoutPrice.amount || !checkoutPrice.currency) {
        return respErr('invalid checkout price');
      }
    } else {
      paymentProductId = paymentProductId.trim();
    }

    let callbackBaseUrl = `${configs.app_url}`;
    if (locale && locale !== configs.default_locale) {
      callbackBaseUrl += `/${locale}`;
    }

    const returnTo =
      !imageTaskId && paymentType === PaymentType.ONE_TIME
        ? safeToolReturn(return_to)
        : undefined;
    const callbackUrl = returnTo
      ? `${callbackBaseUrl}/payment/result?order_no=${orderNo}`
      : imageTaskId && paymentProviderName !== 'waffo'
        ? `${callbackBaseUrl}/my-images?image=${encodeURIComponent(imageTaskId)}`
        : paymentProviderName === 'waffo'
          ? `${callbackBaseUrl}/payment/result?order_no=${orderNo}`
          : paymentType === PaymentType.SUBSCRIPTION
            ? `${callbackBaseUrl}/settings/billing`
            : `${callbackBaseUrl}/settings/payments`;

    const funnel = filterEventDetail('checkout_started', {
      ...metadata,
      path: metadata?.path || '/pricing',
      source: (await findUserById(user.id))?.utmSource || 'unknown',
      balance: await getRemainingCredits(user.id),
      planId: pricingItem.product_id,
      orderNo,
    });

    // build checkout order
    const checkoutOrder: PaymentOrder = {
      orderNo,
      ...(payment_ui === 'apple_pay'
        ? { checkoutUi: 'elements' as const }
        : {}),
      description: pricingItem.product_name,
      customer: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      type: paymentType,
      metadata: {
        app_name: configs.app_name,
        order_no: orderNo,
        user_id: user.id,
        // Client metadata cannot change order ownership or provider routing.
        ...(typeof metadata?.utm_source === 'string' &&
        metadata.utm_source.length <= 100
          ? { utm_source: metadata.utm_source }
          : {}),
      },
      successUrl:
        paymentProviderName === 'waffo'
          ? callbackUrl
          : `${configs.app_url}/api/payment/callback?order_no=${orderNo}`,
      cancelUrl: `${configs.app_url}/api/payment/callback?order_no=${orderNo}&cancel=1`,
    };

    // checkout with predefined product
    if (paymentProductId) {
      checkoutOrder.productId = paymentProductId;
    }

    // checkout dynamically
    checkoutOrder.price = checkoutPrice;
    if (paymentType === PaymentType.SUBSCRIPTION) {
      // subscription mode
      checkoutOrder.plan = {
        interval: paymentInterval,
        name: pricingItem.product_name,
      };
    } else {
      // one-time mode
    }

    if (promotionCode) {
      checkoutOrder.discount = {
        code: promotionCode,
      };
    }

    const currentTime = new Date();

    // build order info
    const order: NewOrder = {
      id: getUuid(),
      orderNo: orderNo,
      userId: user.id,
      userEmail: user.email,
      status: OrderStatus.PENDING,
      amount: checkoutAmount, // use the amount for selected currency
      currency: checkoutCurrency,
      productId: pricingItem.product_id,
      paymentType: paymentType,
      paymentInterval: paymentInterval,
      paymentProvider: paymentProvider.name,
      paymentEnvironment: checkoutEnvironment(paymentProviderName, configs),
      paymentStoreId:
        paymentProviderName === 'waffo' ? configs.waffo_store_id : null,
      checkoutInfo: JSON.stringify({
        ...checkoutOrder,
        funnel,
        ...(returnTo ? { returnTo } : {}),
        ...(imageTaskId ? { imageTaskId } : {}),
      }),
      createdAt: currentTime,
      productName: pricingItem.product_name,
      description: pricingItem.description,
      callbackUrl: callbackUrl,
      creditsAmount: pricingItem.credits,
      creditsValidDays: pricingItem.valid_days,
      planName: pricingItem.plan_name || '',
      paymentProductId: paymentProductId,
      discountCode: promotionCode,
    };

    // create order
    if (paymentProviderName === 'waffo') {
      // Reconcile an earlier uncertain creation before considering another purchase.
      const slotId = paymentKey(
        'checkout-slot',
        user.id,
        configs.waffo_environment,
        paymentProductId
      );
      const [pending] = await db()
        .select()
        .from(paymentCheckoutSlot)
        .where(eq(paymentCheckoutSlot.id, slotId));
      if (pending) {
        const resumed = await resumeWaffoCheckout({
          orderNo: pending.orderNo,
          userId: user.id,
          provider: paymentProvider,
        });
        if (resumed.kind === 'manual_review') return respErr(resumed.message!);
        // Only a verified expired, empty checkout may yield its slot. The
        // reservation below still serializes simultaneous new purchase attempts.
        if (resumed.kind !== 'retry') return respData(resumed.checkoutInfo);
      }
      if (paymentType === PaymentType.SUBSCRIPTION) {
        const [slot] = await db()
          .select()
          .from(paymentSubscriptionSlot)
          .where(eq(paymentSubscriptionSlot.userId, user.id));
        if (slot) {
          const earlier = await findOrderByOrderNo(slot.orderNo);
          if (earlier?.paymentEnvironment === configs.waffo_environment)
            await settleWaffoSession(
              await paymentProvider.getPaymentSession({
                sessionId: slot.orderNo,
              })
            );
        }
      }
      await reserveWaffoOrder(order);
    } else await createOrder(order);

    await recordEvent({
      id: `checkout:${orderNo}`,
      kind: 'checkout_start',
      userId: user.id,
      detail: {
        orderNo,
        planId: pricingItem.product_id,
        provider: paymentProviderName,
        amount: checkoutAmount,
        currency: checkoutCurrency,
      },
    });
    try {
      // create payment
      const result = await paymentProvider.createPayment({
        order: checkoutOrder,
      });

      await recordEvent({
        id: `checkout-started:${orderNo}`,
        kind: 'checkout_started',
        userId: user.id,
        detail: funnel,
      });

      // update order status to created, waiting for payment
      await updateOrderByOrderNo(
        orderNo,
        {
          status: OrderStatus.CREATED, // means checkout created, waiting for payment
          checkoutInfo: JSON.stringify({
            ...result.checkoutParams,
            funnel,
            ...(returnTo ? { returnTo } : {}),
            ...(imageTaskId ? { imageTaskId } : {}),
          }),
          checkoutResult: JSON.stringify(result.checkoutResult),
          checkoutUrl:
            paymentProviderName === 'waffo' || payment_ui === 'apple_pay'
              ? null
              : result.checkoutInfo.checkoutUrl,
          paymentSessionId: result.checkoutInfo.sessionId,
          paymentProvider: result.provider,
        },
        { expectedStatus: OrderStatus.PENDING }
      );

      const response = respData(result.checkoutInfo);
      response.headers.set('Cache-Control', 'no-store');
      return response;
    } catch (e: any) {
      if (paymentProviderName === 'waffo') {
        if (e instanceof WaffoCheckoutValidationError) {
          await rejectWaffoCheckout(orderNo, user.id);
          return respErr(
            'This payment product is not ready. Please choose another payment option.'
          );
        }
        // An ambiguous timeout is not a failed checkout; do not recreate or log SDK errors.
        try {
          await settleWaffoSession(
            await paymentProvider.getPaymentSession({ sessionId: orderNo })
          );
        } catch {}
        return respData({
          sessionId: orderNo,
          checkoutUrl: callbackUrl,
          orderNo,
        });
      }
      // update order status to completed, means checkout failed
      await updateOrderByOrderNo(
        orderNo,
        {
          status: OrderStatus.COMPLETED, // means checkout failed
          checkoutInfo: JSON.stringify(checkoutOrder),
        },
        { expectedStatus: OrderStatus.PENDING }
      );

      return respErr('checkout failed: ' + e.message);
    }
  } catch (e: any) {
    console.error('Checkout could not be created');
    return respErr(
      'Checkout could not be created. Check existing orders before retrying.'
    );
  }
}

// get payemt product id from payment provider's config
async function getPaymentProductId(
  productId: string,
  provider: string,
  checkoutCurrency: string
) {
  if (provider === 'waffo') {
    const configs = await getAllConfigs();
    if (!['test', 'prod'].includes(configs.waffo_environment)) return;
    const mapping = JSON.parse(configs.waffo_product_ids || '{}');
    const id = mapping[configs.waffo_environment]?.[productId];
    return typeof id === 'string' && /^PROD_[A-Za-z0-9]+$/.test(id)
      ? id
      : undefined;
  }
  if (provider !== 'creem') {
    // currently only creem supports payment product id mapping
    return;
  }

  try {
    const configs = await getAllConfigs();
    const creemProductIds = configs.creem_product_ids;
    if (creemProductIds) {
      const productIds = JSON.parse(creemProductIds);
      return (
        productIds[`${productId}_${checkoutCurrency}`] || productIds[productId]
      );
    }
  } catch (e: any) {
    console.log('get payment product id failed:', e);
    return;
  }
}

// get promotion code from payment provider's config
async function getPromotionCode(
  productId: string,
  provider: string,
  checkoutCurrency: string
) {
  if (provider !== 'stripe') {
    // currently only stripe supports promotion code mapping
    return;
  }

  try {
    const configs = await getAllConfigs();
    const stripePromotionCodes = configs.stripe_promotion_codes;
    if (stripePromotionCodes) {
      const promotionCodes = JSON.parse(stripePromotionCodes);
      return (
        promotionCodes[`${productId}_${checkoutCurrency}`] ||
        promotionCodes[productId]
      );
    }
  } catch (e: any) {
    console.log('get promotion code failed:', e);
    return;
  }
}
