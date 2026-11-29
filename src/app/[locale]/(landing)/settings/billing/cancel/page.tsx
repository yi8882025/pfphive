import moment from 'moment';
import { getTranslations } from 'next-intl/server';

import { Empty } from '@/shared/blocks/common/empty';
import { FormCard } from '@/shared/blocks/form';
import { canCancelSubscription } from '@/shared/lib/subscription-cancellation';
import {
  findSubscriptionBySubscriptionNo,
  SubscriptionStatus,
  updateSubscriptionBySubscriptionNo,
} from '@/shared/models/subscription';
import { getUserInfo } from '@/shared/models/user';
import { cancelWaffoSubscription } from '@/shared/models/waffo-payment';
import { getPaymentService } from '@/shared/services/payment';
import { Crumb } from '@/shared/types/blocks/common';
import { Form } from '@/shared/types/blocks/form';

export default async function CancelBillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ subscription_no: string }>;
}) {
  const t = await getTranslations('settings.billing.cancel');
  // plain text: server actions cannot capture the translator
  const toastMessage = (await getTranslations('common.toast'))(
    'subscription_canceled'
  );
  const { locale } = await params;
  const { subscription_no } = await searchParams;

  if (!subscription_no) {
    return <Empty message="invalid subscription no" />;
  }

  const user = await getUserInfo();
  if (!user) {
    return <Empty message="no auth, please sign in" />;
  }

  const subscription = await findSubscriptionBySubscriptionNo(subscription_no);
  if (!subscription) {
    return <Empty message="subscription not found" />;
  }

  if (!subscription.paymentProvider || !subscription.subscriptionId) {
    return <Empty message="subscription with no payment subscription id" />;
  }

  if (subscription.userId !== user.id) {
    return <Empty message="no permission" />;
  }

  const paymentService = await getPaymentService();
  const paymentProvider = paymentService.getProvider(
    subscription.paymentProvider
  );
  if (!paymentProvider) {
    return <Empty message="payment provider not found" />;
  }

  const crumb: Crumb[] = [
    {
      title: t('crumbs.settings'),
      url: '/settings',
    },
    {
      title: t('crumbs.billing'),
      url: '/settings/billing',
    },
    {
      title: t('crumbs.cancel'),
      is_active: true,
    },
  ];

  const handleCancelSubscription = async (data: FormData, passby: any) => {
    'use server';

    const user = await getUserInfo();
    const subscription =
      await findSubscriptionBySubscriptionNo(subscription_no);
    if (!user) {
      throw new Error('no auth');
    }

    if (!subscription || !subscription.subscriptionId) {
      throw new Error('invalid subscription');
    }

    if (subscription.userId !== user.id) {
      throw new Error('no permission');
    }

    if (
      subscription.paymentProvider !== 'waffo' &&
      !canCancelSubscription(subscription)
    ) {
      throw new Error('subscription cannot be canceled in its current state');
    }

    const paymentService = await getPaymentService();
    const paymentProvider = paymentService.getProvider(
      subscription.paymentProvider
    );

    if (subscription.paymentProvider === 'waffo') {
      if (!paymentProvider) {
        throw new Error('Waffo payment provider not found');
      }
      await cancelWaffoSubscription({
        subscriptionNo: subscription.subscriptionNo,
        userId: user.id,
        provider: paymentProvider,
      });
    } else {
      const result = await paymentProvider?.cancelSubscription?.({
        subscriptionId: subscription.subscriptionId,
      });
      if (!result) {
        throw new Error('cancel subscription failed');
      }
      const info = result.subscriptionInfo;
      await updateSubscriptionBySubscriptionNo(subscription.subscriptionNo, {
        status: info?.status || SubscriptionStatus.CANCELED,
        canceledAt: info?.canceledAt || new Date(),
        canceledEndAt: info?.canceledEndAt,
      });
    }

    return {
      status: 'success' as const,
      message: toastMessage,
      redirect_url: '/settings/billing',
    };
  };

  const form: Form = {
    fields: [
      {
        name: 'subscriptionNo',
        title: t('fields.subscription_no'),
        type: 'text',
        attributes: { disabled: true },
      },
      {
        name: 'subAmount',
        title: t('fields.subscription_amount'),
        value: `${subscription.amount ? subscription.amount / 100 : 0} ${subscription.currency}`,
        attributes: { disabled: true },
      },
      {
        name: 'intervalTip',
        title: t('fields.interval_cycle'),
        value:
          subscription.interval === 'month' && subscription.intervalCount === 1
            ? t('monthly_cycle')
            : `every ${subscription.intervalCount} ${subscription.interval}`,
        attributes: { disabled: true },
      },
      {
        name: 'subscriptionCreatedAt',
        title: t('fields.subscription_created_at'),
        value: moment(subscription.createdAt).format('YYYY-MM-DD'),
        attributes: { disabled: true },
      },
      {
        name: 'currentPeriod',
        title: t('fields.current_period'),
        value: `${moment(subscription.currentPeriodStart).format('YYYY-MM-DD')} ~ ${moment(subscription.currentPeriodEnd).format('YYYY-MM-DD')}`,
        attributes: { disabled: true },
      },
    ],
    data: subscription,
    passby: {},
    submit: {
      handler: handleCancelSubscription,
      button: {
        title: t('buttons.confirm_cancel'),
        variant: 'destructive',
      },
    },
  };

  return (
    <div className="space-y-8">
      <FormCard
        title={t('title')}
        description={t('description')}
        form={form}
        crumbs={crumb}
      />
    </div>
  );
}
