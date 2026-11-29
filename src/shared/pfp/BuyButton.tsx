'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';

import { toolLocale, type ToolLocale } from './tool-copy';

// [sign in first, checkout not open yet, generic failure, opening]
const TEXT: Record<ToolLocale, [string, string, string, string]> = {
  en: ['Please sign in first.', 'Checkout is not open yet. Please try again soon.', 'Checkout could not start. Please try again.', 'Opening checkout…'],
  pt: ['Entre na sua conta primeiro.', 'O checkout ainda não está aberto. Tente de novo em breve.', 'Não foi possível iniciar o checkout. Tente de novo.', 'Abrindo o checkout…'],
  zh: ['请先登录。', '支付暂未开放，请稍后再试。', '无法打开支付页面，请再试一次。', '正在打开支付页面…'],
  'zh-TW': ['請先登入。', '付款功能尚未開放，請稍後再試。', '無法開啟付款頁面，請再試一次。', '正在開啟付款頁面…'],
  ja: ['先にログインしてください。', '決済はまだご利用いただけません。しばらくしてからお試しください。', '決済画面を開けませんでした。もう一度お試しください。', '決済画面を開いています…'],
  ko: ['먼저 로그인해 주세요.', '결제가 아직 열리지 않았어요. 잠시 후 다시 시도해 주세요.', '결제 페이지를 열 수 없어요. 다시 시도해 주세요.', '결제 페이지를 여는 중…'],
};
const CODE: Record<string, 0 | 1> = {
  'no auth, please sign in': 0,
  'Waffo checkout is disabled': 1,
  'Waffo product is not configured': 1,
  'no payment provider configured': 1,
};

export function BuyButton({ productId, label, featured }: { productId: string; label: string; featured?: boolean }) {
  const { data: session, isPending } = useSession();
  const locale = useLocale();
  const T = TEXT[toolLocale(locale)];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cls = `ph-btn full ${featured ? 'pri' : ''}`;

  if (!isPending && !session?.user)
    return (
      <Link href={`/sign-up?callbackUrl=${encodeURIComponent('/pricing')}`} className={cls}>
        {label}
      </Link>
    );

  async function buy() {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/payment/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: productId, payment_provider: 'waffo', locale, metadata: { path: '/pricing' } }),
      }).then((x) => x.json());
      const url = r?.data?.checkoutUrl;
      if (r?.code === 0 && typeof url === 'string') {
        window.location.href = url;
        return;
      }
      const k = CODE[r?.message];
      setError(k === undefined ? T[2] : T[k]);
    } catch {
      setError(T[2]);
    }
    setBusy(false);
  }

  return (
    <>
      <button type="button" className={cls} onClick={buy} disabled={busy || isPending}>
        {busy ? T[3] : label}
      </button>
      {error && (
        <p className="ph-gerr" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
