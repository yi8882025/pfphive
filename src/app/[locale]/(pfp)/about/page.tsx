import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { LEGAL } from '@/config/pfp-legal';
import { LegalPage, legalCopy, Mail, type LegalCopy } from '@/shared/pfp/LegalPage';
import { toolMetadata } from '@/shared/pfp/tool-meta';
import type { ToolLocale } from '@/shared/pfp/tool-copy';

type Props = { params: Promise<{ locale: string }> };
const PATH = '/about';

const COPY: Record<ToolLocale, LegalCopy> = {
  en: {
    title: 'About PFPHive',
    description: 'PFPHive is a free gallery of original pfps and banners, with a free Discord PFP maker and an AI pfp generator. How the images are made and reviewed.',
    lead: 'Original pfps and banners, reviewed by a person, free to download.',
    sections: [
      {
        id: 'what',
        h: 'What PFPHive is',
        body: (
          <p>
            {LEGAL.site} is a place to find a profile picture that fits you. The <Link href="/pfps">gallery</Link> is free to browse and download with no account, the{' '}
            <Link href="/discord-pfp-maker">Discord PFP Maker</Link> adds rings, frames and text in your browser, and the <Link href="/ai-pfp-generator">AI pfp generator</Link> makes a new image from your own idea.
          </p>
        ),
      },
      {
        id: 'made',
        h: 'How the gallery is made',
        body: (
          <>
            <p>Every gallery image is original artwork created with AI image tools from prompts we write, then reviewed by a person before it is published. Each image is checked for:</p>
            <ul>
              <li>readability as a small circle — it has to work at 128px, the size people actually see;</li>
              <li>no copyrighted characters, brand logos, real people or watermarks;</li>
              <li>clean anatomy, no broken text and no unsafe content;</li>
              <li>accurate tags for style, mood, color and subject, so search and categories stay useful.</li>
            </ul>
            <p>Images that fail are rejected rather than published. New batches are added regularly.</p>
          </>
        ),
      },
      {
        id: 'free',
        h: 'What is free',
        body: (
          <p>
            The gallery, downloads, the PFP maker and the invisible pfp tool are free with no sign-up and no watermark. Only the AI generator uses credits, because each image costs us to create — see{' '}
            <Link href="/pricing">pricing</Link>. New accounts get 2 free generations.
          </p>
        ),
      },
      {
        id: 'contact',
        h: 'Contact',
        body: (
          <p>
            {LEGAL.site} is run by {LEGAL.operator}. Feedback, image requests, bug reports and business enquiries: <Mail />. Copyright reports go through our <Link href="/dmca">DMCA page</Link>.
          </p>
        ),
      },
    ],
  },
  pt: {
    title: 'Sobre o PFPHive',
    description: 'Galeria grátis de fotos de perfil e banners originais, com criador de foto de perfil e gerador com IA. Veja como as imagens do PFPHive são feitas.',
    lead: 'Fotos de perfil e banners originais, revisados por uma pessoa e grátis para baixar.',
    sections: [
      {
        id: 'what',
        h: 'O que é o PFPHive',
        body: (
          <p>
            O {LEGAL.site} é o lugar para encontrar uma foto de perfil que combina com você. A <Link href="/pfps">galeria</Link> é gratuita para navegar e baixar, sem precisar de conta; o{' '}
            <Link href="/discord-pfp-maker">Criador de foto de perfil para Discord</Link> adiciona bordas, molduras e texto direto no seu navegador; e o <Link href="/ai-pfp-generator">Gerador de foto de perfil com IA</Link> cria uma imagem nova a partir da sua própria ideia.
          </p>
        ),
      },
      {
        id: 'made',
        h: 'Como a galeria é feita',
        body: (
          <>
            <p>Toda imagem da galeria é arte original criada com ferramentas de imagem com IA a partir de prompts que nós escrevemos e, depois, revisada por uma pessoa antes de ser publicada. Cada imagem é verificada quanto a:</p>
            <ul>
              <li>legibilidade em um círculo pequeno — ela precisa funcionar em 128px, o tamanho que as pessoas realmente veem;</li>
              <li>ausência de personagens protegidos por direitos autorais, logotipos de marcas, pessoas reais ou marcas d’água;</li>
              <li>anatomia correta, nenhum texto quebrado e nenhum conteúdo impróprio;</li>
              <li>tags precisas de estilo, clima, cor e tema, para que a busca e as categorias continuem úteis.</li>
            </ul>
            <p>As imagens reprovadas são descartadas em vez de publicadas. Novos lotes são adicionados regularmente.</p>
          </>
        ),
      },
      {
        id: 'free',
        h: 'O que é grátis',
        body: (
          <p>
            A galeria, os downloads, o Criador de foto de perfil e a ferramenta de foto de perfil invisível são grátis, sem cadastro e sem marca d’água. Só o gerador com IA usa créditos, porque cada imagem tem um custo para nós — veja os{' '}
            <Link href="/pricing">preços</Link>. Contas novas ganham 2 gerações grátis.
          </p>
        ),
      },
      {
        id: 'contact',
        h: 'Contato',
        body: (
          <p>
            O {LEGAL.site} é operado por {LEGAL.operator}. Sugestões, pedidos de imagens, relatos de bugs e contatos comerciais: <Mail />. Denúncias de direitos autorais devem ser feitas pela nossa <Link href="/dmca">página de DMCA</Link>.
          </p>
        ),
      },
    ],
  },
  zh: {
    title: '关于 PFPHive',
    description: 'PFPHive 是一个免费的原创头像和横幅图库，还有免费的头像制作工具和 AI 头像生成器。这里介绍图片是怎么做出来、怎么审核的。',
    lead: '原创头像和横幅，每张都经过人工审核，免费下载。',
    sections: [
      {
        id: 'what',
        h: 'PFPHive 是什么',
        body: (
          <p>
            {LEGAL.site} 帮你找到一张适合自己的头像。<Link href="/pfps">图库</Link>不用注册就能浏览和下载；<Link href="/discord-pfp-maker">头像制作工具</Link>在浏览器里给头像加边框、光环和文字；
            <Link href="/ai-pfp-generator">AI头像生成器</Link>可以按你自己的想法画一张新的。
          </p>
        ),
      },
      {
        id: 'made',
        h: '图库里的图是怎么来的',
        body: (
          <>
            <p>图库里的每张图都是我们自己写提示词、用 AI 绘图工具创作的原创作品，上线前由人工逐张审核。每张图都要检查：</p>
            <ul>
              <li>缩成小圆圈也看得清——在 128px（大家实际看到的大小）下也要好认；</li>
              <li>没有受版权保护的角色、品牌标志、真人或水印；</li>
              <li>人体结构正常，没有乱码文字，没有不适宜的内容；</li>
              <li>风格、氛围、颜色和主题的标签准确，搜索和分类才好用。</li>
            </ul>
            <p>不合格的图直接淘汰，不会上线。我们会定期加入新的一批。</p>
          </>
        ),
      },
      {
        id: 'free',
        h: '哪些是免费的',
        body: (
          <p>
            图库、下载、头像制作工具和透明头像工具都免费，不用注册，也没有水印。只有 AI 生成器需要积分，因为每生成一张图我们都要付成本——详见<Link href="/pricing">价格</Link>。新账号送 2 次免费生成。
          </p>
        ),
      },
      {
        id: 'contact',
        h: '联系我们',
        body: (
          <p>
            {LEGAL.site} 由 {LEGAL.operator} 运营。意见反馈、想要的图片、问题报告和商务合作，请发邮件到 <Mail />。版权投诉请走<Link href="/dmca">版权与 DMCA 页面</Link>。
          </p>
        ),
      },
    ],
  },
  'zh-TW': {
    title: '關於 PFPHive',
    description: 'PFPHive 是免費的原創頭貼與橫幅圖庫，附免費頭貼製作工具和 AI 頭貼產生器。這裡說明圖片如何製作與審核。',
    lead: '原創頭貼和橫幅，每張都經過人工審核，免費下載。',
    sections: [
      {
        id: 'what',
        h: 'PFPHive 是什麼',
        body: (
          <p>
            {LEGAL.site} 幫你找到適合自己的頭貼。<Link href="/pfps">圖庫</Link>不用註冊就能瀏覽和下載；<Link href="/discord-pfp-maker">頭貼製作工具</Link>在瀏覽器裡幫頭貼加外框、光圈和文字；
            <Link href="/ai-pfp-generator">AI頭貼產生器</Link>可以依你的想法畫一張新的。
          </p>
        ),
      },
      {
        id: 'made',
        h: '圖庫的圖是怎麼來的',
        body: (
          <>
            <p>圖庫裡每張圖都是我們自己撰寫提示詞、用 AI 繪圖工具創作的原創作品，上架前由人工逐張審核。每張圖都會檢查：</p>
            <ul>
              <li>縮成小圓圈也看得清楚——在 128px（大家實際看到的大小）也要好辨認；</li>
              <li>沒有受著作權保護的角色、品牌標誌、真人或浮水印；</li>
              <li>人體結構正常，沒有亂碼文字，沒有不適當的內容；</li>
              <li>風格、氛圍、顏色和主題標籤正確，搜尋和分類才好用。</li>
            </ul>
            <p>不合格的圖會直接淘汰，不會上架。我們會定期加入新的一批。</p>
          </>
        ),
      },
      {
        id: 'free',
        h: '哪些是免費的',
        body: (
          <p>
            圖庫、下載、頭貼製作工具和透明頭貼工具都免費，不用註冊，也沒有浮水印。只有 AI 產生器需要點數，因為每生成一張圖我們都有成本——詳見<Link href="/pricing">價格</Link>。新帳號送 2 次免費生成。
          </p>
        ),
      },
      {
        id: 'contact',
        h: '聯絡我們',
        body: (
          <p>
            {LEGAL.site} 由 {LEGAL.operator} 經營。意見回饋、想要的圖片、問題回報和商務合作，請寄信到 <Mail />。著作權檢舉請使用<Link href="/dmca">著作權與 DMCA 頁面</Link>。
          </p>
        ),
      },
    ],
  },
  ja: {
    title: 'PFPHiveについて',
    description: 'PFPHiveはオリジナルのアイコンとヘッダー画像の無料ギャラリー。無料のアイコンメーカーとAIアイコンメーカーもあります。画像の作り方と審査について。',
    lead: 'オリジナルのアイコンとヘッダー画像。すべて人の目で確認済み、無料でダウンロードできます。',
    sections: [
      {
        id: 'what',
        h: 'PFPHiveとは',
        body: (
          <p>
            {LEGAL.site} は自分にぴったりのアイコンを見つけるためのサイトです。<Link href="/pfps">ギャラリー</Link>は登録なしで閲覧・ダウンロードでき、<Link href="/discord-pfp-maker">アイコンメーカー</Link>
            ではブラウザ上でリングや枠、文字を追加できます。<Link href="/ai-pfp-generator">AIアイコンメーカー</Link>ではあなたのアイデアから新しい画像を作れます。
          </p>
        ),
      },
      {
        id: 'made',
        h: 'ギャラリーの画像の作り方',
        body: (
          <>
            <p>ギャラリーの画像はすべて、私たちが書いたプロンプトをもとにAI画像ツールで作ったオリジナル作品で、公開前に人が1枚ずつ確認しています。チェックしている点：</p>
            <ul>
              <li>小さな丸でも見やすいこと——実際に表示される128pxでも分かること；</li>
              <li>著作権のあるキャラクター、ブランドロゴ、実在の人物、透かしがないこと；</li>
              <li>体の崩れや文字化けがなく、不適切な内容がないこと；</li>
              <li>画風・雰囲気・色・モチーフのタグが正しく、検索やカテゴリが役立つこと。</li>
            </ul>
            <p>基準を満たさない画像は公開せずに不採用にしています。新しい画像は定期的に追加しています。</p>
          </>
        ),
      },
      {
        id: 'free',
        h: '無料で使えるもの',
        body: (
          <p>
            ギャラリー、ダウンロード、アイコンメーカー、透明アイコンツールは無料で、登録も透かしもありません。AI生成だけは1枚ごとにコストがかかるためクレジットを使います——
            <Link href="/pricing">料金</Link>をご覧ください。新規アカウントには2回分の無料生成が付きます。
          </p>
        ),
      },
      {
        id: 'contact',
        h: 'お問い合わせ',
        body: (
          <p>
            {LEGAL.site} は {LEGAL.operator} が運営しています。ご意見、画像のリクエスト、不具合の報告、ビジネスのご相談は <Mail /> へ。著作権に関する申し立ては<Link href="/dmca">著作権・DMCAページ</Link>からお願いします。
          </p>
        ),
      },
    ],
  },
  ko: {
    title: 'PFPHive 소개',
    description: 'PFPHive는 오리지널 프사와 배경 이미지를 무료로 받을 수 있는 갤러리예요. 무료 프사 테두리 도구와 AI 프사 생성기도 있어요. 이미지를 만들고 검수하는 방법을 소개합니다.',
    lead: '사람이 직접 검수한 오리지널 프사와 배경 이미지, 무료로 다운로드하세요.',
    sections: [
      {
        id: 'what',
        h: 'PFPHive는 어떤 곳인가요',
        body: (
          <p>
            {LEGAL.site}는 나에게 어울리는 프사를 찾는 곳이에요. <Link href="/pfps">갤러리</Link>는 가입 없이 둘러보고 다운로드할 수 있고, <Link href="/discord-pfp-maker">프사 테두리 만들기</Link>는
            브라우저에서 링, 프레임, 텍스트를 넣어 주며, <Link href="/ai-pfp-generator">AI 프사 만들기</Link>는 내 아이디어로 새 이미지를 그려 줘요.
          </p>
        ),
      },
      {
        id: 'made',
        h: '갤러리 이미지는 이렇게 만들어요',
        body: (
          <>
            <p>갤러리의 모든 이미지는 저희가 작성한 프롬프트로 AI 이미지 도구를 사용해 만든 오리지널 작품이며, 공개 전에 사람이 한 장씩 검수해요. 확인하는 항목:</p>
            <ul>
              <li>작은 원으로 봐도 잘 보이는지 — 실제로 보이는 크기인 128px에서도 알아볼 수 있어야 해요;</li>
              <li>저작권이 있는 캐릭터, 브랜드 로고, 실존 인물, 워터마크가 없는지;</li>
              <li>신체가 어색하지 않고 깨진 글자나 부적절한 내용이 없는지;</li>
              <li>스타일, 분위기, 색, 주제 태그가 정확해서 검색과 카테고리가 제대로 작동하는지.</li>
            </ul>
            <p>기준을 통과하지 못한 이미지는 공개하지 않아요. 새 이미지는 정기적으로 추가돼요.</p>
          </>
        ),
      },
      {
        id: 'free',
        h: '무료로 쓸 수 있는 것',
        body: (
          <p>
            갤러리, 다운로드, 프사 테두리 도구, 투명 프사 도구는 가입도 워터마크도 없이 무료예요. AI 생성만 한 장마다 비용이 들어서 크레딧을 사용해요 — <Link href="/pricing">요금</Link>을 확인하세요. 새
            계정은 2회 무료로 생성할 수 있어요.
          </p>
        ),
      },
      {
        id: 'contact',
        h: '문의',
        body: (
          <p>
            {LEGAL.site}는 {LEGAL.operator}가 운영해요. 의견, 이미지 요청, 버그 제보, 제휴 문의는 <Mail />로 보내 주세요. 저작권 신고는 <Link href="/dmca">저작권 및 DMCA 페이지</Link>를 이용해 주세요.
          </p>
        ),
      },
    ],
  },
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return toolMetadata(PATH, legalCopy(COPY, locale), locale, '/assets/cyberpunk.webp');
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage path={PATH} copy={legalCopy(COPY, locale)} locale={locale} updated={false} />;
}
