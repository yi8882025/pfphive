/**
 * Account area copy (settings menu, credit history labels, verification email) per locale.
 * Menu names here are the ones the legal and pricing pages refer to
 * (e.g. zh 「设置 → 账单」), so change them together.
 * Client-safe: no server imports.
 */
import { toolLocale, type ToolLocale } from './tool-copy';

export type AccountUi = {
  account: string;
  settings: string;
  generator: string;
  profile: string;
  credits: string;
  billing: string;
  payments: string;
  security: string;
  creditsNote: [string, string]; // text, pricing link
  type: Record<string, string>;
  scene: Record<string, string>;
};

export const ACCOUNT_UI: Record<ToolLocale, AccountUi> = {
  en: {
    account: 'Account',
    settings: 'Settings',
    generator: 'AI Generator',
    profile: 'Profile',
    credits: 'Credits',
    billing: 'Billing',
    payments: 'Payments',
    security: 'Security',
    creditsNote: ['1 credit = 1 AI image. Failed generations are refunded automatically.', 'Get more credits →'],
    type: { grant: 'Added', consume: 'Used' },
    scene: { payment: 'Credit pack', subscription: 'Monthly plan', renewal: 'Plan renewal', gift: 'Gift', reward: 'Reward', trial: 'Welcome credits' },
  },
  pt: {
    account: 'Minha conta',
    settings: 'Configurações',
    generator: 'Gerador com IA',
    profile: 'Perfil',
    credits: 'Créditos',
    billing: 'Cobrança',
    payments: 'Pedidos',
    security: 'Segurança',
    creditsNote: ['1 crédito = 1 imagem com IA. Gerações que falham são reembolsadas automaticamente.', 'Obter mais créditos →'],
    type: { grant: 'Adicionado', consume: 'Usado' },
    scene: { payment: 'Pacote de créditos', subscription: 'Plano mensal', renewal: 'Renovação do plano', gift: 'Presente', reward: 'Recompensa', trial: 'Créditos de boas-vindas' },
  },
  zh: {
    account: '我的账号',
    settings: '设置',
    generator: 'AI头像生成',
    profile: '个人资料',
    credits: '积分',
    billing: '账单',
    payments: '订单',
    security: '安全',
    creditsNote: ['1 积分 = 1 张 AI 图片，生成失败会自动退回。', '购买积分 →'],
    type: { grant: '获得', consume: '使用' },
    scene: { payment: '积分包', subscription: '月度会员', renewal: '会员续费', gift: '赠送', reward: '奖励', trial: '新人赠送' },
  },
  'zh-TW': {
    account: '我的帳號',
    settings: '設定',
    generator: 'AI頭貼生成',
    profile: '個人資料',
    credits: '點數',
    billing: '帳單',
    payments: '訂單',
    security: '安全性',
    creditsNote: ['1 點 = 1 張 AI 圖片，生成失敗會自動退回。', '購買點數 →'],
    type: { grant: '獲得', consume: '使用' },
    scene: { payment: '點數包', subscription: '月費方案', renewal: '方案續訂', gift: '贈送', reward: '獎勵', trial: '新手贈送' },
  },
  ja: {
    account: 'アカウント',
    settings: '設定',
    generator: 'AIアイコン生成',
    profile: 'プロフィール',
    credits: 'クレジット',
    billing: 'お支払い',
    payments: '注文履歴',
    security: 'セキュリティ',
    creditsNote: ['1クレジット＝AI画像1枚。生成に失敗した分は自動で返却されます。', 'クレジットを購入 →'],
    type: { grant: '追加', consume: '使用' },
    scene: { payment: 'クレジットパック', subscription: '月額プラン', renewal: 'プラン更新', gift: 'プレゼント', reward: '特典', trial: '登録特典' },
  },
  ko: {
    account: '내 계정',
    settings: '설정',
    generator: 'AI 프사 생성',
    profile: '프로필',
    credits: '크레딧',
    billing: '결제',
    payments: '주문 내역',
    security: '보안',
    creditsNote: ['크레딧 1개 = AI 이미지 1장. 생성에 실패하면 자동으로 돌려드려요.', '크레딧 구매 →'],
    type: { grant: '충전', consume: '사용' },
    scene: { payment: '크레딧 팩', subscription: '월 구독', renewal: '구독 갱신', gift: '선물', reward: '보상', trial: '가입 선물' },
  },
};

export const accountUi = (locale: string) => ACCOUNT_UI[toolLocale(locale)];

/** Verification email copy. `body` is split around the site name. */
export type VerifyCopy = { subject: string; preview: string; heading: string; body: [string, string]; button: string; expires: [string, string, string]; fallback: string; ignore: string };

export const VERIFY_EMAIL: Record<string, VerifyCopy> = {
  en: {
    subject: 'Verify your email',
    preview: 'Verify your email for',
    heading: 'Verify your email',
    body: ['Click the button below to verify your email address and finish signing in to ', '.'],
    button: 'Verify email',
    expires: ['This link will expire in ', '24 hours', '.'],
    fallback: 'If the button doesn’t work, copy and paste this link into your browser:',
    ignore: 'If you didn’t request this email, you can safely ignore it.',
  },
  pt: {
    subject: 'Confirme seu e-mail',
    preview: 'Confirme seu e-mail no',
    heading: 'Confirme seu e-mail',
    body: ['Clique no botão abaixo para confirmar seu e-mail e concluir o acesso ao ', '.'],
    button: 'Confirmar e-mail',
    expires: ['Este link expira em ', '24 horas', '.'],
    fallback: 'Se o botão não funcionar, copie e cole este link no navegador:',
    ignore: 'Se você não pediu este e-mail, pode ignorá-lo.',
  },
  zh: {
    subject: '验证你的邮箱',
    preview: '验证你的邮箱 ·',
    heading: '验证你的邮箱',
    body: ['点击下面的按钮验证邮箱，完成 ', ' 的登录。验证后即可获得 2 次免费 AI 生成。'],
    button: '验证邮箱',
    expires: ['链接将在 ', '24 小时', '后失效。'],
    fallback: '如果按钮无法点击，请把下面的链接复制到浏览器打开：',
    ignore: '如果不是你本人操作，忽略这封邮件即可。',
  },
  'zh-TW': {
    subject: '驗證你的信箱',
    preview: '驗證你的信箱 ·',
    heading: '驗證你的信箱',
    body: ['點擊下方按鈕驗證信箱，完成 ', ' 的登入。驗證後即可獲得 2 次免費 AI 生成。'],
    button: '驗證信箱',
    expires: ['連結將在 ', '24 小時', '後失效。'],
    fallback: '如果按鈕無法點擊，請將下方連結複製到瀏覽器開啟：',
    ignore: '如果不是你本人操作，請忽略這封信。',
  },
  ja: {
    subject: 'メールアドレスの確認',
    preview: 'メールアドレスの確認 ·',
    heading: 'メールアドレスを確認してください',
    body: ['下のボタンを押してメールアドレスを確認し、', 'へのログインを完了してください。確認後、AI生成を2回無料で使えます。'],
    button: 'メールアドレスを確認',
    expires: ['このリンクの有効期限は', '24時間', 'です。'],
    fallback: 'ボタンが使えない場合は、次のリンクをブラウザに貼り付けてください：',
    ignore: 'このメールに心当たりがない場合は、破棄してください。',
  },
  ko: {
    subject: '이메일 인증',
    preview: '이메일 인증 ·',
    heading: '이메일을 인증해 주세요',
    body: ['아래 버튼을 눌러 이메일을 인증하고 ', ' 로그인을 완료하세요. 인증하면 AI 생성 2회를 무료로 쓸 수 있어요.'],
    button: '이메일 인증하기',
    expires: ['이 링크는 ', '24시간', ' 후에 만료돼요.'],
    fallback: '버튼이 작동하지 않으면 아래 링크를 복사해 브라우저에 붙여 넣으세요:',
    ignore: '직접 요청하지 않았다면 이 메일은 무시하셔도 돼요.',
  },
};
