import type { ReactNode } from 'react';

import { Link } from '@/core/i18n/navigation';
import { LEGAL, LEGAL_PAGES } from '@/config/pfp-legal';
import { localizedUrl } from '@/shared/lib/seo';
import { Breadcrumbs, JsonLd } from '@/shared/pfp/Inner';
import { toolLocale, type ToolLocale } from '@/shared/pfp/tool-copy';

export type LegalSection = { id: string; h: string; body: ReactNode };
export type LegalCopy = { title: string; description: string; lead: ReactNode; sections: LegalSection[] };

export const Mail = () => <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;

/** Frame text for the legal pages, per locale. */
const UI: Record<ToolLocale, { home: string; updated: string; date: string; toc: string; policies: string; labels: Record<string, string>; note?: string; noteLink?: string }> = {
  en: {
    home: 'Home',
    updated: 'Last updated',
    date: LEGAL.updated,
    toc: 'On this page',
    policies: 'Policies',
    labels: Object.fromEntries(LEGAL_PAGES.map((p) => [p.path, p.label])),
  },
  pt: {
    home: 'Início',
    updated: 'Última atualização',
    date: '24 de novembro de 2026',
    toc: 'Nesta página',
    policies: 'Políticas',
    labels: { '/about': 'Sobre', '/terms-of-service': 'Termos de Uso', '/privacy-policy': 'Política de Privacidade', '/refund-policy': 'Política de Reembolso', '/dmca': 'DMCA e Direitos Autorais' },
    note: 'Esta é uma tradução para facilitar a leitura. Em caso de divergência, vale a versão em inglês.',
    noteLink: 'Ver a versão em inglês',
  },
  zh: {
    home: '首页',
    updated: '最后更新',
    date: '2026年11月24日',
    toc: '本页目录',
    policies: '其他条款',
    labels: { '/about': '关于我们', '/terms-of-service': '服务条款', '/privacy-policy': '隐私政策', '/refund-policy': '退款政策', '/dmca': '版权与 DMCA' },
    note: '本页为中文译本，方便阅读。如与英文版本有出入，以英文版本为准。',
    noteLink: '查看英文版',
  },
  'zh-TW': {
    home: '首頁',
    updated: '最後更新',
    date: '2026年11月24日',
    toc: '本頁目錄',
    policies: '其他條款',
    labels: { '/about': '關於我們', '/terms-of-service': '服務條款', '/privacy-policy': '隱私權政策', '/refund-policy': '退款政策', '/dmca': '著作權與 DMCA' },
    note: '本頁為中文譯本，方便閱讀。如與英文版本有出入，以英文版本為準。',
    noteLink: '查看英文版',
  },
  ja: {
    home: 'ホーム',
    updated: '最終更新日',
    date: '2026年11月24日',
    toc: 'このページの内容',
    policies: 'その他の規約',
    labels: { '/about': 'PFPHiveについて', '/terms-of-service': '利用規約', '/privacy-policy': 'プライバシーポリシー', '/refund-policy': '返金ポリシー', '/dmca': '著作権・DMCA' },
    note: 'このページは読みやすさのための日本語訳です。英語版と内容が異なる場合は英語版が優先されます。',
    noteLink: '英語版を見る',
  },
  ko: {
    home: '홈',
    updated: '최종 업데이트',
    date: '2026년 11월 24일',
    toc: '이 페이지 목차',
    policies: '다른 정책',
    labels: { '/about': 'PFPHive 소개', '/terms-of-service': '이용약관', '/privacy-policy': '개인정보 처리방침', '/refund-policy': '환불 정책', '/dmca': '저작권 및 DMCA' },
    note: '이 페이지는 이해를 돕기 위한 한국어 번역본입니다. 영어 원문과 내용이 다를 경우 영어 원문이 우선합니다.',
    noteLink: '영어 원문 보기',
  },
};

export const legalLabel = (path: string, locale: string) => UI[toolLocale(locale)].labels[path] ?? path;

/** Pick the copy for this locale; locales without their own version use English. */
export function legalCopy(all: Partial<Record<ToolLocale, LegalCopy>> & { en: LegalCopy }, locale: string): LegalCopy {
  return all[toolLocale(locale)] ?? all.en;
}

/** Shared frame for About / Terms / Privacy / Refunds / DMCA. */
export function LegalPage({ path, copy, locale, updated = true }: { path: string; copy: LegalCopy; locale: string; updated?: boolean }) {
  const loc = toolLocale(locale);
  const ui = UI[loc];
  const own = loc === locale ? locale : 'en';
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: ui.home, item: localizedUrl('/', own) },
          { '@type': 'ListItem', position: 2, name: copy.title, item: localizedUrl(path, own) },
        ],
      },
    ],
  };
  return (
    <div className="ph-wrap ph-legal">
      <JsonLd data={ld} />
      <Breadcrumbs trail={[{ name: ui.home, path: '/' }, { name: copy.title }]} />
      <h1 className="ph-ih1">{copy.title}</h1>
      <p className="ph-ilead">{copy.lead}</p>
      {updated && (
        <p className="ph-lgupd">
          {ui.updated}: {ui.date}
        </p>
      )}
      {ui.note && (
        <p className="ph-lgupd">
          {ui.note}{' '}
          <Link href={path} locale="en">
            {ui.noteLink}
          </Link>
        </p>
      )}
      <div className="ph-lggrid">
        <nav className="ph-lgtoc" aria-label={ui.toc}>
          <b>{ui.toc}</b>
          <ol>
            {copy.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.h}</a>
              </li>
            ))}
          </ol>
          <b style={{ marginTop: 18 }}>{ui.policies}</b>
          <ul>
            {LEGAL_PAGES.filter((p) => p.path !== path).map((p) => (
              <li key={p.path}>
                <Link href={p.path}>{ui.labels[p.path] ?? p.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ph-prose ph-lgbody">
          {copy.sections.map((s) => (
            <section key={s.id} id={s.id}>
              <h2>{s.h}</h2>
              {s.body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
