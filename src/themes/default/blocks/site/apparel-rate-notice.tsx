'use client';

import { useTranslations } from 'next-intl';

export function ApparelRateNotice({
  cooldown,
  seconds,
}: {
  cooldown: { limit: number; windowMinutes: number } | null;
  seconds: number;
}) {
  const t = useTranslations('apparel.tool.errors');
  if (!cooldown) return <>{t('rate_limited')}</>;
  return (
    <>
      {t('rate_limit_policy', {
        limit: cooldown.limit,
        minutes: cooldown.windowMinutes,
      })}{' '}
      {seconds > 0 ? (
        <span role="timer" aria-live="off" className="tabular-nums">
          {t('rate_limit_wait', {
            time: t('wait_duration', {
              minutes: Math.floor(seconds / 60),
              seconds: seconds % 60,
            }),
          })}
        </span>
      ) : (
        <span role="status">{t('rate_limit_ready')}</span>
      )}
    </>
  );
}
