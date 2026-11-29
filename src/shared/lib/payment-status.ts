import { safeToolReturn } from './tool-return';
export const paymentStatuses = [
  'pending',
  'paid',
  'failed',
  'refunded',
  'manual_review',
] as const;
export type PaymentResultStatus = (typeof paymentStatuses)[number];
export type PaymentResultData = {
  status: PaymentResultStatus;
  imageTaskId?: string;
  returnTo?: string;
  credits: number;
  amount: number;
  currency: string;
};

export function parsePaymentResult(value: unknown): PaymentResultData {
  if (!value || typeof value !== 'object')
    throw new Error('Invalid payment status');
  const data = value as PaymentResultData;
  if (
    !paymentStatuses.includes(data.status) ||
    !Number.isSafeInteger(data.amount) ||
    data.amount < 0 ||
    !Number.isSafeInteger(data.credits) ||
    data.credits < 0 ||
    !/^[A-Za-z]{3}$/.test(data.currency)
  ) {
    throw new Error('Invalid payment status');
  }
  return {
    ...(typeof data.imageTaskId === 'string' &&
    /^[a-zA-Z0-9-]{1,100}$/.test(data.imageTaskId)
      ? { imageTaskId: data.imageTaskId }
      : {}),
    returnTo:
      data.status === 'paid' ? safeToolReturn(data.returnTo) : undefined,
    status: data.status,
    credits: data.credits,
    amount: data.amount,
    currency: data.currency.toUpperCase(),
  };
}
