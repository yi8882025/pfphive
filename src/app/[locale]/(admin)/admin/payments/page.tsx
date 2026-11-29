import { RefundLink } from '@/shared/blocks/payment/refund-link';
import { getSignUser } from '@/shared/models/user';
import { hasPermission } from '@/shared/services/rbac';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { generationLogTime } from '@/shared/lib/generation-log-metrics';

import { PERMISSIONS, requirePermission } from '@/core/rbac';
import { PaymentType } from '@/extensions/payment/types';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { TableCard } from '@/shared/blocks/table';
import { getOrders, getOrdersCount, OrderStatus } from '@/shared/models/order';
import { Crumb, Filter, Search, Tab } from '@/shared/types/blocks/common';
import { type Table } from '@/shared/types/blocks/table';

export default async function PaymentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
    provider?: string;
    orderNo?: string;
  }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Check if user has permission to read payments
  await requirePermission({
    code: PERMISSIONS.PAYMENTS_READ,
    redirectUrl: '/admin/no-permission',
    locale,
  });

  const t = await getTranslations('admin.payments');
  const operator = await getSignUser();
  const canRefund = await hasPermission(
    operator!.id,
    PERMISSIONS.PAYMENTS_REFUND
  );

  const {
    page: pageNum,
    pageSize,
    type,
    status,
    provider,
    orderNo,
  } = await searchParams;
  const page = pageNum || 1;
  const limit = pageSize || 30;

  const crumbs: Crumb[] = [
    { title: t('list.crumbs.admin'), url: '/admin' },
    { title: t('list.crumbs.payments'), is_active: true },
  ];

  const tabs: Tab[] = [
    {
      name: 'all',
      title: t('list.tabs.all'),
      url: '/admin/payments',
      is_active: !type || type === 'all',
    },
    {
      name: 'subscription',
      title: t('list.tabs.subscription'),
      url: '/admin/payments?type=subscription',
      is_active: type === 'subscription',
    },
    {
      name: 'one-time',
      title: t('list.tabs.one-time'),
      url: '/admin/payments?type=one-time',
      is_active: type === 'one-time',
    },
  ];

  const filters: Filter[] = [
    {
      name: 'status',
      title: t('list.filters.status.title'),
      value: status,
      options: [
        { value: 'all', label: t('list.filters.status.options.all') },
        { value: 'refunding', label: t('refund.refunding') },
        { value: 'refunded', label: t('refund.refunded') },
        {
          value: OrderStatus.PAID,
          label: t('list.filters.status.options.paid'),
        },
        {
          value: OrderStatus.CREATED,
          label: t('list.filters.status.options.created'),
        },
        {
          value: OrderStatus.FAILED,
          label: t('list.filters.status.options.failed'),
        },
      ],
    },
    {
      name: 'provider',
      title: t('list.filters.provider.title'),
      value: provider,
      options: [
        { value: 'all', label: t('list.filters.provider.options.all') },
        {
          value: 'stripe',
          label: t('list.filters.provider.options.stripe'),
        },
        {
          value: 'creem',
          label: t('list.filters.provider.options.creem'),
        },
        {
          value: 'lemonsqueezy',
          label: t('list.filters.provider.options.lemonsqueezy'),
        },
        {
          value: 'paypal',
          label: t('list.filters.provider.options.paypal'),
        },
      ],
    },
  ];

  const search: Search = {
    name: 'orderNo',
    title: t('list.search.order_no.title'),
    placeholder: t('list.search.order_no.placeholder'),
    value: orderNo,
  };

  const total = await getOrdersCount({
    orderNo: orderNo ? (orderNo as string) : undefined,
    paymentType: type as PaymentType,
    paymentProvider:
      provider && provider !== 'all' ? (provider as string) : undefined,
    status: status && status !== 'all' ? (status as OrderStatus) : undefined,
  });

  const payments = await getOrders({
    orderNo: orderNo ? (orderNo as string) : undefined,
    paymentType: type as PaymentType,
    paymentProvider:
      provider && provider !== 'all' ? (provider as string) : undefined,
    status: status && status !== 'all' ? (status as OrderStatus) : undefined,
    getUser: true,
    page,
    limit,
  });

  const table: Table = {
    columns: [
      { name: 'orderNo', title: t('fields.order_no'), type: 'copy' },
      { name: 'user', title: t('fields.user'), type: 'user' },
      {
        title: t('fields.amount'),
        callback: (item) => {
          return (
            <div className="text-primary">{`${item.amount / 100} ${
              item.currency
            }`}</div>
          );
        },
        type: 'copy',
      },
      { name: 'status', title: t('fields.status'), type: 'label' },
      {
        name: 'paymentType',
        title: t('fields.type'),
        type: 'label',
        placeholder: '-',
      },
      {
        name: 'productId',
        title: t('fields.product'),
        type: 'label',
        placeholder: '-',
      },

      {
        name: 'paymentProvider',
        title: t('fields.provider'),
        type: 'label',
      },
      {
        name: 'createdAt',
        title: t('fields.created_at'),
        callback: (item) => generationLogTime(item.createdAt),
      },
      {
        title: t('refund.actual'),
        callback: (item) =>
          item.status === 'refunded' ? (item.refundCredits ?? '—') : '—',
      },
      {
        title: t('refund.button'),
        callback: (item) =>
          canRefund && item.status === 'paid' ? (
            <RefundLink
              orderNo={item.orderNo}
              provider={item.paymentProvider}
              label={t('refund.button')}
              manualLabel={t('refund.manual_button', {
                provider: item.paymentProvider,
              })}
            />
          ) : null,
      },
    ],
    data: payments.map((item) => ({
      orderNo: item.orderNo,
      user: item.user
        ? { id: item.user.id, name: item.user.name, email: item.user.email }
        : undefined,
      amount: item.amount,
      currency: item.currency,
      status: item.status,
      paymentType: item.paymentType,
      productId: item.productId,
      paymentProvider: item.paymentProvider,
      createdAt: item.createdAt,
      refundCredits: item.refundCredits,
    })),
    pagination: {
      total,
      page,
      limit,
    },
  };

  return (
    <>
      <Header crumbs={crumbs} />
      <Main>
        <MainHeader
          title={t('list.title')}
          tabs={tabs}
          filters={filters}
          search={search}
        />
        <TableCard table={table} />
      </Main>
    </>
  );
}
