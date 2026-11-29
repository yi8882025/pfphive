'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import type { ApimartBalance } from '@/shared/services/apimart-balance';

export function ApimartBalanceCard() {
  const t = useTranslations('admin.balance');
  const locale = useLocale();
  const [balance, setBalance] = useState<ApimartBalance | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setError('');
    // Clear obsolete amounts instead of presenting a failed request as current.
    setBalance(null);
    try {
      const response = await fetch('/api/admin/apimart-balance', {
        cache: 'no-store',
        signal: request.signal,
      });
      const data = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok) {
        const reasons = [
          'missing_key',
          'authentication',
          'rate_limit',
          'provider',
          'invalid_response',
          'network',
          'settings',
          'not_found',
        ];
        const reason = reasons.includes(data.error)
          ? data.error
          : 'invalid_response';
        setError(
          t(`errors.${reason}`) +
            (data.httpStatus ? ` (HTTP ${data.httpStatus})` : '')
        );
      } else if (data.balance) setBalance(data.balance);
      else setError(t('errors.invalid_response'));
    } catch {
      if (!request.signal.aborted) setError(t('errors.network'));
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [t]);
  useEffect(() => {
    void refresh();
    return () => pending.current?.abort();
  }, [refresh]);
  const number = (value: number, digits = 2) =>
    new Intl.NumberFormat(locale, {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(value);
  const low = balance !== null && balance.usd < 5;
  return (
    <section
      aria-labelledby="balance-title"
      aria-busy={loading}
      className="w-full max-w-3xl rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow-hair)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="balance-title" className="display-sm">
          {t('title')}
        </h2>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="btn btn-quiet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:opacity-50"
        >
          {loading ? t('loading') : t('refresh')}
        </button>
      </div>
      <p className="mt-3 text-sm text-[var(--text-sub)]">{t('description')}</p>
      <div aria-live="polite" aria-atomic="true">
        {loading && (
          <p className="mt-5 text-[var(--text-sub)]">{t('loading')}</p>
        )}
        {error && (
          <p role="alert" className="mt-5 break-words text-[var(--warn-ink)]">
            {error}
          </p>
        )}
        {balance && (
          <>
            {low && (
              <p
                role="status"
                className="mt-5 rounded-[var(--radius-chip)] border border-[var(--warn)] bg-[var(--bg-sub)] p-3 text-[var(--warn-ink)]"
              >
                {t('low')}
              </p>
            )}
            <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              {[
                [t('usd'), `$${number(balance.usd, 4)}`],
                [t('cny'), `¥${number(balance.cnyApprox)}`],
                [t('credits'), number(balance.credits, 3)],
                [t('used'), `$${number(balance.usedUsd, 4)}`],
                [
                  t('basic', { cost: balance.costs.basic }),
                  t('images', { count: balance.estimates.basic }),
                ],
                [
                  t('standard', { cost: balance.costs.standard }),
                  t('images', { count: balance.estimates.standard }),
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-[var(--text-sub)]">{label}</dt>
                  <dd
                    className={`mt-1 break-words text-lg font-semibold ${low ? 'text-[var(--warn-ink)]' : 'text-[var(--text)]'}`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-[var(--text-sub)]">
              {t('estimate_note')}
            </p>
            <p className="mt-2 text-sm text-[var(--text-sub)]">
              {t('checked', {
                time: new Date(balance.checkedAt).toLocaleTimeString(locale, {
                  timeZone: 'Asia/Shanghai',
                }),
              })}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
