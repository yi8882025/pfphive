/**
 * Copy for the two tool pages (AI generator, avatar maker) and their client
 * components, per locale. Client-safe: no server imports.
 *
 * zh / zh-TW / ja / ko are written for local search habits, not translated
 * word for word: Chinese users search 头像 / 头像框, Taiwan 頭貼, Japan
 * アイコン, Korea 프사. Discord stays in the copy but is not the lead keyword
 * outside English.
 */

export type ToolLocale = 'en' | 'zh' | 'zh-TW' | 'ja' | 'ko' | 'pt';
export const TOOL_LOCALES: ToolLocale[] = ['en', 'zh', 'zh-TW', 'ja', 'ko', 'pt'];
export const toolLocale = (l: string): ToolLocale => ((TOOL_LOCALES as string[]).includes(l) ? (l as ToolLocale) : 'en');

/** prose: plain strings and [text, linkKey] pairs; the page resolves link keys to hrefs */
export type LinkKey = 'maker' | 'gen' | 'banners' | 'pricing' | 'anime' | 'aesthetic' | 'invisible';
export type Prose = (string | [string, LinkKey])[];

export type ToolPage = {
  title: string;
  description: string;
  name: string; // breadcrumb + schema name
  h1: [string, string];
  lead: string;
  pills: string[];
  kick: string;
  how: [string, string];
  steps: [string, string][];
  prose: Prose;
  navH2: string;
  navP: string;
  exH2?: [string, string];
  exBtn?: string;
  faqLabel: string;
  faqWord: string;
  faq: { q: string; a: string }[];
  home: string;
};

export type GenUi = {
  title: string;
  credits: (n: number) => string;
  getMore: string;
  describe: string;
  optional: string;
  placeholder: string;
  surprise: string;
  style: string;
  subject: string;
  mood: string;
  color: string;
  format: string;
  loading: string;
  signUp: string;
  verify: string;
  buy: string;
  starting: string;
  generate: (n: number) => string;
  errors: Record<string, string>;
  failed: string;
  seePacks: string;
  note: string;
  creations: string;
  saved: (n: number) => string;
  emptyIn: string;
  emptyOut: string;
  download: string;
  addRing: string;
  del: string;
  generating: string;
  ideas: string[];
  names: Record<string, string>;
};

export type MakerUi = {
  shape: string;
  avatar: string;
  server: string;
  undo: string;
  redo: string;
  reset: string;
  canvas: string;
  dropHere: string;
  zoom: string;
  edit: string;
  ai: string;
  free2: string;
  image: string;
  upload: [string, string, string];
  samples: string;
  sample: (n: number) => string;
  ringStyle: string;
  rings: Record<string, string>;
  ringColor: string;
  ringWidth: string;
  bg: string;
  transparent: string;
  effects: string;
  glow: string;
  grain: string;
  describe: string;
  placeholder: string;
  style: string;
  styleChips: string[];
  openGen: string;
  aiNote: string;
  live: [string, string];
  realSizes: string;
  profile: string;
  pronoun: string;
  about: string;
  aboutText: string;
  members: string;
  online: string;
  chat: string;
  t1: string;
  t2: string;
  msg1: string;
  msg2: string;
  fmt: string;
  exportFor: string;
  corners: string;
  square: string;
  download: string;
};

/* ------------------------------------------------------------------ pages */

export const GEN_PAGE: Record<ToolLocale, ToolPage> = {
  en: {
    title: 'AI PFP Generator – Make Original Anime Profile Pictures',
    description:
      'Free AI pfp generator: pick a style, subject, mood and color and get an original anime profile picture or Discord banner in about 20 seconds. 2 free generations.',
    name: 'AI PFP Generator',
    h1: ['AI PFP', 'Generator'],
    lead: 'Original anime profile pictures and banners from a few clicks — no drawing, no copying existing characters.',
    pills: ['✓ 2 free generations', '✓ Original art', '✓ Private to you'],
    kick: 'How to',
    how: ['How to make an AI pfp', 'in 4 steps'],
    steps: [
      ['Describe it (or don’t)', 'Type a few details like hair, outfit or background — or tap Surprise me. You can also leave it empty and use the presets only.'],
      ['Pick the look', 'Choose a style (anime, chibi, manga ink, cyberpunk…), a subject, a mood and the main color. Square 1:1 for a pfp, 16:9 for a banner.'],
      ['Generate', 'Each image takes about 20 seconds and costs 1 credit. New accounts get 2 free credits after verifying their email.'],
      ['Download or add a ring', 'Download the PNG, or open it in the Discord PFP Maker to add a neon ring and export at the exact size for Discord, Instagram or TikTok.'],
    ],
    prose: [
      'The generator is built for profile pictures: faces are centered and kept large so they still read at 40 px in a Discord member list. Want a frame around it? Send any result to the ',
      ['Discord PFP Maker', 'maker'],
      ' and add a neon ring. For a matching header, switch the format to 16:9 or pick one from the ',
      ['Discord banner', 'banners'],
      ' gallery. Need more images? See the ',
      ['credit packs', 'pricing'],
      '.',
    ],
    navH2: 'Free pfp galleries',
    navP: 'Ready-made pfps, free to download, no account needed.',
    exH2: ['Prefer a ready-made one?', 'Browse free pfps'],
    exBtn: 'All anime pfps →',
    faqLabel: 'AI PFP Generator',
    faqWord: 'FAQ',
    home: 'Home',
    faq: [
      { q: 'Is the AI pfp generator free?', a: 'Every new account gets 2 free generations after email verification. After that, credit packs start at $2.99 for 30 images, and a monthly plan is available. The gallery and the PFP maker stay completely free.' },
      { q: 'Can I use the generated pfp anywhere?', a: 'Yes. Images you generate are yours to use as a profile picture or banner on Discord, Instagram, TikTok, Steam or anywhere else, including streams and social posts.' },
      { q: 'Will my pfp look like an existing anime character?', a: 'No. Every prompt asks for an original character, so you get a new design instead of a copy of a character from an existing series.' },
      { q: 'Are my generated images public?', a: 'No. Your creations are private to your account. They are not added to the public gallery.' },
      { q: 'What if a generation fails?', a: 'Failed generations are refunded automatically — the credit goes straight back to your balance.' },
    ],
  },
  pt: {
    title: 'Gerador de foto de perfil com IA – fotos anime',
    description:
      'Gerador de foto de perfil com IA grátis: escolha estilo, tema, clima e cor e receba uma foto de perfil anime original ou banner para Discord em cerca de 20 s.',
    name: 'Gerador de foto de perfil com IA',
    h1: ['Gerador de foto de perfil', 'com IA'],
    lead: 'Fotos de perfil e banners anime originais em poucos cliques — sem desenhar e sem copiar personagens que já existem.',
    pills: ['✓ 2 gerações grátis', '✓ Arte original', '✓ Só você vê'],
    kick: 'Passo a passo',
    how: ['Como criar uma foto de perfil com IA', 'em 4 passos'],
    steps: [
      ['Descreva (se quiser)', 'Digite alguns detalhes, como cabelo, roupa ou cenário — ou toque em Me surpreenda. Você também pode deixar em branco e usar só as predefinições.'],
      ['Escolha o visual', 'Escolha um estilo (anime, chibi, mangá nanquim, cyberpunk…), um tema, um clima e a cor principal. Quadrado 1:1 para foto de perfil, 16:9 para banner.'],
      ['Gere', 'Cada imagem leva cerca de 20 segundos e custa 1 crédito. Contas novas ganham 2 créditos grátis depois de verificar o e-mail.'],
      ['Baixe ou adicione uma borda', 'Baixe o PNG ou abra no Criador de foto de perfil para Discord para adicionar uma borda neon e exportar no tamanho exato para Discord, Instagram ou TikTok.'],
    ],
    prose: [
      'O gerador foi feito para fotos de perfil: o rosto fica centralizado e grande, para continuar reconhecível com 40 px na lista de membros do Discord. Quer uma moldura em volta? Envie qualquer resultado para o ',
      ['Criador de foto de perfil para Discord', 'maker'],
      ' e adicione uma borda neon. Para um banner combinando, mude o formato para 16:9 ou escolha um na galeria de ',
      ['banner para Discord', 'banners'],
      '. Precisa de mais imagens? Confira os ',
      ['pacotes de créditos', 'pricing'],
      '.',
    ],
    navH2: 'Galerias de fotos de perfil grátis',
    navP: 'Fotos de perfil prontas, grátis para baixar, sem precisar de conta.',
    exH2: ['Prefere uma pronta?', 'Veja fotos de perfil grátis'],
    exBtn: 'Todas as fotos de perfil anime →',
    faqLabel: 'Gerador de foto de perfil com IA',
    faqWord: 'Perguntas frequentes',
    home: 'Início',
    faq: [
      { q: 'O gerador de foto de perfil com IA é grátis?', a: 'Toda conta nova ganha 2 gerações grátis depois da verificação do e-mail. Depois disso, os pacotes de créditos começam em $2.99 por 30 imagens, e também há um plano mensal. A galeria e o Criador de foto de perfil continuam totalmente grátis.' },
      { q: 'Posso usar a foto de perfil gerada em qualquer lugar?', a: 'Sim. As imagens que você gera são suas para usar como foto de perfil ou banner no Discord, Instagram, WhatsApp, TikTok, Steam ou em qualquer outro lugar, inclusive em lives e posts nas redes sociais.' },
      { q: 'Minha foto de perfil vai parecer um personagem de anime que já existe?', a: 'Não. Todo prompt pede um personagem original, então você recebe um design novo, e não a cópia de um personagem de uma série existente.' },
      { q: 'As imagens que eu gero são públicas?', a: 'Não. Suas criações são privadas e ficam só na sua conta. Elas não entram na galeria pública.' },
      { q: 'E se uma geração falhar?', a: 'Gerações que falham são reembolsadas automaticamente — o crédito volta direto para o seu saldo.' },
    ],
  },
  zh: {
    title: 'AI头像生成器 – 免费在线生成原创动漫头像',
    description: 'AI头像生成器：选风格、角色、氛围和主色，约 20 秒生成一张原创动漫头像或横幅。支持Q版、漫画线稿、赛博朋克等风格，注册送 2 次免费生成。',
    name: 'AI头像生成器',
    h1: ['AI', '头像生成器'],
    lead: '点几下就能得到一张原创动漫头像——不用会画画，也不会撞脸现成的动漫角色。',
    pills: ['✓ 注册送 2 次', '✓ 原创画风', '✓ 只有你能看到'],
    kick: '教程',
    how: ['AI生成头像', '只要 4 步'],
    steps: [
      ['写几句描述（也可以不写）', '比如发色、衣服、背景，中文就行；没灵感就点「随机灵感」。留空也可以，只用下面的选项来生成。'],
      ['选画风', '选择风格（动漫、Q版、漫画线稿、赛博朋克……）、角色、氛围和主色。1:1 用作头像，16:9 用作横幅或背景图。'],
      ['开始生成', '每张大约 20 秒，消耗 1 积分。新账号验证邮箱后送 2 积分，相当于免费生成 2 张。'],
      ['下载或加头像框', '直接下载 PNG，或者送到头像制作工具里加一圈发光边框，按微信、QQ、抖音、小红书常用尺寸导出。'],
    ],
    prose: [
      '这个生成器专门为头像做了优化：脸放在正中间、占比够大，缩到聊天列表里的小圆圈也一眼能认出来。想加个发光边框？把结果送到',
      ['头像制作工具', 'maker'],
      '里就行。要做同款主页背景图，把比例切到 16:9，或者直接去',
      ['横幅图库', 'banners'],
      '挑一张。需要更多次数，可以看看',
      ['积分套餐', 'pricing'],
      '。',
    ],
    navH2: '免费头像图库',
    navP: '现成的头像，免费下载，不用注册。',
    exH2: ['不想等？', '直接挑现成的头像'],
    exBtn: '全部动漫头像 →',
    faqLabel: 'AI头像生成器',
    faqWord: '常见问题',
    home: '首页',
    faq: [
      { q: 'AI头像生成器免费吗？', a: '新账号验证邮箱后送 2 次免费生成。之后可以买积分包，$2.99 起 30 张，也有月度会员。图库和头像制作工具一直免费。' },
      { q: '生成的头像可以随便用吗？', a: '可以。你生成的图片可以用作微信、QQ、抖音、小红书、微博、Discord 等任何平台的头像或背景图，个人使用没有限制。' },
      { q: '会生成和某个动漫角色一模一样的头像吗？', a: '不会。每次生成都会要求原创角色，你得到的是全新的设计，不是现有作品里的角色。' },
      { q: '我生成的图片会公开吗？', a: '不会。生成的图片只在你自己的账号里能看到，不会出现在公开图库里。' },
      { q: '生成失败了怎么办？', a: '失败会自动退回积分，那 1 积分会马上回到你的余额里。' },
    ],
  },
  'zh-TW': {
    title: 'AI頭貼產生器 – 免費線上生成原創動漫頭貼',
    description: 'AI頭貼產生器：選風格、角色、氛圍和主色，約 20 秒生成一張原創動漫頭貼或封面圖。支援Q版、漫畫黑白、賽博龐克等畫風，註冊送 2 次免費生成。',
    name: 'AI頭貼產生器',
    h1: ['AI', '頭貼產生器'],
    lead: '點幾下就有一張原創動漫頭貼——不用會畫畫，也不會跟現有的動漫角色撞臉。',
    pills: ['✓ 註冊送 2 次', '✓ 原創畫風', '✓ 只有你看得到'],
    kick: '教學',
    how: ['用AI做頭貼', '只要 4 步'],
    steps: [
      ['寫幾句描述（不寫也行）', '例如髮色、衣服、背景，用中文就可以；沒靈感就按「隨機靈感」。留空也行，只用下面的選項生成。'],
      ['選畫風', '選擇風格（動漫、Q版、漫畫黑白、賽博龐克……）、角色、氛圍和主色。1:1 當頭貼，16:9 當封面或橫幅。'],
      ['開始生成', '每張約 20 秒，扣 1 點額度。新帳號驗證信箱後送 2 點，等於免費生成 2 張。'],
      ['下載或加外框', '直接下載 PNG，或丟到頭貼製作工具加一圈發光外框，依 IG、LINE、Threads、Discord 的尺寸匯出。'],
    ],
    prose: [
      '這個產生器專為頭貼調整過：臉放在正中央、比例夠大，縮成聊天列表裡的小圓圈也認得出來。想加發光外框？把結果送到',
      ['頭貼製作工具', 'maker'],
      '就好。想要同款封面圖，把比例切到 16:9，或直接到',
      ['橫幅圖庫', 'banners'],
      '挑一張。需要更多次數，可以看看',
      ['點數方案', 'pricing'],
      '。',
    ],
    navH2: '免費頭貼圖庫',
    navP: '現成頭貼，免費下載，不用註冊。',
    exH2: ['不想等？', '直接挑現成頭貼'],
    exBtn: '全部動漫頭貼 →',
    faqLabel: 'AI頭貼產生器',
    faqWord: '常見問題',
    home: '首頁',
    faq: [
      { q: 'AI頭貼產生器免費嗎？', a: '新帳號驗證信箱後送 2 次免費生成。之後可以購買點數包，$2.99 起 30 張，也有月費方案。圖庫和頭貼製作工具永遠免費。' },
      { q: '生成的頭貼可以拿去用嗎？', a: '可以。你生成的圖片可以當 IG、LINE、Threads、Facebook、Discord 等任何平台的頭貼或封面，個人使用沒有限制。' },
      { q: '會生成跟某個動漫角色一樣的頭貼嗎？', a: '不會。每次生成都要求原創角色，你拿到的是全新設計，不是現有作品裡的角色。' },
      { q: '我生成的圖片會公開嗎？', a: '不會。生成的圖片只存在你的帳號裡，不會放進公開圖庫。' },
      { q: '生成失敗怎麼辦？', a: '失敗會自動退回點數，那 1 點會馬上回到你的餘額。' },
    ],
  },
  ja: {
    title: 'AIアイコンメーカー – オリジナルのアニメ風アイコンを無料で作成',
    description: 'AIアイコンメーカー：画風・キャラ・雰囲気・メインカラーを選ぶだけで、約20秒でオリジナルのアニメ風アイコンやヘッダー画像を作成。ちびキャラ、モノクロ漫画、サイバーパンクにも対応。登録で2回無料。',
    name: 'AIアイコンメーカー',
    h1: ['AI', 'アイコンメーカー'],
    lead: '数タップでオリジナルのアニメ風アイコン。絵が描けなくても大丈夫、既存キャラのコピーにもなりません。',
    pills: ['✓ 登録で2回無料', '✓ オリジナル作画', '✓ 自分だけに表示'],
    kick: '作り方',
    how: ['AIアイコンの作り方', '4ステップ'],
    steps: [
      ['イメージを書く（省略OK）', '髪色・服・背景などを日本語で数語。思いつかなければ「おまかせ」をタップ。空欄のままプリセットだけで作ることもできます。'],
      ['見た目を選ぶ', '画風（アニメ、ちびキャラ、モノクロ漫画、サイバーパンク…）、キャラ、雰囲気、メインカラーを選択。アイコンは1:1、ヘッダーは16:9。'],
      ['生成する', '1枚およそ20秒、1クレジットを使います。新規アカウントはメール認証後に2クレジット（2枚分）を無料でプレゼント。'],
      ['保存 or 枠をつける', 'PNGで保存するか、アイコンメーカーで光る枠をつけて X・Instagram・LINE・Discord のサイズで書き出し。'],
    ],
    prose: [
      'アイコン用に調整しているので、顔が中央に大きく入り、タイムラインの小さな丸アイコンでもちゃんと見分けられます。枠をつけたいときは結果を',
      ['アイコンメーカー', 'maker'],
      'へ。おそろいのヘッダーは比率を16:9にするか、',
      ['ヘッダー画像ギャラリー', 'banners'],
      'から選んでください。もっと作りたい場合は',
      ['クレジットパック', 'pricing'],
      'をどうぞ。',
    ],
    navH2: '無料アイコンギャラリー',
    navP: 'できあがったアイコンを無料ダウンロード。登録不要。',
    exH2: ['すぐ欲しいなら', 'ギャラリーから選ぶ'],
    exBtn: 'アニメアイコン一覧 →',
    faqLabel: 'AIアイコンメーカー',
    faqWord: 'よくある質問',
    home: 'ホーム',
    faq: [
      { q: 'AIアイコンメーカーは無料ですか？', a: '新規アカウントはメール認証後に2回無料で生成できます。その後は30枚$2.99からのクレジットパックや月額プランがあります。ギャラリーとアイコンメーカーはずっと無料です。' },
      { q: '作ったアイコンはどこでも使えますか？', a: 'はい。X（Twitter）、Instagram、LINE、TikTok、Discord など、どのサービスのアイコンやヘッダーにも個人利用で自由に使えます。' },
      { q: '既存のアニメキャラに似てしまいませんか？', a: '毎回オリジナルキャラクターとして生成するので、既存作品のキャラクターのコピーにはなりません。' },
      { q: '生成した画像は公開されますか？', a: 'いいえ。生成した画像はあなたのアカウント内だけに保存され、公開ギャラリーには載りません。' },
      { q: '生成に失敗したら？', a: '失敗した分のクレジットは自動で返却され、すぐ残高に戻ります。' },
    ],
  },
  ko: {
    title: 'AI 프사 만들기 – 나만의 애니 프사 무료 생성기',
    description: 'AI 프사 생성기: 그림체·캐릭터·분위기·메인 컬러만 고르면 약 20초 만에 오리지널 애니 프사나 배경 이미지를 만들어요. 치비, 흑백 만화, 사이버펑크 스타일 지원. 가입 시 2회 무료.',
    name: 'AI 프사 만들기',
    h1: ['AI', '프사 만들기'],
    lead: '몇 번만 탭하면 나만의 애니 프사 완성. 그림 실력 없어도 되고, 기존 캐릭터를 베끼지도 않아요.',
    pills: ['✓ 가입 시 2회 무료', '✓ 오리지널 그림', '✓ 나만 볼 수 있음'],
    kick: '사용법',
    how: ['AI로 프사 만들기', '4단계면 끝'],
    steps: [
      ['원하는 느낌 적기 (생략 가능)', '머리색, 옷, 배경 등을 한국어로 몇 단어. 떠오르지 않으면 「랜덤 아이디어」를 누르세요. 비워 두고 옵션만으로 만들어도 돼요.'],
      ['스타일 고르기', '그림체(애니, 치비, 흑백 만화, 사이버펑크…), 캐릭터, 분위기, 메인 컬러를 선택. 프사는 1:1, 배경은 16:9.'],
      ['생성하기', '한 장에 약 20초, 크레딧 1개가 들어요. 새 계정은 이메일 인증 후 2크레딧(2장)을 무료로 드려요.'],
      ['저장하거나 테두리 넣기', 'PNG로 저장하거나, 프사 테두리 만들기 도구에서 빛나는 링을 넣고 카톡·인스타·디스코드 크기로 내보내세요.'],
    ],
    prose: [
      '프사용으로 맞춰져 있어서 얼굴이 가운데에 크게 들어가고, 채팅 목록의 작은 동그라미에서도 잘 보여요. 테두리를 넣고 싶다면 결과를 ',
      ['프사 테두리 만들기', 'maker'],
      '로 보내세요. 같은 느낌의 배경 이미지는 비율을 16:9로 바꾸거나 ',
      ['배경 이미지 갤러리', 'banners'],
      '에서 골라도 돼요. 더 많이 만들려면 ',
      ['크레딧 요금제', 'pricing'],
      '를 확인하세요.',
    ],
    navH2: '무료 프사 갤러리',
    navP: '완성된 프사를 무료로 저장하세요. 가입 필요 없음.',
    exH2: ['기다리기 싫다면?', '완성된 프사 고르기'],
    exBtn: '애니 프사 전체 보기 →',
    faqLabel: 'AI 프사 만들기',
    faqWord: '자주 묻는 질문',
    home: '홈',
    faq: [
      { q: 'AI 프사 생성기는 무료인가요?', a: '새 계정은 이메일 인증 후 2회 무료로 생성할 수 있어요. 이후에는 30장 $2.99부터 시작하는 크레딧 팩이나 월 구독을 이용할 수 있어요. 갤러리와 프사 테두리 도구는 계속 무료예요.' },
      { q: '만든 프사는 어디서든 써도 되나요?', a: '네. 카카오톡, 인스타그램, 틱톡, 디스코드 등 어떤 서비스의 프사나 배경으로도 개인적으로 자유롭게 쓸 수 있어요.' },
      { q: '기존 애니 캐릭터와 똑같이 나오지는 않나요?', a: '매번 오리지널 캐릭터로 생성하기 때문에 기존 작품 속 캐릭터를 베낀 그림이 나오지 않아요.' },
      { q: '내가 만든 이미지가 공개되나요?', a: '아니요. 생성한 이미지는 내 계정에서만 볼 수 있고 공개 갤러리에 올라가지 않아요.' },
      { q: '생성에 실패하면요?', a: '실패한 크레딧은 자동으로 환불되어 바로 잔액으로 돌아가요.' },
    ],
  },
};

export const MAKER_PAGE: Record<ToolLocale, ToolPage> = {
  en: {
    title: 'Discord PFP Maker – Free Circle Avatar Editor',
    description: 'Free Discord pfp maker: crop any image into a circle avatar, add a neon or gradient ring and export at the exact Discord size. Runs in your browser, no sign-up.',
    name: 'Discord PFP Maker',
    h1: ['Discord PFP', 'Maker'],
    lead: 'Crop, ring, glow, export — a free avatar editor that runs entirely in your browser.',
    pills: ['✓ Free', '✓ No sign-up', '✓ Image stays on your device'],
    kick: 'How to',
    how: ['How to make a Discord pfp', 'in 4 steps'],
    steps: [
      ['Add your image', 'Upload, drag and drop or paste any picture — or start from one of the sample pfps. The file never leaves your device.'],
      ['Frame the face', 'Drag the image to move it and use the zoom slider until the face fills the circle. Faces read best at small sizes.'],
      ['Add a ring', 'Pick Neon, Gradient, Double, Glitch or Sparkle, then set the color and width. Outer glow makes it pop on dark mode.'],
      ['Export for Discord', 'Choose Discord, Instagram, TikTok or Steam and download a PNG with transparent corners, ready to upload.'],
    ],
    prose: [
      'Need a picture to start with? Pick one from the ',
      ['anime pfp', 'anime'],
      ' collection or the ',
      ['aesthetic pfp', 'aesthetic'],
      ' gallery, open it and choose “Add a ring in the Maker” — it loads here with the ring tools ready. Going for no avatar at all? Grab an ',
      ['invisible pfp', 'invisible'],
      ' instead.',
    ],
    navH2: 'Start from a gallery',
    navP: 'Free pfps that work well with a ring.',
    faqLabel: 'Discord PFP Maker',
    faqWord: 'FAQ',
    home: 'Home',
    faq: [
      { q: 'What size should a Discord pfp be?', a: 'Upload a square image of at least 128 × 128; Discord crops it to a circle. The maker exports 1024 × 1024, which stays sharp on high-density screens and in the profile popout.' },
      { q: 'Is the Discord PFP Maker free?', a: 'Yes. Editing and exporting are free with no watermark and no sign-up. Only the optional AI generator needs an account, and it includes 2 free generations.' },
      { q: 'Are my images uploaded anywhere?', a: 'No. The editor draws on a canvas inside your browser, so the image you add is never sent to our servers.' },
      { q: 'Why does my ring look cut off on Discord?', a: 'Discord crops avatars to a circle slightly inside the image edge. The maker keeps the ring inside a safe margin, so it shows fully as long as you upload the exported file without extra cropping.' },
    ],
  },
  pt: {
    title: 'Criador de foto de perfil para Discord – grátis',
    description: 'Criador de foto de perfil para Discord grátis: recorte em círculo, adicione borda neon ou degradê e exporte no tamanho exato. Roda no navegador, sem cadastro.',
    name: 'Criador de foto de perfil para Discord',
    h1: ['Criador de foto de perfil', 'para Discord'],
    lead: 'Recorte, borda, brilho, exportação — um editor de avatar grátis que funciona inteiro no seu navegador.',
    pills: ['✓ Grátis', '✓ Sem cadastro', '✓ A imagem fica no seu aparelho'],
    kick: 'Passo a passo',
    how: ['Como criar uma foto de perfil para Discord', 'em 4 passos'],
    steps: [
      ['Adicione sua imagem', 'Envie, arraste e solte ou cole qualquer imagem — ou comece com uma das fotos de perfil de exemplo. O arquivo nunca sai do seu aparelho.'],
      ['Enquadre o rosto', 'Arraste a imagem para movê-la e use o controle de zoom até o rosto preencher o círculo. Rostos funcionam melhor em tamanhos pequenos.'],
      ['Adicione uma borda', 'Escolha Neon, Degradê, Duplo, Glitch ou Brilhos e depois ajuste a cor e a espessura. O brilho externo faz a borda se destacar no modo escuro.'],
      ['Exporte para o Discord', 'Escolha Discord, Instagram, TikTok ou Steam e baixe um PNG com cantos transparentes, pronto para enviar.'],
    ],
    prose: [
      'Precisa de uma imagem para começar? Escolha uma da coleção de ',
      ['foto de perfil anime', 'anime'],
      ' ou da galeria de ',
      ['foto de perfil aesthetic', 'aesthetic'],
      ', abra e escolha “Colocar borda no Criador” — ela carrega aqui com as ferramentas de borda prontas. Prefere ficar sem avatar nenhum? Pegue uma ',
      ['foto de perfil invisível', 'invisible'],
      '.',
    ],
    navH2: 'Comece por uma galeria',
    navP: 'Fotos de perfil grátis que ficam ótimas com uma borda.',
    faqLabel: 'Criador de foto de perfil para Discord',
    faqWord: 'Perguntas frequentes',
    home: 'Início',
    faq: [
      { q: 'Qual o tamanho ideal de uma foto de perfil para Discord?', a: 'Envie uma imagem quadrada de pelo menos 128 × 128; o Discord recorta em círculo. O criador exporta em 1024 × 1024, que continua nítido em telas de alta densidade e no pop-up do perfil.' },
      { q: 'O Criador de foto de perfil para Discord é grátis?', a: 'Sim. Editar e exportar é grátis, sem marca d’água e sem cadastro. Só o gerador com IA, que é opcional, precisa de conta, e ele inclui 2 gerações grátis.' },
      { q: 'Minhas imagens são enviadas para algum lugar?', a: 'Não. O editor desenha em um canvas dentro do seu navegador, então a imagem que você adiciona nunca é enviada aos nossos servidores.' },
      { q: 'Por que minha borda aparece cortada no Discord?', a: 'O Discord recorta os avatares em círculo um pouco para dentro da borda da imagem. O criador mantém a borda dentro de uma margem de segurança, então ele aparece inteiro desde que você envie o arquivo exportado sem recortar de novo.' },
    ],
  },
  zh: {
    title: '头像制作 – 免费在线圆形头像框制作工具',
    description: '免费在线头像制作：把任意图片裁成圆形头像，加发光、渐变等头像框，按微信、QQ、抖音、Discord 尺寸导出 PNG。全程在浏览器里完成，不用注册，图片不上传。',
    name: '头像制作',
    h1: ['圆形头像', '制作工具'],
    lead: '裁剪、加框、发光、导出——免费的在线头像编辑器，全程在你的浏览器里完成。',
    pills: ['✓ 免费', '✓ 不用注册', '✓ 图片不上传'],
    kick: '教程',
    how: ['做一个带框头像', '只要 4 步'],
    steps: [
      ['放入图片', '上传、拖进来或直接粘贴图片，也可以从示例头像开始。图片只在你的设备上处理，不会上传。'],
      ['调整脸的位置', '拖动图片移动位置，用缩放条放大，让脸填满圆圈。头像越小，脸越要大。'],
      ['加头像框', '选霓虹、渐变、双层、故障风或星光，再调颜色和粗细。打开外发光，在深色模式下更显眼。'],
      ['导出', '选择 Discord、Instagram、TikTok 或 Steam 尺寸，下载四角透明的 PNG，直接就能上传。'],
    ],
    prose: [
      '还没有合适的图？去',
      ['动漫头像', 'anime'],
      '或',
      ['氛围感头像', 'aesthetic'],
      '图库挑一张，打开后点「去制作器加光环」，就会带着图片回到这里。想用空白头像？试试',
      ['透明头像', 'invisible'],
      '。',
    ],
    navH2: '从图库挑一张开始',
    navP: '这些免费头像加上头像框效果都很好。',
    faqLabel: '头像制作',
    faqWord: '常见问题',
    home: '首页',
    faq: [
      { q: '头像用多大尺寸合适？', a: '大部分平台会把方图裁成圆形显示。这里默认导出 1024 × 1024，在高清屏、个人资料大图里都很清楚；也可以按 Instagram 1080、TikTok 720 等尺寸导出。' },
      { q: '头像制作工具收费吗？', a: '完全免费，没有水印，不用注册。只有可选的 AI 生成需要账号，注册送 2 次免费生成。' },
      { q: '我的图片会被上传吗？', a: '不会。编辑器在你浏览器里的画布上绘制，你放进来的图片不会发送到我们的服务器。' },
      { q: '上传后头像框被裁掉了一圈怎么办？', a: '平台裁圆时会比图片边缘稍微往里一点。工具已经把头像框留在安全范围内，只要直接上传导出的文件、不再二次裁剪，就能完整显示。' },
    ],
  },
  'zh-TW': {
    title: '頭貼製作 – 免費線上圓形頭貼外框工具',
    description: '免費線上頭貼製作：把任何圖片裁成圓形頭貼，加上發光、漸層外框，依 IG、LINE、Discord 尺寸匯出 PNG。全程在瀏覽器完成，不用註冊，圖片不會上傳。',
    name: '頭貼製作',
    h1: ['圓形頭貼', '製作工具'],
    lead: '裁切、加框、發光、匯出——免費的線上頭貼編輯器，全程在你的瀏覽器裡完成。',
    pills: ['✓ 免費', '✓ 不用註冊', '✓ 圖片不上傳'],
    kick: '教學',
    how: ['做一張有框的頭貼', '只要 4 步'],
    steps: [
      ['放入圖片', '上傳、拖曳或直接貼上圖片，也可以從範例頭貼開始。檔案只在你的裝置上處理，不會上傳。'],
      ['調整臉的位置', '拖動圖片移動位置，用縮放條放大，讓臉填滿圓圈。頭貼越小，臉越要大。'],
      ['加上外框', '選霓虹、漸層、雙層、故障風或星光，再調顏色和粗細。開啟外發光，在深色模式更搶眼。'],
      ['匯出', '選擇 Discord、Instagram、TikTok 或 Steam 尺寸，下載四角透明的 PNG，馬上就能上傳。'],
    ],
    prose: [
      '還沒有圖？到',
      ['動漫頭貼', 'anime'],
      '或',
      ['氛圍感頭貼', 'aesthetic'],
      '圖庫挑一張，打開後按「到製作器加光圈」，就會帶著圖片回到這裡。想用空白頭貼？試試',
      ['透明頭貼', 'invisible'],
      '。',
    ],
    navH2: '從圖庫挑一張開始',
    navP: '這些免費頭貼加上外框都很好看。',
    faqLabel: '頭貼製作',
    faqWord: '常見問題',
    home: '首頁',
    faq: [
      { q: '頭貼要多大尺寸？', a: '多數平台會把方形圖片裁成圓形顯示。這裡預設匯出 1024 × 1024，高解析度螢幕和個人檔案大圖都很清楚；也能依 Instagram 1080、TikTok 720 等尺寸匯出。' },
      { q: '頭貼製作工具要錢嗎？', a: '完全免費，沒有浮水印，不用註冊。只有選用的 AI 生成需要帳號，註冊送 2 次免費生成。' },
      { q: '我的圖片會被上傳嗎？', a: '不會。編輯器在你瀏覽器裡的畫布上繪製，你放進來的圖片不會傳到我們的伺服器。' },
      { q: '上傳後外框被切掉一圈怎麼辦？', a: '平台裁圓時會比圖片邊緣稍微往內一點。工具已經把外框留在安全範圍內，只要直接上傳匯出的檔案、不要再裁切，就能完整顯示。' },
    ],
  },
  ja: {
    title: 'アイコンメーカー – 丸アイコン・枠付きアイコンを無料作成',
    description: '無料のアイコンメーカー：好きな画像を丸アイコンに切り抜き、ネオンやグラデーションの枠をつけて X・Instagram・Discord のサイズでPNG保存。ブラウザだけで完結、登録不要、画像はアップロードされません。',
    name: 'アイコンメーカー',
    h1: ['丸アイコン', 'メーカー'],
    lead: '切り抜き、枠、グロー、書き出しまで。ブラウザだけで完結する無料のアイコン編集ツールです。',
    pills: ['✓ 無料', '✓ 登録不要', '✓ 画像は端末の外に出ない'],
    kick: '作り方',
    how: ['枠付きアイコンの作り方', '4ステップ'],
    steps: [
      ['画像を入れる', 'アップロード、ドラッグ＆ドロップ、貼り付けのどれでもOK。サンプルから始めることもできます。画像は端末の外に送信されません。'],
      ['顔の位置を合わせる', '画像をドラッグして動かし、ズームで顔が丸いっぱいになるよう調整。小さく表示されるほど顔は大きめが見やすいです。'],
      ['枠をつける', 'ネオン、グラデーション、二重、グリッチ、キラキラから選び、色と太さを調整。外側グローでダークモードでも目立ちます。'],
      ['書き出す', 'Discord・Instagram・TikTok・Steam のサイズを選んで、角が透明なPNGをダウンロード。そのまま設定できます。'],
    ],
    prose: [
      '使う画像がまだない？',
      ['アニメアイコン', 'anime'],
      'や',
      ['おしゃれアイコン', 'aesthetic'],
      'のギャラリーから選び、「メーカーでリングを付ける」を押すと画像を読み込んだ状態でここに戻ります。アイコンなしにしたいなら',
      ['透明アイコン', 'invisible'],
      'もどうぞ。',
    ],
    navH2: 'ギャラリーから選ぶ',
    navP: '枠をつけると映える無料アイコン。',
    faqLabel: 'アイコンメーカー',
    faqWord: 'よくある質問',
    home: 'ホーム',
    faq: [
      { q: 'アイコンは何ピクセルがいい？', a: '多くのサービスは正方形の画像を丸く切り抜いて表示します。ここでは標準で1024×1024で書き出すので、高解像度の画面やプロフィール拡大表示でもくっきり。Instagram 1080、TikTok 720 なども選べます。' },
      { q: 'アイコンメーカーは無料？', a: '完全無料、透かしなし、登録不要です。アカウントが必要なのはオプションのAI生成だけで、登録すると2回無料で使えます。' },
      { q: '画像はどこかにアップロードされますか？', a: 'いいえ。編集はブラウザ内のキャンバスで行うため、入れた画像がサーバーに送られることはありません。' },
      { q: '設定したら枠が少し切れてしまう', a: 'サービス側は画像の端より少し内側で丸く切り抜きます。このツールは枠を安全な範囲に収めているので、書き出したファイルを追加の切り抜きなしで設定すれば全体が表示されます。' },
    ],
  },
  ko: {
    title: '프사 테두리 만들기 – 무료 원형 프사 편집기',
    description: '무료 프사 테두리 만들기: 원하는 이미지를 동그란 프사로 자르고 네온·그라데이션 테두리를 넣어 카톡·인스타·디스코드 크기 PNG로 저장하세요. 브라우저에서 바로, 가입 없이, 이미지는 업로드되지 않아요.',
    name: '프사 테두리 만들기',
    h1: ['프사 테두리', '만들기'],
    lead: '자르기, 테두리, 글로우, 저장까지. 브라우저 안에서 끝나는 무료 프사 편집기예요.',
    pills: ['✓ 무료', '✓ 가입 필요 없음', '✓ 이미지 업로드 안 함'],
    kick: '사용법',
    how: ['테두리 프사 만들기', '4단계면 끝'],
    steps: [
      ['이미지 넣기', '업로드, 드래그 앤 드롭, 붙여넣기 모두 돼요. 샘플 프사로 시작해도 좋아요. 파일은 내 기기 밖으로 나가지 않아요.'],
      ['얼굴 위치 맞추기', '이미지를 드래그해서 옮기고 확대 슬라이더로 얼굴이 원을 꽉 채우게 맞추세요. 작게 보일수록 얼굴이 커야 잘 보여요.'],
      ['테두리 넣기', '네온, 그라데이션, 이중, 글리치, 반짝이 중에서 고르고 색과 두께를 조절하세요. 외부 글로우를 켜면 다크 모드에서 더 돋보여요.'],
      ['내보내기', '디스코드, 인스타그램, 틱톡, 스팀 크기를 골라 모서리가 투명한 PNG로 저장하면 바로 올릴 수 있어요.'],
    ],
    prose: [
      '쓸 이미지가 없다면 ',
      ['애니 프사', 'anime'],
      '나 ',
      ['감성 프사', 'aesthetic'],
      ' 갤러리에서 하나 골라 「메이커에서 링 넣기」를 누르세요. 이미지가 불러와진 상태로 여기로 돌아와요. 아예 프사를 비우고 싶다면 ',
      ['투명 프사', 'invisible'],
      '도 있어요.',
    ],
    navH2: '갤러리에서 골라 시작하기',
    navP: '테두리를 넣으면 더 예쁜 무료 프사.',
    faqLabel: '프사 테두리 만들기',
    faqWord: '자주 묻는 질문',
    home: '홈',
    faq: [
      { q: '프사는 몇 픽셀이 좋아요?', a: '대부분의 서비스는 정사각형 이미지를 원형으로 잘라 보여줘요. 여기서는 기본 1024×1024로 저장해서 고해상도 화면이나 프로필 확대에서도 선명해요. 인스타그램 1080, 틱톡 720 크기도 고를 수 있어요.' },
      { q: '프사 테두리 만들기는 무료인가요?', a: '완전 무료, 워터마크 없음, 가입 필요 없어요. 계정이 필요한 건 선택 기능인 AI 생성뿐이고, 가입하면 2회 무료예요.' },
      { q: '내 이미지가 어딘가에 업로드되나요?', a: '아니요. 편집은 브라우저 안의 캔버스에서 이루어져서 넣은 이미지가 서버로 전송되지 않아요.' },
      { q: '프사로 설정하니 테두리가 조금 잘려요', a: '서비스에서 원형으로 자를 때 이미지 가장자리보다 살짝 안쪽을 잘라요. 이 도구는 테두리를 안전 영역 안에 두기 때문에 저장한 파일을 추가로 자르지 않고 올리면 전부 보여요.' },
    ],
  },
};

/* ------------------------------------------------------------ generator ui */

const EN_NAMES = {};

export const GEN_UI: Record<ToolLocale, GenUi> = {
  en: {
    title: 'AI PFP Generator',
    credits: (n) => `${n} credit${n === 1 ? '' : 's'}`,
    getMore: 'get more',
    describe: 'Describe your character',
    optional: '(optional)',
    placeholder: 'silver hair, cat-ear headphones, rainy neon city at night',
    surprise: '⚄ Surprise me',
    style: 'Style',
    subject: 'Subject',
    mood: 'Mood',
    color: 'Main color',
    format: 'Format',
    loading: 'Loading…',
    signUp: '✦ Sign up free · 2 generations included',
    verify: 'Verify your email to unlock 2 free generations',
    buy: 'Get more credits',
    starting: 'Starting…',
    generate: (n) => `✦ Generate · ${n} credit${n > 1 ? 's' : ''}`,
    errors: {
      insufficient_credits: 'You are out of credits.',
      email_verification_required: 'Verify your email first — then your 2 free generations unlock.',
      too_many_running: 'Two images are already generating. Wait for one to finish.',
      daily_limit: 'Daily limit reached (50 images). Come back tomorrow.',
      busy_try_later: 'The generator is very busy right now. Please try again later.',
      generation_not_configured: 'The generator is not available yet.',
      description_required: 'Describe your character in a few words.',
      prompt_blocked: 'That description is not allowed. Keep it safe for all ages.',
      invalid_settings: 'Pick a style, subject, mood and color.',
      auth_required: 'Sign in to generate.',
    },
    failed: 'Something went wrong. Please try again.',
    seePacks: 'See credit packs →',
    note: '≈ 20 seconds · original art, private to you · free for personal use',
    creations: 'Your creations',
    saved: (n) => `${n} saved`,
    emptyIn: 'Your images appear here. Pick a style and hit Generate.',
    emptyOut: 'Sign up to generate — your first 2 images are free.',
    download: 'Download',
    addRing: 'Add ring',
    del: 'Delete',
    generating: 'Generating',
    ideas: [
      'silver hair, cat-ear headphones, rainy neon city at night',
      'long black hair, red eyes, hoodie, full moon behind',
      'pink twin tails, bubble tea, sparkles and hearts',
      'messy hair, scar over one eyebrow, smoke and embers',
      'sleeping on a windowsill, moonlight, cozy room',
      'white hood, mask, glowing visor, cyber city',
      'flower in the hair, cherry blossom petals falling',
      'holding a game controller, big grin, confetti',
    ],
    names: EN_NAMES,
  },
  pt: {
    title: 'Gerador de foto de perfil com IA',
    credits: (n) => `${n} crédito${n === 1 ? '' : 's'}`,
    getMore: 'obter mais',
    describe: 'Descreva seu personagem',
    optional: '(opcional)',
    placeholder: 'cabelo prateado, fone com orelhas de gato, cidade neon chuvosa à noite',
    surprise: '⚄ Me surpreenda',
    style: 'Estilo',
    subject: 'Tema',
    mood: 'Clima',
    color: 'Cor principal',
    format: 'Formato',
    loading: 'Carregando…',
    signUp: '✦ Crie sua conta grátis · 2 gerações incluídas',
    verify: 'Verifique seu e-mail para liberar 2 gerações grátis',
    buy: 'Obter mais créditos',
    starting: 'Iniciando…',
    generate: (n) => `✦ Gerar · ${n} crédito${n > 1 ? 's' : ''}`,
    errors: {
      insufficient_credits: 'Seus créditos acabaram.',
      email_verification_required: 'Verifique seu e-mail primeiro — aí suas 2 gerações grátis são liberadas.',
      too_many_running: 'Já tem duas imagens sendo geradas. Espere uma terminar.',
      daily_limit: 'Limite diário atingido (50 imagens). Volte amanhã.',
      busy_try_later: 'O gerador está muito ocupado agora. Tente de novo mais tarde.',
      generation_not_configured: 'O gerador ainda não está disponível.',
      description_required: 'Descreva seu personagem em poucas palavras.',
      prompt_blocked: 'Essa descrição não é permitida. Mantenha tudo adequado para todas as idades.',
      invalid_settings: 'Escolha um estilo, um tema, um clima e uma cor.',
      auth_required: 'Entre para gerar.',
    },
    failed: 'Algo deu errado. Tente de novo.',
    seePacks: 'Ver pacotes de créditos →',
    note: '≈ 20 segundos · arte original, só você vê · grátis para uso pessoal',
    creations: 'Suas criações',
    saved: (n) => `${n} salvas`,
    emptyIn: 'Suas imagens aparecem aqui. Escolha um estilo e toque em Gerar.',
    emptyOut: 'Crie sua conta para gerar — suas 2 primeiras imagens são grátis.',
    download: 'Baixar',
    addRing: 'Adicionar borda',
    del: 'Excluir',
    generating: 'Gerando',
    ideas: [
      'cabelo prateado, fone com orelhas de gato, cidade neon chuvosa à noite',
      'cabelo preto comprido, olhos vermelhos, moletom, lua cheia ao fundo',
      'maria-chiquinha rosa, bubble tea, brilhos e corações',
      'cabelo bagunçado, cicatriz sobre uma sobrancelha, fumaça e brasas',
      'dormindo no parapeito da janela, luar, quarto aconchegante',
      'capuz branco, máscara, visor brilhante, cidade cyber',
      'flor no cabelo, pétalas de cerejeira caindo',
      'segurando um controle de videogame, sorrisão, confete',
    ],
    names: {
      anime: 'Anime', chibi: 'Chibi', manga: 'Mangá P&B', cyberpunk: 'Cyberpunk', pastel: 'Pastel', retro: 'Retrô anos 90', gothic: 'Gótico', pixel: 'Pixel art',
      girl: 'Menina', boy: 'Menino', cat: 'Gato', fox: 'Raposa', demon: 'Demônio', angel: 'Anjo', robot: 'Mecha', custom: 'Só a minha descrição',
      cute: 'Fofo', dark: 'Dark', cool: 'Estiloso', sad: 'Triste', dreamy: 'Sonhador', funny: 'Engraçado',
      purple: 'Roxo', pink: 'Rosa', black: 'Preto', blue: 'Azul', red: 'Vermelho', green: 'Verde', orange: 'Laranja', white: 'Branco',
      pfp: 'Perfil 1:1', banner: 'Banner 16:9',
    },
  },
  zh: {
    title: 'AI头像生成器',
    credits: (n) => `剩 ${n} 积分`,
    getMore: '充值',
    describe: '描述你的角色',
    optional: '（选填）',
    placeholder: '银色头发，猫耳耳机，下雨的霓虹夜景',
    surprise: '⚄ 随机灵感',
    style: '风格',
    subject: '角色',
    mood: '氛围',
    color: '主色',
    format: '比例',
    loading: '加载中…',
    signUp: '✦ 免费注册 · 送 2 次生成',
    verify: '验证邮箱，解锁 2 次免费生成',
    buy: '购买积分',
    starting: '提交中…',
    generate: (n) => `✦ 开始生成 · ${n} 积分`,
    errors: {
      insufficient_credits: '积分用完了。',
      email_verification_required: '先验证邮箱，就能解锁 2 次免费生成。',
      too_many_running: '已经有 2 张在生成了，等其中一张完成再试。',
      daily_limit: '今天已达上限（50 张），明天再来吧。',
      busy_try_later: '现在生成的人太多了，请稍后再试。',
      generation_not_configured: '生成功能暂未开放。',
      description_required: '用几个词描述一下你的角色。',
      prompt_blocked: '这段描述不能使用，请保持适合所有年龄的内容。',
      invalid_settings: '请选择风格、角色、氛围和主色。',
      auth_required: '登录后才能生成。',
    },
    failed: '出了点问题，请再试一次。',
    seePacks: '查看积分套餐 →',
    note: '约 20 秒 · 原创画风，只有你能看到 · 个人使用免费',
    creations: '我的作品',
    saved: (n) => `已保存 ${n} 张`,
    emptyIn: '生成的图片会出现在这里。选好风格，点「开始生成」。',
    emptyOut: '注册后就能生成——前 2 张免费。',
    download: '下载',
    addRing: '加头像框',
    del: '删除',
    generating: '生成中',
    ideas: [
      '银色头发，猫耳耳机，下雨的霓虹夜景',
      '黑色长发，红色眼睛，连帽衫，身后一轮满月',
      '粉色双马尾，手拿奶茶，周围有星星和爱心',
      '凌乱短发，眉角一道疤，烟雾和火星',
      '趴在窗台上睡觉，月光，温馨的房间',
      '白色兜帽，面罩，发光护目镜，赛博城市',
      '头发上别着花，樱花花瓣飘落',
      '拿着游戏手柄，咧嘴大笑，彩色纸屑',
    ],
    names: {
      anime: '动漫', chibi: 'Q版', manga: '漫画线稿', cyberpunk: '赛博朋克', pastel: '马卡龙色', retro: '90年代复古', gothic: '哥特', pixel: '像素风',
      girl: '女生', boy: '男生', cat: '猫咪', fox: '狐狸', demon: '恶魔', angel: '天使', robot: '机甲', custom: '只按我的描述',
      cute: '可爱', dark: '暗黑', cool: '酷', sad: '伤感', dreamy: '梦幻', funny: '搞怪',
      purple: '紫色', pink: '粉色', black: '黑色', blue: '蓝色', red: '红色', green: '绿色', orange: '橙色', white: '白色',
      pfp: '头像 1:1', banner: '横幅 16:9',
    },
  },
  'zh-TW': {
    title: 'AI頭貼產生器',
    credits: (n) => `剩 ${n} 點`,
    getMore: '加值',
    describe: '描述你的角色',
    optional: '（選填）',
    placeholder: '銀色頭髮，貓耳耳機，下雨的霓虹夜景',
    surprise: '⚄ 隨機靈感',
    style: '風格',
    subject: '角色',
    mood: '氛圍',
    color: '主色',
    format: '比例',
    loading: '載入中…',
    signUp: '✦ 免費註冊 · 送 2 次生成',
    verify: '驗證信箱，解鎖 2 次免費生成',
    buy: '購買點數',
    starting: '送出中…',
    generate: (n) => `✦ 開始生成 · ${n} 點`,
    errors: {
      insufficient_credits: '點數用完了。',
      email_verification_required: '先驗證信箱，就能解鎖 2 次免費生成。',
      too_many_running: '已經有 2 張在生成，等其中一張完成再試。',
      daily_limit: '今天已達上限（50 張），明天再來吧。',
      busy_try_later: '目前使用人數太多，請稍後再試。',
      generation_not_configured: '生成功能尚未開放。',
      description_required: '用幾個字描述一下你的角色。',
      prompt_blocked: '這段描述無法使用，請保持適合所有年齡的內容。',
      invalid_settings: '請選擇風格、角色、氛圍和主色。',
      auth_required: '登入後才能生成。',
    },
    failed: '發生問題，請再試一次。',
    seePacks: '查看點數方案 →',
    note: '約 20 秒 · 原創畫風，只有你看得到 · 個人使用免費',
    creations: '我的作品',
    saved: (n) => `已儲存 ${n} 張`,
    emptyIn: '生成的圖片會出現在這裡。選好風格，按「開始生成」。',
    emptyOut: '註冊後就能生成——前 2 張免費。',
    download: '下載',
    addRing: '加外框',
    del: '刪除',
    generating: '生成中',
    ideas: [
      '銀色頭髮，貓耳耳機，下雨的霓虹夜景',
      '黑色長髮，紅色眼睛，帽T，背後一輪滿月',
      '粉紅雙馬尾，手拿珍奶，周圍有星星和愛心',
      '凌亂短髮，眉尾一道疤，煙霧和火花',
      '趴在窗台睡覺，月光，溫馨的房間',
      '白色兜帽，面罩，發光護目鏡，賽博城市',
      '頭髮別著花，櫻花花瓣飄落',
      '拿著遊戲手把，咧嘴大笑，彩色紙花',
    ],
    names: {
      anime: '動漫', chibi: 'Q版', manga: '漫畫黑白', cyberpunk: '賽博龐克', pastel: '粉彩', retro: '90年代復古', gothic: '哥德風', pixel: '像素風',
      girl: '女生', boy: '男生', cat: '貓咪', fox: '狐狸', demon: '惡魔', angel: '天使', robot: '機甲', custom: '只照我的描述',
      cute: '可愛', dark: '暗黑', cool: '酷', sad: '傷感', dreamy: '夢幻', funny: '搞笑',
      purple: '紫色', pink: '粉紅', black: '黑色', blue: '藍色', red: '紅色', green: '綠色', orange: '橘色', white: '白色',
      pfp: '頭貼 1:1', banner: '橫幅 16:9',
    },
  },
  ja: {
    title: 'AIアイコンメーカー',
    credits: (n) => `残り ${n} クレジット`,
    getMore: '追加する',
    describe: 'キャラのイメージ',
    optional: '（任意）',
    placeholder: '銀髪、猫耳ヘッドホン、雨のネオン街の夜',
    surprise: '⚄ おまかせ',
    style: '画風',
    subject: 'キャラ',
    mood: '雰囲気',
    color: 'メインカラー',
    format: 'サイズ',
    loading: '読み込み中…',
    signUp: '✦ 無料登録 · 2回分プレゼント',
    verify: 'メール認証で2回分の無料生成が使えます',
    buy: 'クレジットを購入',
    starting: '送信中…',
    generate: (n) => `✦ 生成する · ${n} クレジット`,
    errors: {
      insufficient_credits: 'クレジットが足りません。',
      email_verification_required: '先にメール認証をすると、2回分の無料生成が使えます。',
      too_many_running: 'すでに2枚生成中です。どちらかが終わるまでお待ちください。',
      daily_limit: '本日の上限（50枚）に達しました。また明日どうぞ。',
      busy_try_later: 'ただいま混み合っています。しばらくしてからお試しください。',
      generation_not_configured: '生成機能はまだご利用いただけません。',
      description_required: 'キャラのイメージを数語で書いてください。',
      prompt_blocked: 'その内容は使えません。全年齢向けの表現にしてください。',
      invalid_settings: '画風・キャラ・雰囲気・カラーを選んでください。',
      auth_required: 'ログインすると生成できます。',
    },
    failed: 'うまくいきませんでした。もう一度お試しください。',
    seePacks: 'クレジットパックを見る →',
    note: '約20秒 · オリジナル作画、自分だけに表示 · 個人利用は無料',
    creations: 'あなたの作品',
    saved: (n) => `${n}枚保存済み`,
    emptyIn: 'ここに生成した画像が表示されます。画風を選んで「生成する」をタップ。',
    emptyOut: '登録すると生成できます。最初の2枚は無料。',
    download: '保存',
    addRing: '枠をつける',
    del: '削除',
    generating: '生成中',
    ideas: [
      '銀髪、猫耳ヘッドホン、雨のネオン街の夜',
      '黒髪ロング、赤い瞳、パーカー、背景に満月',
      'ピンクのツインテール、タピオカ、キラキラとハート',
      'ぼさぼさ髪、眉に傷、煙と火の粉',
      '窓辺でうたた寝、月明かり、居心地のいい部屋',
      '白いフード、マスク、光るバイザー、サイバー都市',
      '髪に花、舞い散る桜の花びら',
      'ゲームコントローラーを持って満面の笑み、紙吹雪',
    ],
    names: {
      anime: 'アニメ', chibi: 'ちびキャラ', manga: 'モノクロ漫画', cyberpunk: 'サイバーパンク', pastel: 'パステル', retro: '90年代レトロ', gothic: 'ゴシック', pixel: 'ドット絵',
      girl: '女の子', boy: '男の子', cat: '猫', fox: 'きつね', demon: '悪魔', angel: '天使', robot: 'メカ', custom: '説明文だけで',
      cute: 'かわいい', dark: 'ダーク', cool: 'クール', sad: '切ない', dreamy: 'ゆめかわ', funny: 'おもしろ',
      purple: '紫', pink: 'ピンク', black: '黒', blue: '青', red: '赤', green: '緑', orange: 'オレンジ', white: '白',
      pfp: 'アイコン 1:1', banner: 'ヘッダー 16:9',
    },
  },
  ko: {
    title: 'AI 프사 만들기',
    credits: (n) => `${n} 크레딧 남음`,
    getMore: '충전',
    describe: '캐릭터 설명',
    optional: '(선택)',
    placeholder: '은발, 고양이 귀 헤드폰, 비 오는 네온 도시의 밤',
    surprise: '⚄ 랜덤 아이디어',
    style: '그림체',
    subject: '캐릭터',
    mood: '분위기',
    color: '메인 컬러',
    format: '비율',
    loading: '불러오는 중…',
    signUp: '✦ 무료 가입 · 2회 생성 포함',
    verify: '이메일 인증하고 무료 2회 받기',
    buy: '크레딧 구매',
    starting: '요청 중…',
    generate: (n) => `✦ 생성하기 · ${n} 크레딧`,
    errors: {
      insufficient_credits: '크레딧이 부족해요.',
      email_verification_required: '먼저 이메일을 인증하면 무료 2회가 열려요.',
      too_many_running: '이미 2장이 생성 중이에요. 하나가 끝난 뒤 다시 시도하세요.',
      daily_limit: '오늘 한도(50장)에 도달했어요. 내일 다시 와 주세요.',
      busy_try_later: '지금 이용자가 많아요. 잠시 후 다시 시도하세요.',
      generation_not_configured: '생성 기능은 아직 준비 중이에요.',
      description_required: '캐릭터를 몇 단어로 설명해 주세요.',
      prompt_blocked: '이 설명은 사용할 수 없어요. 전체 이용가에 맞는 내용으로 적어 주세요.',
      invalid_settings: '그림체, 캐릭터, 분위기, 컬러를 골라 주세요.',
      auth_required: '로그인하면 생성할 수 있어요.',
    },
    failed: '문제가 생겼어요. 다시 시도해 주세요.',
    seePacks: '크레딧 요금제 보기 →',
    note: '약 20초 · 오리지널 그림, 나만 볼 수 있음 · 개인 사용 무료',
    creations: '내 작품',
    saved: (n) => `${n}장 저장됨`,
    emptyIn: '생성한 이미지가 여기에 나타나요. 그림체를 고르고 「생성하기」를 누르세요.',
    emptyOut: '가입하면 바로 만들 수 있어요. 처음 2장은 무료!',
    download: '저장',
    addRing: '테두리 넣기',
    del: '삭제',
    generating: '생성 중',
    ideas: [
      '은발, 고양이 귀 헤드폰, 비 오는 네온 도시의 밤',
      '검은 긴 머리, 빨간 눈, 후드티, 뒤에 보름달',
      '핑크 트윈테일, 버블티, 반짝이와 하트',
      '부스스한 머리, 눈썹 위 흉터, 연기와 불씨',
      '창가에서 잠든 모습, 달빛, 아늑한 방',
      '흰 후드, 마스크, 빛나는 바이저, 사이버 도시',
      '머리에 꽃, 흩날리는 벚꽃잎',
      '게임 패드를 들고 활짝 웃는 얼굴, 색종이',
    ],
    names: {
      anime: '애니', chibi: '치비', manga: '흑백 만화', cyberpunk: '사이버펑크', pastel: '파스텔', retro: '90년대 레트로', gothic: '고딕', pixel: '픽셀 아트',
      girl: '여자', boy: '남자', cat: '고양이', fox: '여우', demon: '악마', angel: '천사', robot: '메카', custom: '내 설명대로만',
      cute: '귀여운', dark: '다크', cool: '쿨한', sad: '슬픈', dreamy: '몽환적인', funny: '웃긴',
      purple: '보라', pink: '핑크', black: '블랙', blue: '블루', red: '레드', green: '그린', orange: '오렌지', white: '화이트',
      pfp: '프사 1:1', banner: '배경 16:9',
    },
  },
};

/* ---------------------------------------------------------------- maker ui */

export const MAKER_UI: Record<ToolLocale, MakerUi> = {
  en: {
    shape: 'Shape', avatar: 'Avatar', server: 'Server icon', undo: 'Undo', redo: 'Redo', reset: 'Reset',
    canvas: 'Your pfp preview — drag to reposition', dropHere: 'Drop your image', zoom: 'Zoom',
    edit: 'Edit · free', ai: 'AI Generate', free2: '2 FREE', image: 'Image',
    upload: ['⇪ Drop, paste or ', 'browse', ' · or pick one below'], samples: 'Sample images', sample: (n) => `Sample ${n}`,
    ringStyle: 'Ring style', rings: { neon: 'Neon', grad: 'Gradient', double: 'Double', glitch: 'Glitch', sparkle: 'Sparkle', none: 'None' },
    ringColor: 'Ring color', ringWidth: 'Ring width', bg: 'Background', transparent: 'Transparent background',
    effects: 'Effects', glow: 'Outer glow', grain: 'Film grain',
    describe: 'Describe your pfp', placeholder: 'anime girl with cat-ear headphones, neon purple, rainy city at night', style: 'Style',
    styleChips: ['Anime', 'Chibi', 'Manga ink', 'Cyberpunk', 'Pastel', 'Dark'],
    openGen: '✦ Open the AI generator · 2 free', aiNote: 'Results come back with an “Add ring” button that opens them here.',
    live: ['Live', 'previews'], realSizes: 'Real sizes — how others will see you',
    profile: 'Profile · 80px', pronoun: 'yourname · she/her', about: 'ABOUT ME', aboutText: 'night owl · lo-fi · anime',
    members: 'Member list · 32px', online: 'ONLINE — 4', chat: 'Chat · 40px', t1: 'Today at 9:41 PM', t2: 'Today at 9:42 PM',
    msg1: 'new pfp??', msg2: 'just changed it ✨ made it on pfphive',
    fmt: 'FORMAT', exportFor: 'EXPORT FOR', corners: 'transparent corners', square: 'square', download: 'Download',
  },
  pt: {
    shape: 'Formato', avatar: 'Avatar', server: 'Ícone do servidor', undo: 'Desfazer', redo: 'Refazer', reset: 'Redefinir',
    canvas: 'Prévia da sua foto de perfil — arraste para reposicionar', dropHere: 'Solte sua imagem', zoom: 'Zoom',
    edit: 'Editar · grátis', ai: 'Gerar com IA', free2: '2 GRÁTIS', image: 'Imagem',
    upload: ['⇪ Solte, cole ou ', 'procure', ' · ou escolha uma abaixo'], samples: 'Imagens de exemplo', sample: (n) => `Exemplo ${n}`,
    ringStyle: 'Estilo da borda', rings: { neon: 'Neon', grad: 'Degradê', double: 'Duplo', glitch: 'Glitch', sparkle: 'Brilhos', none: 'Nenhum' },
    ringColor: 'Cor da borda', ringWidth: 'Espessura da borda', bg: 'Fundo', transparent: 'Fundo transparente',
    effects: 'Efeitos', glow: 'Brilho externo', grain: 'Granulado de filme',
    describe: 'Descreva sua foto de perfil', placeholder: 'garota anime com fone de orelhas de gato, roxo neon, cidade chuvosa à noite', style: 'Estilo',
    styleChips: ['Anime', 'Chibi', 'Mangá nanquim', 'Cyberpunk', 'Pastel', 'Dark'],
    openGen: '✦ Abrir o gerador com IA · 2 grátis', aiNote: 'Os resultados vêm com um botão “Adicionar borda” que abre a imagem aqui.',
    live: ['Prévias', 'ao vivo'], realSizes: 'Tamanhos reais — como os outros vão ver você',
    profile: 'Perfil · 80px', pronoun: 'seunome · ela/dela', about: 'SOBRE MIM', aboutText: 'coruja noturna · lo-fi · anime',
    members: 'Lista de membros · 32px', online: 'ONLINE — 4', chat: 'Chat · 40px', t1: 'Hoje às 21:41', t2: 'Hoje às 21:42',
    msg1: 'foto nova??', msg2: 'acabei de trocar ✨ fiz no pfphive',
    fmt: 'FORMATO', exportFor: 'EXPORTAR PARA', corners: 'cantos transparentes', square: 'quadrado', download: 'Baixar',
  },
  zh: {
    shape: '形状', avatar: '圆形头像', server: '方形图标', undo: '撤销', redo: '重做', reset: '重置',
    canvas: '头像预览——拖动调整位置', dropHere: '松手放入图片', zoom: '缩放',
    edit: '编辑 · 免费', ai: 'AI 生成', free2: '送2次', image: '图片',
    upload: ['⇪ 拖入、粘贴或', '选择图片', ' · 也可以选下面的示例'], samples: '示例图片', sample: (n) => `示例 ${n}`,
    ringStyle: '头像框样式', rings: { neon: '霓虹', grad: '渐变', double: '双层', glitch: '故障风', sparkle: '星光', none: '无' },
    ringColor: '边框颜色', ringWidth: '边框粗细', bg: '背景', transparent: '透明背景',
    effects: '效果', glow: '外发光', grain: '胶片颗粒',
    describe: '描述你想要的头像', placeholder: '戴猫耳耳机的动漫女生，霓虹紫色，下雨的夜晚城市', style: '风格',
    styleChips: ['动漫', 'Q版', '漫画线稿', '赛博朋克', '马卡龙色', '暗黑'],
    openGen: '✦ 打开 AI 生成器 · 送 2 次', aiNote: '生成结果带有「加头像框」按钮，点一下就会回到这里。',
    live: ['实时', '预览'], realSizes: '真实尺寸——别人看到的样子',
    profile: '个人资料 · 80px', pronoun: '你的昵称 · 在线', about: '个人简介', aboutText: '夜猫子 · lo-fi · 动漫',
    members: '成员列表 · 32px', online: '在线 — 4', chat: '聊天 · 40px', t1: '今天 21:41', t2: '今天 21:42',
    msg1: '换头像了？？', msg2: '刚换的 ✨ 在 pfphive 做的',
    fmt: '格式', exportFor: '导出尺寸', corners: '四角透明', square: '方形', download: '下载',
  },
  'zh-TW': {
    shape: '形狀', avatar: '圓形頭貼', server: '方形圖示', undo: '復原', redo: '重做', reset: '重設',
    canvas: '頭貼預覽——拖曳調整位置', dropHere: '放開以加入圖片', zoom: '縮放',
    edit: '編輯 · 免費', ai: 'AI 生成', free2: '送2次', image: '圖片',
    upload: ['⇪ 拖曳、貼上或', '選擇圖片', ' · 也可以選下面的範例'], samples: '範例圖片', sample: (n) => `範例 ${n}`,
    ringStyle: '外框樣式', rings: { neon: '霓虹', grad: '漸層', double: '雙層', glitch: '故障風', sparkle: '星光', none: '無' },
    ringColor: '外框顏色', ringWidth: '外框粗細', bg: '背景', transparent: '透明背景',
    effects: '效果', glow: '外發光', grain: '底片顆粒',
    describe: '描述你想要的頭貼', placeholder: '戴貓耳耳機的動漫女生，霓虹紫，下雨的夜晚城市', style: '風格',
    styleChips: ['動漫', 'Q版', '漫畫黑白', '賽博龐克', '粉彩', '暗黑'],
    openGen: '✦ 打開 AI 產生器 · 送 2 次', aiNote: '生成結果有「加外框」按鈕，按一下就會回到這裡。',
    live: ['即時', '預覽'], realSizes: '實際大小——別人看到的樣子',
    profile: '個人檔案 · 80px', pronoun: '你的暱稱 · 上線中', about: '關於我', aboutText: '夜貓子 · lo-fi · 動漫',
    members: '成員列表 · 32px', online: '線上 — 4', chat: '聊天 · 40px', t1: '今天 21:41', t2: '今天 21:42',
    msg1: '換頭貼了？？', msg2: '剛換的 ✨ 在 pfphive 做的',
    fmt: '格式', exportFor: '匯出尺寸', corners: '四角透明', square: '方形', download: '下載',
  },
  ja: {
    shape: '形', avatar: '丸アイコン', server: '四角アイコン', undo: '元に戻す', redo: 'やり直す', reset: 'リセット',
    canvas: 'アイコンのプレビュー（ドラッグで位置調整）', dropHere: 'ここに画像をドロップ', zoom: 'ズーム',
    edit: '編集 · 無料', ai: 'AI生成', free2: '2回無料', image: '画像',
    upload: ['⇪ ドロップ・貼り付け・', '画像を選択', ' · 下のサンプルからもOK'], samples: 'サンプル画像', sample: (n) => `サンプル ${n}`,
    ringStyle: '枠のスタイル', rings: { neon: 'ネオン', grad: 'グラデ', double: '二重', glitch: 'グリッチ', sparkle: 'キラキラ', none: 'なし' },
    ringColor: '枠の色', ringWidth: '枠の太さ', bg: '背景', transparent: '透明な背景',
    effects: 'エフェクト', glow: '外側グロー', grain: 'フィルム粒子',
    describe: 'どんなアイコンにしたい？', placeholder: '猫耳ヘッドホンのアニメ女子、ネオンパープル、雨の夜の街', style: '画風',
    styleChips: ['アニメ', 'ちびキャラ', 'モノクロ漫画', 'サイバーパンク', 'パステル', 'ダーク'],
    openGen: '✦ AIアイコンメーカーを開く · 2回無料', aiNote: '生成結果の「枠をつける」ボタンで、ここに戻って編集できます。',
    live: ['リアルタイム', 'プレビュー'], realSizes: '実際のサイズで、相手からの見え方を確認',
    profile: 'プロフィール · 80px', pronoun: 'あなたの名前 · オンライン', about: '自己紹介', aboutText: '夜型 · lo-fi · アニメ',
    members: 'メンバー一覧 · 32px', online: 'オンライン — 4', chat: 'チャット · 40px', t1: '今日 21:41', t2: '今日 21:42',
    msg1: 'アイコン変えた？？', msg2: 'さっき変えた ✨ pfphiveで作ったよ',
    fmt: '形式', exportFor: '書き出しサイズ', corners: '角は透明', square: '四角', download: 'ダウンロード',
  },
  ko: {
    shape: '모양', avatar: '원형 프사', server: '사각 아이콘', undo: '실행 취소', redo: '다시 실행', reset: '초기화',
    canvas: '프사 미리보기 — 드래그해서 위치 조정', dropHere: '여기에 이미지를 놓으세요', zoom: '확대',
    edit: '편집 · 무료', ai: 'AI 생성', free2: '2회 무료', image: '이미지',
    upload: ['⇪ 끌어 놓기, 붙여넣기 또는 ', '이미지 선택', ' · 아래 샘플도 가능'], samples: '샘플 이미지', sample: (n) => `샘플 ${n}`,
    ringStyle: '테두리 스타일', rings: { neon: '네온', grad: '그라데이션', double: '이중', glitch: '글리치', sparkle: '반짝이', none: '없음' },
    ringColor: '테두리 색', ringWidth: '테두리 두께', bg: '배경', transparent: '투명 배경',
    effects: '효과', glow: '외부 글로우', grain: '필름 그레인',
    describe: '원하는 프사를 설명해 주세요', placeholder: '고양이 귀 헤드폰을 쓴 애니 소녀, 네온 퍼플, 비 오는 밤의 도시', style: '그림체',
    styleChips: ['애니', '치비', '흑백 만화', '사이버펑크', '파스텔', '다크'],
    openGen: '✦ AI 프사 만들기 열기 · 2회 무료', aiNote: '생성 결과의 「테두리 넣기」 버튼을 누르면 여기로 돌아와요.',
    live: ['실시간', '미리보기'], realSizes: '실제 크기로 다른 사람에게 보이는 모습',
    profile: '프로필 · 80px', pronoun: '내 닉네임 · 온라인', about: '자기소개', aboutText: '올빼미족 · lo-fi · 애니',
    members: '멤버 목록 · 32px', online: '온라인 — 4', chat: '채팅 · 40px', t1: '오늘 오후 9:41', t2: '오늘 오후 9:42',
    msg1: '프사 바꿨어??', msg2: '방금 바꿈 ✨ pfphive에서 만들었어',
    fmt: '형식', exportFor: '내보내기 크기', corners: '모서리 투명', square: '사각형', download: '다운로드',
  },
};
