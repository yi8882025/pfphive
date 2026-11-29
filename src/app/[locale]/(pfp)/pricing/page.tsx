import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { PFP_PRODUCTS, usd } from '@/config/pfp-pricing';
import { BuyButton } from '@/shared/pfp/BuyButton';
import { Breadcrumbs, FaqSection, faqLd, JsonLd } from '@/shared/pfp/Inner';
import { toolLocale, type ToolLocale } from '@/shared/pfp/tool-copy';
import { toolBreadcrumbLd, toolMetadata } from '@/shared/pfp/tool-meta';

type Props = { params: Promise<{ locale: string }> };

const PATH = '/pricing';

type Card = { title: string; description: string; perks: string[] };
type Copy = {
  title: string;
  description: string;
  name: string;
  home: string;
  h1: [string, string];
  lead: [string, string, string, string, string]; // text, maker link, text, generator link, text
  popular: string;
  month: string;
  once: string;
  per: (cents: number) => string;
  subscribe: string;
  buy: (n: number) => string;
  note: [string, string, string]; // text, refund link, text
  faqLabel: string;
  faqWord: string;
  faq: { q: string; a: string }[];
  cards: Record<string, Card>;
};

const per = (c: number) => (c / 1).toFixed(1).replace(/\.0$/, '');

const COPY: Record<ToolLocale, Copy> = {
  en: {
    title: 'Pricing – AI PFP Generator Credits',
    description: 'PFPHive pricing: the gallery and PFP maker are free. AI generator credits start at $2.99 for 30 images, or $4.99 a month for 200.',
    name: 'Pricing',
    home: 'Home',
    h1: ['Simple', 'pricing'],
    lead: ['The gallery and the ', 'PFP maker', ' are free. Credits are only for the ', 'AI pfp generator', ' — 1 credit = 1 image.'],
    popular: 'Most popular',
    month: '/month',
    once: 'one-time',
    per: (c) => `≈ ${per(c)}¢ per image`,
    subscribe: 'Subscribe',
    buy: (n) => `Buy ${n} credits`,
    note: ['Prices in USD. Taxes may apply at checkout. Every new account gets 2 free generations after email verification. See the ', 'refund policy', '.'],
    faqLabel: 'Pricing',
    faqWord: 'FAQ',
    faq: [
      { q: 'What is free?', a: 'Browsing and downloading every pfp in the gallery, the Discord PFP Maker and the invisible pfp tool are free forever with no account. New accounts also get 2 free AI generations after verifying their email.' },
      { q: 'What does one credit buy?', a: 'One credit is one AI image — a square pfp or a 16:9 banner. If a generation fails, the credit is returned automatically.' },
      { q: 'Do credits expire?', a: 'Credits from a one-time pack last 12 months. Monthly plan credits refresh every billing month and unused ones do not roll over.' },
      { q: 'Can I cancel the monthly plan?', a: 'Yes, anytime from Settings → Billing. You keep your remaining credits until the end of the current month.' },
      { q: 'How do I pay?', a: 'Checkout is handled securely by our payment partner Waffo. We never see or store your card details.' },
    ],
    cards: {},
  },
  pt: {
    title: 'Preços – créditos do gerador de foto de perfil com IA',
    description: 'Preços do PFPHive: a galeria e o Criador de foto de perfil são grátis. Créditos do gerador com IA a partir de $2.99 por 30 imagens, ou $4.99 por mês por 200.',
    name: 'Preços',
    home: 'Início',
    h1: ['Preços', 'simples'],
    lead: ['A galeria e o ', 'Criador de foto de perfil', ' são grátis. Os créditos servem só para o ', 'Gerador de foto de perfil com IA', ' — 1 crédito = 1 imagem.'],
    popular: 'Mais popular',
    month: '/mês',
    once: 'pagamento único',
    per: (c) => `≈ ${per(c)}¢ por imagem`,
    subscribe: 'Assinar',
    buy: (n) => `Comprar ${n} créditos`,
    note: ['Preços em USD. Impostos podem ser cobrados no checkout. Toda conta nova ganha 2 gerações grátis depois da verificação do e-mail. Veja a ', 'Política de Reembolso', '.'],
    faqLabel: 'Preços',
    faqWord: 'Perguntas frequentes',
    faq: [
      { q: 'O que é grátis?', a: 'Navegar e baixar todas as fotos de perfil da galeria, o Criador de foto de perfil para Discord e a ferramenta de foto de perfil invisível são grátis para sempre, sem conta. Contas novas também ganham 2 gerações com IA grátis depois de verificar o e-mail.' },
      { q: 'O que um crédito compra?', a: 'Um crédito é uma imagem com IA — uma foto de perfil quadrada ou um banner 16:9. Se uma geração falhar, o crédito é devolvido automaticamente.' },
      { q: 'Os créditos expiram?', a: 'Os créditos de um pacote avulso valem por 12 meses. Os créditos do plano mensal são renovados a cada mês de cobrança, e os não usados não passam para o mês seguinte.' },
      { q: 'Posso cancelar o plano mensal?', a: 'Sim, a qualquer momento em Configurações → Cobrança. Você mantém os créditos restantes até o fim do mês atual.' },
      { q: 'Como eu pago?', a: 'O checkout é feito com segurança pelo nosso parceiro de pagamentos Waffo. Nós nunca vemos nem armazenamos os dados do seu cartão.' },
    ],
    cards: {
      'pfp-credits-30': { title: 'Inicial', description: 'Experimente alguns estilos.', perks: ['30 imagens com IA', 'Fotos de perfil e banners', 'Créditos válidos por 12 meses'] },
      'pfp-credits-100': { title: 'Criador', description: 'Encontre seu visual e um banner combinando.', perks: ['100 imagens com IA', 'Fotos de perfil e banners', 'Créditos válidos por 12 meses'] },
      'pfp-credits-300': { title: 'Estúdio', description: 'Para servidores, amigos e conteúdo.', perks: ['300 imagens com IA', 'Menor preço por imagem em compra avulsa', 'Créditos válidos por 12 meses'] },
      'pfp-monthly': { title: 'Mensal', description: 'Fotos de perfil novas todo mês.', perks: ['200 imagens com IA por mês', 'Cancele quando quiser', 'Créditos não usados expiram a cada mês'] },
    },
  },
  zh: {
    title: '价格 – AI头像生成积分套餐',
    description: 'PFPHive 价格：图库和头像制作工具免费。AI头像生成积分 $2.99 起 30 张，或每月 $4.99 享 200 张。',
    name: '价格',
    home: '首页',
    h1: ['简单透明的', '价格'],
    lead: ['图库和', '头像制作工具', '都免费。积分只用于', 'AI头像生成器', '——1 积分 = 1 张图。'],
    popular: '最受欢迎',
    month: '/月',
    once: '一次性',
    per: (c) => `每张约 ${per(c)} 美分`,
    subscribe: '开通会员',
    buy: (n) => `购买 ${n} 积分`,
    note: ['价格以美元计，结账时可能另加税费。新账号验证邮箱后送 2 次免费生成。详见', '退款政策', '。'],
    faqLabel: '价格',
    faqWord: '常见问题',
    faq: [
      { q: '哪些是免费的？', a: '浏览和下载图库里的所有头像、头像制作工具和透明头像工具永久免费，不用注册。新账号验证邮箱后还送 2 次 AI 生成。' },
      { q: '1 积分能做什么？', a: '1 积分 = 1 张 AI 图片，可以是方形头像，也可以是 16:9 横幅。生成失败会自动退回积分。' },
      { q: '积分会过期吗？', a: '一次性积分包的积分 12 个月内有效。月度会员的积分每个账单月刷新，没用完的不会累积到下个月。' },
      { q: '月度会员可以取消吗？', a: '可以，随时在「设置 → 账单」取消。剩余积分可以用到当月结束。' },
      { q: '怎么付款？', a: '结账由我们的支付合作方 Waffo 安全处理，我们看不到也不保存你的银行卡信息。' },
    ],
    cards: {
      'pfp-credits-30': { title: '入门包', description: '先试试几种风格。', perks: ['30 张 AI 图片', '头像和横幅都能生成', '积分 12 个月有效'] },
      'pfp-credits-100': { title: '创作包', description: '找到你的风格，再配一张同款横幅。', perks: ['100 张 AI 图片', '头像和横幅都能生成', '积分 12 个月有效'] },
      'pfp-credits-300': { title: '工作室包', description: '给社群、朋友和内容创作用。', perks: ['300 张 AI 图片', '一次性购买中单价最低', '积分 12 个月有效'] },
      'pfp-monthly': { title: '月度会员', description: '每个月都有新头像。', perks: ['每月 200 张 AI 图片', '随时取消', '未用完的积分当月失效'] },
    },
  },
  'zh-TW': {
    title: '價格 – AI頭貼生成點數方案',
    description: 'PFPHive 價格：圖庫和頭貼製作工具免費。AI頭貼生成點數 $2.99 起 30 張，或每月 $4.99 享 200 張。',
    name: '價格',
    home: '首頁',
    h1: ['簡單透明的', '價格'],
    lead: ['圖庫和', '頭貼製作工具', '都免費。點數只用於', 'AI頭貼產生器', '——1 點 = 1 張圖。'],
    popular: '最受歡迎',
    month: '/月',
    once: '一次付清',
    per: (c) => `每張約 ${per(c)} 美分`,
    subscribe: '開始訂閱',
    buy: (n) => `購買 ${n} 點`,
    note: ['價格以美元計，結帳時可能另加稅費。新帳號驗證信箱後送 2 次免費生成。詳見', '退款政策', '。'],
    faqLabel: '價格',
    faqWord: '常見問題',
    faq: [
      { q: '哪些是免費的？', a: '瀏覽和下載圖庫裡所有頭貼、頭貼製作工具和透明頭貼工具永久免費，不用註冊。新帳號驗證信箱後還送 2 次 AI 生成。' },
      { q: '1 點能做什麼？', a: '1 點 = 1 張 AI 圖片，可以是方形頭貼，也可以是 16:9 橫幅。生成失敗會自動退回點數。' },
      { q: '點數會過期嗎？', a: '一次性點數包的點數 12 個月內有效。月費方案的點數每個帳單月重置，沒用完的不會累積到下個月。' },
      { q: '月費方案可以取消嗎？', a: '可以，隨時在「設定 → 帳單」取消。剩餘點數可以用到當月結束。' },
      { q: '怎麼付款？', a: '結帳由我們的金流合作夥伴 Waffo 安全處理，我們看不到也不保存你的信用卡資料。' },
    ],
    cards: {
      'pfp-credits-30': { title: '入門包', description: '先試試幾種風格。', perks: ['30 張 AI 圖片', '頭貼和橫幅都能生成', '點數 12 個月有效'] },
      'pfp-credits-100': { title: '創作包', description: '找到你的風格，再配一張同款橫幅。', perks: ['100 張 AI 圖片', '頭貼和橫幅都能生成', '點數 12 個月有效'] },
      'pfp-credits-300': { title: '工作室包', description: '給社群、朋友和內容創作用。', perks: ['300 張 AI 圖片', '一次性購買中單價最低', '點數 12 個月有效'] },
      'pfp-monthly': { title: '月費方案', description: '每個月都有新頭貼。', perks: ['每月 200 張 AI 圖片', '隨時取消', '未用完的點數當月失效'] },
    },
  },
  ja: {
    title: '料金 – AIアイコン生成クレジット',
    description: 'PFPHiveの料金：ギャラリーとアイコンメーカーは無料。AIアイコン生成クレジットは30枚$2.99から、または月額$4.99で200枚。',
    name: '料金',
    home: 'ホーム',
    h1: ['シンプルな', '料金'],
    lead: ['ギャラリーと', 'アイコンメーカー', 'は無料。クレジットは', 'AIアイコンメーカー', 'でだけ使います。1クレジット＝1枚。'],
    popular: 'いちばん人気',
    month: '/月',
    once: '買い切り',
    per: (c) => `1枚あたり約${per(c)}セント`,
    subscribe: '申し込む',
    buy: (n) => `${n}クレジットを購入`,
    note: ['価格は米ドル表示です。決済時に税金がかかる場合があります。新規アカウントはメール認証後に2回無料で生成できます。詳しくは', '返金ポリシー', 'をご覧ください。'],
    faqLabel: '料金',
    faqWord: 'よくある質問',
    faq: [
      { q: '無料で使えるのは？', a: 'ギャラリーのアイコンの閲覧とダウンロード、アイコンメーカー、透明アイコンツールは、アカウントなしでずっと無料です。新規アカウントはメール認証後にAI生成を2回無料で使えます。' },
      { q: '1クレジットで何ができる？', a: '1クレジットでAI画像1枚。正方形のアイコンでも16:9のヘッダーでもOKです。生成に失敗した場合は自動で返却されます。' },
      { q: 'クレジットに有効期限はある？', a: '買い切りパックのクレジットは12か月有効です。月額プランのクレジットは請求月ごとに更新され、使わなかった分は翌月に繰り越されません。' },
      { q: '月額プランは解約できる？', a: 'はい、「設定 → お支払い」からいつでも解約できます。残りのクレジットはその月の終わりまで使えます。' },
      { q: '支払い方法は？', a: '決済は決済パートナーのWaffoが安全に処理します。当方がカード情報を見たり保存したりすることはありません。' },
    ],
    cards: {
      'pfp-credits-30': { title: 'スターター', description: 'いくつかの画風を試したい方に。', perks: ['AI画像30枚', 'アイコンもヘッダーも', 'クレジットは12か月有効'] },
      'pfp-credits-100': { title: 'クリエイター', description: '自分らしい1枚と、おそろいのヘッダーを。', perks: ['AI画像100枚', 'アイコンもヘッダーも', 'クレジットは12か月有効'] },
      'pfp-credits-300': { title: 'スタジオ', description: 'サーバー、友だち、コンテンツづくりに。', perks: ['AI画像300枚', '買い切りでいちばんお得', 'クレジットは12か月有効'] },
      'pfp-monthly': { title: '月額プラン', description: '毎月新しいアイコンを。', perks: ['毎月AI画像200枚', 'いつでも解約OK', '未使用分は月末で失効'] },
    },
  },
  ko: {
    title: '요금 – AI 프사 생성 크레딧',
    description: 'PFPHive 요금: 갤러리와 프사 테두리 도구는 무료. AI 프사 생성 크레딧은 30장 $2.99부터, 또는 월 $4.99에 200장.',
    name: '요금',
    home: '홈',
    h1: ['간단한', '요금제'],
    lead: ['갤러리와 ', '프사 테두리 도구', '는 무료예요. 크레딧은 ', 'AI 프사 만들기', '에만 써요. 크레딧 1개 = 이미지 1장.'],
    popular: '가장 인기',
    month: '/월',
    once: '1회 결제',
    per: (c) => `장당 약 ${per(c)}센트`,
    subscribe: '구독하기',
    buy: (n) => `${n} 크레딧 구매`,
    note: ['가격은 미국 달러 기준이며 결제 시 세금이 추가될 수 있어요. 새 계정은 이메일 인증 후 2회 무료로 생성할 수 있어요. 자세한 내용은 ', '환불 정책', '을 확인하세요.'],
    faqLabel: '요금',
    faqWord: '자주 묻는 질문',
    faq: [
      { q: '무료로 쓸 수 있는 건?', a: '갤러리의 모든 프사 보기와 다운로드, 프사 테두리 도구, 투명 프사 도구는 계정 없이 계속 무료예요. 새 계정은 이메일 인증 후 AI 생성을 2회 무료로 쓸 수 있어요.' },
      { q: '크레딧 1개로 뭘 할 수 있나요?', a: '크레딧 1개로 AI 이미지 1장을 만들어요. 정사각형 프사도, 16:9 배경도 돼요. 생성에 실패하면 크레딧은 자동으로 돌아와요.' },
      { q: '크레딧에 유효 기간이 있나요?', a: '1회 구매 팩의 크레딧은 12개월 동안 유효해요. 월 구독 크레딧은 결제월마다 새로 채워지고, 쓰지 않은 크레딧은 이월되지 않아요.' },
      { q: '월 구독은 해지할 수 있나요?', a: '네, 「설정 → 결제」에서 언제든 해지할 수 있어요. 남은 크레딧은 그달 말까지 쓸 수 있어요.' },
      { q: '어떻게 결제하나요?', a: '결제는 결제 파트너 Waffo가 안전하게 처리해요. 저희는 카드 정보를 보거나 저장하지 않아요.' },
    ],
    cards: {
      'pfp-credits-30': { title: '스타터', description: '여러 스타일을 가볍게 써 보고 싶다면.', perks: ['AI 이미지 30장', '프사와 배경 모두 가능', '크레딧 12개월 유효'] },
      'pfp-credits-100': { title: '크리에이터', description: '내 스타일을 찾고 어울리는 배경까지.', perks: ['AI 이미지 100장', '프사와 배경 모두 가능', '크레딧 12개월 유효'] },
      'pfp-credits-300': { title: '스튜디오', description: '서버, 친구들, 콘텐츠용으로.', perks: ['AI 이미지 300장', '1회 구매 중 장당 최저가', '크레딧 12개월 유효'] },
      'pfp-monthly': { title: '월 구독', description: '매달 새로운 프사를.', perks: ['매달 AI 이미지 200장', '언제든 해지 가능', '쓰지 않은 크레딧은 월말에 소멸'] },
    },
  },
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return toolMetadata(PATH, COPY[toolLocale(locale)], locale, '/assets/cyberpunk.webp');
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = COPY[toolLocale(locale)];
  const ld = { '@context': 'https://schema.org', '@graph': [toolBreadcrumbLd(c, PATH, locale), faqLd(c.faq)] };
  return (
    <>
      <JsonLd data={ld} />
      <div className="ph-wrap">
        <Breadcrumbs trail={[{ name: c.home, path: '/' }, { name: c.name }]} />
        <div className="ph-prhead">
          <h1 className="ph-ih1">
            {c.h1[0]} <span className="ph-gt">{c.h1[1]}</span>
          </h1>
          <p className="ph-ilead">
            {c.lead[0]}
            <Link href="/discord-pfp-maker">{c.lead[1]}</Link>
            {c.lead[2]}
            <Link href="/ai-pfp-generator">{c.lead[3]}</Link>
            {c.lead[4]}
          </p>
        </div>
        <div className="ph-prgrid">
          {PFP_PRODUCTS.map((p) => {
            const card = c.cards[p.product_id] ?? { title: p.title, description: p.description, perks: p.perks };
            return (
              <div key={p.product_id} className={`ph-prcard ${p.featured ? 'feat' : ''}`}>
                {p.featured && <span className="ph-prbadge">{c.popular}</span>}
                <h2>{card.title}</h2>
                <p className="ph-muted">{card.description}</p>
                <div className="ph-prprice">
                  <b>{usd(p.amount)}</b>
                  <span>{p.interval === 'month' ? c.month : c.once}</span>
                </div>
                <p className="ph-prper">{c.per(p.amount / p.credits)}</p>
                <ul>
                  {card.perks.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <BuyButton productId={p.product_id} featured={p.featured} label={p.interval === 'month' ? c.subscribe : c.buy(p.credits)} />
              </div>
            );
          })}
        </div>
        <p className="ph-prnote">
          {c.note[0]}
          <Link href="/refund-policy">{c.note[1]}</Link>
          {c.note[2]}
        </p>
        <FaqSection faq={c.faq} label={c.faqLabel} word={c.faqWord} />
      </div>
    </>
  );
}
