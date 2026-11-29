import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { LEGAL } from '@/config/pfp-legal';
import { LegalPage, legalCopy, Mail, type LegalCopy } from '@/shared/pfp/LegalPage';
import { toolMetadata } from '@/shared/pfp/tool-meta';
import type { ToolLocale } from '@/shared/pfp/tool-copy';

type Props = { params: Promise<{ locale: string }> };
const PATH = '/terms-of-service';
const { site, domain, operator, minAge } = LEGAL;

const COPY: Record<ToolLocale, LegalCopy> = {
  en: {
    title: 'Terms of Service',
    description: `The rules for using ${site}: the free pfp gallery, the PFP maker, the AI pfp generator, credits and subscriptions.`,
    lead: `The rules for using ${site}, written to be read. The short version: gallery pfps are free for your own profiles, AI images you make are yours to use, and don't use the generator for harmful content.`,
    sections: [
      {
        id: 'agreement',
        h: '1. Agreement',
        body: (
          <p>
            These terms are an agreement between you and {operator} (&quot;{site}&quot;, &quot;we&quot;) for the use of {domain} and its tools. By using the site you accept these terms and our{' '}
            <Link href="/privacy-policy">Privacy Policy</Link>. If you do not agree, please do not use the site.
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. What PFPHive offers',
        body: (
          <ul>
            <li>A free gallery of original profile pictures (pfps) and banners that you can browse and download without an account.</li>
            <li>Free browser tools: the Discord PFP Maker and the invisible pfp tool. Files you open in these tools are processed in your browser.</li>
            <li>An AI pfp generator that creates new images from your text description. It uses credits and requires a verified account.</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. Accounts',
        body: (
          <p>
            You must be at least {minAge} years old (or the minimum age in your country) to create an account. Keep your login safe; you are responsible for activity on your account. One person may hold one account —
            creating extra accounts to collect free credits is not allowed. You can delete your account at any time in Settings → Security.
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. Using gallery images',
        body: (
          <>
            <p>Gallery images are original artwork made for {site}. You may download them and use them for free:</p>
            <ul>
              <li>as your profile picture, avatar or banner on Discord, social networks, games, forums and similar personal accounts;</li>
              <li>with edits such as crops, rings, frames or text.</li>
            </ul>
            <p>You may not resell or redistribute gallery images as images (for example in another wallpaper or pfp collection, as NFTs or print-on-demand products), claim them as your own artwork, or use them as a logo or trademark.</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. AI generator and your images',
        body: (
          <>
            <p>
              Each generation uses one credit. If a generation fails, the credit is returned automatically. Images you generate are private to your account until you download, share or delete them. Subject to these terms,
              you may use the images you generate for any lawful purpose, including commercial use. AI output can be similar to output made for other people, so we cannot promise that an image is unique.
            </p>
            <p>You must not use the generator to create:</p>
            <ul>
              <li>sexual or nude content, or any content involving minors;</li>
              <li>images of real, identifiable people without their consent, or images meant to impersonate someone;</li>
              <li>copyrighted characters, brand logos or trademarks you do not have the right to use;</li>
              <li>hateful, violent, harassing or illegal content.</li>
            </ul>
            <p>We filter prompts and may refuse a request, remove content, or suspend an account that breaks these rules. Credits used on refused or removed content are not refunded.</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. Credits, payments and subscriptions',
        body: (
          <>
            <p>
              Prices are shown on the <Link href="/pricing">pricing page</Link> in US dollars; taxes may be added at checkout. Payments are processed by our payment partner Waffo; we do not see or store your card details.
            </p>
            <ul>
              <li>Credits from a one-time pack are valid for 12 months from purchase.</li>
              <li>The monthly plan renews automatically every month until you cancel. Each renewal adds that month&apos;s credits; unused monthly credits expire at the end of the billing month.</li>
              <li>You can cancel the monthly plan at any time in Settings → Billing. Cancellation stops future renewals; you keep your credits until the end of the period already paid.</li>
              <li>
                Credits have no cash value, cannot be transferred, and cannot be exchanged for money except as described in the <Link href="/refund-policy">Refund Policy</Link>.
              </li>
            </ul>
            <p>We may change prices for future purchases. A change to the monthly plan price applies from the next renewal after we notify you, and you can cancel before it takes effect.</p>
          </>
        ),
      },
      {
        id: 'conduct',
        h: '7. Acceptable use',
        body: <p>Do not attack, overload, scrape at scale or reverse-engineer the service, bypass credit or rate limits, or use the site to break any law. Automated access to the gallery beyond normal browsing needs our written permission.</p>,
      },
      {
        id: 'ip',
        h: '8. Our content and copyright',
        body: (
          <p>
            The site design, code, logo, text and gallery artwork belong to {site} or its licensors, apart from the rights granted to you above. If you believe something on the site infringes your rights, see our{' '}
            <Link href="/dmca">DMCA &amp; Copyright</Link> page.
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. Disclaimers and liability',
        body: (
          <>
            <p>
              The service is provided &quot;as is&quot; and &quot;as available&quot;. We do not guarantee that it will always be available, error-free, or that AI results will match your expectations. Third-party platforms
              (such as Discord) have their own rules on profile pictures, and you are responsible for following them.
            </p>
            <p>
              To the extent permitted by law, {site} is not liable for indirect or consequential losses, and our total liability for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing
              in these terms limits rights you have under consumer laws that cannot be waived.
            </p>
          </>
        ),
      },
      {
        id: 'termination',
        h: '10. Suspension and termination',
        body: <p>We may suspend or close accounts that break these terms. If we close your account without a breach on your part, we will refund unused paid credits. You may stop using the service and delete your account at any time.</p>,
      },
      { id: 'changes', h: '11. Changes', body: <p>We may update these terms. The date at the top shows the latest version. If a change is significant, we will tell signed-in users by email or on the site before it applies.</p> },
      {
        id: 'contact',
        h: '12. Contact',
        body: (
          <p>
            Questions about these terms: <Mail />.
          </p>
        ),
      },
    ],
  },
  pt: {
    title: 'Termos de Uso',
    description: `As regras para usar o ${site}: a galeria gratuita de fotos de perfil, o Criador de foto de perfil, o Gerador de foto de perfil com IA, os créditos e as assinaturas.`,
    lead: `As regras para usar o ${site}, escritas para serem lidas. Em resumo: as fotos de perfil da galeria são gratuitas para os seus próprios perfis, as imagens com IA que você cria são suas para usar, e não use o gerador para conteúdo prejudicial.`,
    sections: [
      {
        id: 'agreement',
        h: '1. Acordo',
        body: (
          <p>
            Estes termos são um acordo entre você e {operator} (&quot;{site}&quot;, &quot;nós&quot;) para o uso de {domain} e de suas ferramentas. Ao usar o site, você concorda com estes termos e com a nossa{' '}
            <Link href="/privacy-policy">Política de Privacidade</Link>. Se você não concordar, não use o site.
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. O que o PFPHive oferece',
        body: (
          <ul>
            <li>Uma galeria gratuita de fotos de perfil e banners originais que você pode navegar e baixar sem uma conta.</li>
            <li>Ferramentas gratuitas no navegador: o Criador de foto de perfil para Discord e a ferramenta de foto de perfil invisível. Os arquivos que você abre nessas ferramentas são processados no seu navegador.</li>
            <li>Um Gerador de foto de perfil com IA que cria novas imagens a partir da sua descrição em texto. Ele usa créditos e exige uma conta verificada.</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. Contas',
        body: (
          <p>
            Você deve ter pelo menos {minAge} anos (ou a idade mínima exigida no seu país) para criar uma conta. Mantenha seu login seguro; você é responsável pela atividade na sua conta. Cada pessoa pode ter uma única conta —
            não é permitido criar contas extras para obter créditos gratuitos. Você pode excluir sua conta a qualquer momento em Configurações → Segurança.
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. Uso das imagens da galeria',
        body: (
          <>
            <p>As imagens da galeria são arte original criada para o {site}. Você pode baixá-las e usá-las gratuitamente:</p>
            <ul>
              <li>como sua foto de perfil, avatar ou banner no Discord, em redes sociais, jogos, fóruns e contas pessoais semelhantes;</li>
              <li>com edições como cortes, bordas, molduras ou texto.</li>
            </ul>
            <p>Você não pode revender nem redistribuir as imagens da galeria como imagens (por exemplo, em outra coleção de papéis de parede ou de fotos de perfil, como NFTs ou em produtos de impressão sob demanda), apresentá-las como sua própria arte, nem usá-las como logotipo ou marca.</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. Gerador com IA e suas imagens',
        body: (
          <>
            <p>
              Cada geração usa um crédito. Se uma geração falhar, o crédito é devolvido automaticamente. As imagens que você gera ficam privadas na sua conta até que você as baixe, compartilhe ou exclua. Sujeito a estes termos,
              você pode usar as imagens que gerar para qualquer finalidade lícita, inclusive uso comercial. Resultados de IA podem ser semelhantes a resultados gerados para outras pessoas, por isso não podemos garantir que uma imagem seja única.
            </p>
            <p>Você não deve usar o gerador para criar:</p>
            <ul>
              <li>conteúdo sexual ou de nudez, ou qualquer conteúdo que envolva menores;</li>
              <li>imagens de pessoas reais e identificáveis sem o consentimento delas, ou imagens destinadas a se passar por alguém;</li>
              <li>personagens protegidos por direitos autorais, logotipos ou marcas que você não tem o direito de usar;</li>
              <li>conteúdo de ódio, violento, de assédio ou ilegal.</li>
            </ul>
            <p>Nós filtramos os prompts e podemos recusar uma solicitação, remover conteúdo ou suspender uma conta que viole estas regras. Os créditos usados em conteúdo recusado ou removido não são reembolsados.</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. Créditos, pagamentos e assinaturas',
        body: (
          <>
            <p>
              Os preços são exibidos na <Link href="/pricing">página de preços</Link> em dólares americanos; impostos podem ser acrescentados no checkout. Os pagamentos são processados pelo nosso parceiro de pagamento Waffo; nós não vemos nem armazenamos os dados do seu cartão.
            </p>
            <ul>
              <li>Os créditos de um pacote de créditos avulso são válidos por 12 meses a partir da compra.</li>
              <li>O plano mensal é renovado automaticamente todo mês até que você cancele. Cada renovação adiciona os créditos daquele mês; os créditos mensais não usados expiram no fim do mês de cobrança.</li>
              <li>Você pode cancelar o plano mensal a qualquer momento em Configurações → Cobrança. O cancelamento interrompe as renovações futuras; você mantém seus créditos até o fim do período já pago.</li>
              <li>
                Os créditos não têm valor monetário, não podem ser transferidos e não podem ser trocados por dinheiro, exceto conforme descrito na <Link href="/refund-policy">Política de Reembolso</Link>.
              </li>
            </ul>
            <p>Podemos alterar os preços de compras futuras. Uma alteração no preço do plano mensal se aplica a partir da próxima renovação após avisarmos você, e você pode cancelar antes que ela entre em vigor.</p>
          </>
        ),
      },
      {
        id: 'conduct',
        h: '7. Uso aceitável',
        body: <p>Não ataque, sobrecarregue, faça scraping em grande escala nem faça engenharia reversa do serviço, não contorne limites de créditos ou de taxa de uso e não use o site para violar qualquer lei. O acesso automatizado à galeria além da navegação normal exige nossa permissão por escrito.</p>,
      },
      {
        id: 'ip',
        h: '8. Nosso conteúdo e direitos autorais',
        body: (
          <p>
            O design, o código, o logotipo, os textos e as artes da galeria do site pertencem ao {site} ou aos seus licenciantes, exceto pelos direitos concedidos a você acima. Se você acredita que algo no site viola os seus direitos, consulte nossa página{' '}
            <Link href="/dmca">DMCA e Direitos Autorais</Link>.
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. Isenções e responsabilidade',
        body: (
          <>
            <p>
              O serviço é fornecido &quot;no estado em que se encontra&quot; e &quot;conforme disponível&quot;. Não garantimos que ele estará sempre disponível, livre de erros, nem que os resultados de IA atenderão às suas expectativas. Plataformas de terceiros
              (como o Discord) têm suas próprias regras sobre fotos de perfil, e você é responsável por segui-las.
            </p>
            <p>
              Na máxima extensão permitida pela lei aplicável, o {site} não se responsabiliza por perdas indiretas ou consequenciais, e nossa responsabilidade total por qualquer reclamação está limitada ao valor que você nos pagou nos 12 meses anteriores à reclamação. Nada
              nestes termos limita os direitos que você tem nos termos das leis de defesa do consumidor que não podem ser renunciados.
            </p>
          </>
        ),
      },
      {
        id: 'termination',
        h: '10. Suspensão e encerramento',
        body: <p>Podemos suspender ou encerrar contas que violem estes termos. Se encerrarmos sua conta sem que tenha havido violação da sua parte, reembolsaremos os créditos pagos não usados. Você pode deixar de usar o serviço e excluir sua conta a qualquer momento.</p>,
      },
      { id: 'changes', h: '11. Alterações', body: <p>Podemos atualizar estes termos. A data no topo indica a versão mais recente. Se uma alteração for significativa, avisaremos os usuários conectados por e-mail ou no site antes que ela entre em vigor.</p> },
      {
        id: 'contact',
        h: '12. Contato',
        body: (
          <p>
            Dúvidas sobre estes termos: <Mail />.
          </p>
        ),
      },
    ],
  },
  zh: {
    title: '服务条款',
    description: `使用 ${site} 的规则：免费头像图库、头像制作工具、AI头像生成器、积分和订阅。`,
    lead: `${site} 的使用规则，尽量写得好懂。简单来说：图库头像可以免费用在你自己的账号上，你用 AI 生成的图归你使用，不要用生成器制作有害内容。`,
    sections: [
      {
        id: 'agreement',
        h: '1. 协议',
        body: (
          <p>
            本条款是你与 {operator}（「{site}」「我们」）之间关于使用 {domain} 及其工具的协议。使用本网站即表示你接受本条款和我们的<Link href="/privacy-policy">隐私政策</Link>。如果不同意，请不要使用本网站。
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. PFPHive 提供什么',
        body: (
          <ul>
            <li>免费的原创头像和横幅图库，不用注册就能浏览和下载。</li>
            <li>免费的浏览器工具：头像制作工具和透明头像工具。在这些工具中打开的文件都在你的浏览器里处理。</li>
            <li>AI头像生成器：根据你的文字描述生成新图片，需要使用积分，并需要已验证的账号。</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. 账号',
        body: (
          <p>
            注册账号须年满 {minAge} 岁（或你所在国家规定的最低年龄）。请保管好登录信息，你需要对账号内的行为负责。一人只能持有一个账号——不允许注册多个账号来领取免费积分。你可以随时在「设置 → 安全」里删除账号。
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. 图库图片的使用',
        body: (
          <>
            <p>图库图片是为 {site} 创作的原创作品。你可以免费下载并用于：</p>
            <ul>
              <li>在 Discord、社交平台、游戏、论坛等个人账号上用作头像或横幅；</li>
              <li>裁剪、加光环、加边框或文字等修改后使用。</li>
            </ul>
            <p>你不得把图库图片作为图片本身转售或再分发（例如放进其他壁纸或头像合集、做成 NFT 或按需印刷商品），不得声称是你自己的作品，也不得用作标志或商标。</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. AI 生成器和你生成的图片',
        body: (
          <>
            <p>
              每次生成消耗 1 积分。生成失败会自动退回积分。你生成的图片在你下载、分享或删除之前，只有你的账号能看到。在遵守本条款的前提下，你可以将生成的图片用于任何合法用途，包括商业用途。AI 生成的结果可能与为他人生成的结果相似，因此我们无法保证图片独一无二。
            </p>
            <p>你不得使用生成器制作：</p>
            <ul>
              <li>色情或裸露内容，或任何涉及未成年人的内容；</li>
              <li>未经本人同意的、可识别的真人图像，或用于冒充他人的图像；</li>
              <li>你无权使用的受版权保护角色、品牌标志或商标；</li>
              <li>仇恨、暴力、骚扰或违法内容。</li>
            </ul>
            <p>我们会过滤描述，并可能拒绝请求、删除内容或暂停违反规则的账号。用于被拒绝或被删除内容的积分不予退还。</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. 积分、付款和订阅',
        body: (
          <>
            <p>
              价格以美元显示在<Link href="/pricing">价格页面</Link>，结账时可能另加税费。付款由我们的支付合作方 Waffo 处理，我们看不到也不保存你的银行卡信息。
            </p>
            <ul>
              <li>一次性积分包的积分自购买起 12 个月内有效。</li>
              <li>月度会员每月自动续费，直到你取消。每次续费会加入当月积分；当月未用完的积分在账单月结束时失效。</li>
              <li>你可以随时在「设置 → 账单」取消月度会员。取消后不再续费，已付费周期内的积分可以用到期末。</li>
              <li>
                积分没有现金价值，不能转让，除<Link href="/refund-policy">退款政策</Link>所述情况外，不能兑换成现金。
              </li>
            </ul>
            <p>我们可能调整未来购买的价格。月度会员的价格调整会在通知你之后的下一次续费起生效，你可以在生效前取消。</p>
          </>
        ),
      },
      { id: 'conduct', h: '7. 使用规范', body: <p>不得攻击、超负荷访问、大规模抓取或逆向工程本服务，不得绕过积分或频率限制，不得利用本网站从事任何违法行为。超出正常浏览范围的自动化访问图库，需事先获得我们的书面许可。</p> },
      {
        id: 'ip',
        h: '8. 我们的内容和版权',
        body: (
          <p>
            除上文授予你的权利外，网站设计、代码、标志、文字和图库作品归 {site} 或其授权方所有。如果你认为网站上的内容侵犯了你的权利，请查看<Link href="/dmca">版权与 DMCA</Link> 页面。
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. 免责声明和责任限制',
        body: (
          <>
            <p>本服务按「现状」和「现有」提供。我们不保证服务始终可用、没有错误，也不保证 AI 生成结果符合你的期望。第三方平台（如 Discord）对头像有自己的规定，遵守这些规定是你的责任。</p>
            <p>在法律允许的范围内，{site} 不对间接或后果性损失负责；对于任何索赔，我们的总责任以你在索赔前 12 个月内向我们支付的金额为限。本条款不限制你依据不可放弃的消费者保护法律享有的权利。</p>
          </>
        ),
      },
      { id: 'termination', h: '10. 暂停和终止', body: <p>我们可以暂停或关闭违反本条款的账号。如果你没有违约而我们关闭了你的账号，我们会退还未使用的已付费积分。你可以随时停止使用本服务并删除账号。</p> },
      { id: 'changes', h: '11. 条款变更', body: <p>我们可能更新本条款，顶部日期显示最新版本。如有重大变更，我们会在生效前通过邮件或网站通知已登录的用户。</p> },
      {
        id: 'contact',
        h: '12. 联系我们',
        body: (
          <p>
            关于本条款的问题：<Mail />。
          </p>
        ),
      },
    ],
  },
  'zh-TW': {
    title: '服務條款',
    description: `使用 ${site} 的規則：免費頭貼圖庫、頭貼製作工具、AI頭貼產生器、點數和訂閱。`,
    lead: `${site} 的使用規則，盡量寫得好懂。簡單說：圖庫頭貼可以免費用在你自己的帳號，你用 AI 生成的圖歸你使用，不要用產生器製作有害內容。`,
    sections: [
      {
        id: 'agreement',
        h: '1. 協議',
        body: (
          <p>
            本條款是你與 {operator}（「{site}」「我們」）之間關於使用 {domain} 及其工具的協議。使用本網站即表示你接受本條款及我們的<Link href="/privacy-policy">隱私權政策</Link>。如果不同意，請不要使用本網站。
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. PFPHive 提供什麼',
        body: (
          <ul>
            <li>免費的原創頭貼和橫幅圖庫，不用註冊就能瀏覽和下載。</li>
            <li>免費的瀏覽器工具：頭貼製作工具和透明頭貼工具。在這些工具中開啟的檔案都在你的瀏覽器裡處理。</li>
            <li>AI頭貼產生器：依你的文字描述生成新圖片，需使用點數，並需要已驗證的帳號。</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. 帳號',
        body: (
          <p>
            註冊帳號須年滿 {minAge} 歲（或你所在國家規定的最低年齡）。請妥善保管登入資訊，你須對帳號內的行為負責。一人只能持有一個帳號——不允許註冊多個帳號領取免費點數。你可以隨時在「設定 → 安全性」刪除帳號。
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. 圖庫圖片的使用',
        body: (
          <>
            <p>圖庫圖片是為 {site} 創作的原創作品。你可以免費下載並用於：</p>
            <ul>
              <li>在 Discord、社群平台、遊戲、論壇等個人帳號上當作頭貼或橫幅；</li>
              <li>裁切、加光圈、加外框或文字等修改後使用。</li>
            </ul>
            <p>你不得將圖庫圖片作為圖片本身轉售或再散布（例如放進其他桌布或頭貼合集、製成 NFT 或隨需印刷商品），不得宣稱是你自己的作品，也不得作為標誌或商標使用。</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. AI 產生器與你生成的圖片',
        body: (
          <>
            <p>
              每次生成使用 1 點。生成失敗會自動退回點數。你生成的圖片在你下載、分享或刪除前，只有你的帳號看得到。在遵守本條款的前提下，你可以將生成的圖片用於任何合法用途，包括商業用途。AI 的生成結果可能與為他人生成的結果相似，因此我們無法保證圖片獨一無二。
            </p>
            <p>你不得使用產生器製作：</p>
            <ul>
              <li>色情或裸露內容，或任何涉及未成年人的內容；</li>
              <li>未經本人同意、可辨識的真人圖像，或用於冒充他人的圖像；</li>
              <li>你無權使用的受著作權保護角色、品牌標誌或商標；</li>
              <li>仇恨、暴力、騷擾或違法內容。</li>
            </ul>
            <p>我們會過濾描述，並可能拒絕請求、移除內容或停權違反規則的帳號。用於被拒絕或被移除內容的點數不予退還。</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. 點數、付款與訂閱',
        body: (
          <>
            <p>
              價格以美元顯示於<Link href="/pricing">價格頁面</Link>，結帳時可能另加稅費。付款由我們的金流合作夥伴 Waffo 處理，我們看不到也不保存你的信用卡資料。
            </p>
            <ul>
              <li>一次性點數包的點數自購買起 12 個月內有效。</li>
              <li>月費方案每月自動續訂，直到你取消。每次續訂會加入當月點數；當月未用完的點數在帳單月結束時失效。</li>
              <li>你可以隨時在「設定 → 帳單」取消月費方案。取消後不再續訂，已付費期間內的點數可以用到期末。</li>
              <li>
                點數沒有現金價值，不能轉讓，除<Link href="/refund-policy">退款政策</Link>所述情況外，不能兌換成現金。
              </li>
            </ul>
            <p>我們可能調整日後購買的價格。月費方案的價格調整，會在通知你之後的下一次續訂起生效，你可以在生效前取消。</p>
          </>
        ),
      },
      { id: 'conduct', h: '7. 使用規範', body: <p>不得攻擊、超量存取、大規模爬取或逆向工程本服務，不得繞過點數或頻率限制，不得利用本網站從事任何違法行為。超出正常瀏覽範圍的自動化存取圖庫，須事先取得我們的書面許可。</p> },
      {
        id: 'ip',
        h: '8. 我們的內容與著作權',
        body: (
          <p>
            除上文授予你的權利外，網站設計、程式碼、標誌、文字和圖庫作品歸 {site} 或其授權方所有。如果你認為網站上的內容侵害了你的權利，請參閱<Link href="/dmca">著作權與 DMCA</Link> 頁面。
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. 免責聲明與責任限制',
        body: (
          <>
            <p>本服務依「現狀」及「現有」提供。我們不保證服務始終可用、沒有錯誤，也不保證 AI 生成結果符合你的期望。第三方平台（如 Discord）對頭貼有自己的規定，遵守這些規定是你的責任。</p>
            <p>在法律允許的範圍內，{site} 不對間接或衍生性損失負責；任何求償，我們的總責任以你在求償前 12 個月內支付給我們的金額為限。本條款不限制你依不可拋棄的消費者保護法規享有的權利。</p>
          </>
        ),
      },
      { id: 'termination', h: '10. 停權與終止', body: <p>我們可以停權或關閉違反本條款的帳號。如果你沒有違約而我們關閉了你的帳號，我們會退還未使用的已付費點數。你可以隨時停止使用本服務並刪除帳號。</p> },
      { id: 'changes', h: '11. 條款變更', body: <p>我們可能更新本條款，頂部日期顯示最新版本。如有重大變更，我們會在生效前透過電子郵件或網站通知已登入的使用者。</p> },
      {
        id: 'contact',
        h: '12. 聯絡我們',
        body: (
          <p>
            關於本條款的問題：<Mail />。
          </p>
        ),
      },
    ],
  },
  ja: {
    title: '利用規約',
    description: `${site} の利用ルール：無料アイコンギャラリー、アイコンメーカー、AIアイコンメーカー、クレジットとサブスクリプション。`,
    lead: `${site} を使うときのルールを、読みやすく書きました。要点：ギャラリーのアイコンは自分のアカウントで無料で使えます。AIで作った画像はあなたが使えます。有害なコンテンツの生成には使わないでください。`,
    sections: [
      {
        id: 'agreement',
        h: '1. 合意',
        body: (
          <p>
            本規約は、{domain} およびそのツールの利用について、あなたと {operator}（以下「{site}」「当方」）との間で交わされる合意です。サイトを利用することで、本規約と<Link href="/privacy-policy">プライバシーポリシー</Link>に同意したものとみなされます。同意しない場合はサイトを利用しないでください。
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. PFPHiveが提供するもの',
        body: (
          <ul>
            <li>アカウントなしで閲覧・ダウンロードできる、オリジナルのアイコンとヘッダー画像の無料ギャラリー。</li>
            <li>無料のブラウザツール：アイコンメーカーと透明アイコンツール。これらのツールで開いたファイルはブラウザ内で処理されます。</li>
            <li>文章の説明から新しい画像を作るAIアイコンメーカー。クレジットを使用し、認証済みアカウントが必要です。</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. アカウント',
        body: (
          <p>
            アカウントを作成できるのは{minAge}歳以上（またはお住まいの国で定められた最低年齢以上）の方です。ログイン情報は大切に管理してください。アカウントでの行為には利用者が責任を負います。アカウントは1人1つまでで、無料クレジットを得るために複数のアカウントを作ることは禁止です。アカウントは「設定 → セキュリティ」からいつでも削除できます。
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. ギャラリー画像の利用',
        body: (
          <>
            <p>ギャラリーの画像は {site} のために制作したオリジナル作品です。無料でダウンロードし、次のように使えます：</p>
            <ul>
              <li>Discord、SNS、ゲーム、掲示板などの個人アカウントのアイコンやヘッダーとして；</li>
              <li>切り抜き、リング、枠、文字などを加えて。</li>
            </ul>
            <p>ギャラリー画像を画像そのものとして再販売・再配布すること（他の壁紙集やアイコン集への収録、NFT、オンデマンド印刷商品など）、自分の作品だと主張すること、ロゴや商標として使うことはできません。</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. AI生成とあなたの画像',
        body: (
          <>
            <p>
              生成1回につき1クレジットを使います。生成に失敗した場合、クレジットは自動で返却されます。生成した画像は、ダウンロード・共有・削除するまであなたのアカウントだけに表示されます。本規約に従う限り、生成した画像は商用を含むあらゆる合法的な目的に使用できます。AIの出力は他の人向けの出力と似ることがあるため、画像が唯一無二であることは保証できません。
            </p>
            <p>次のものを生成することは禁止です：</p>
            <ul>
              <li>性的・裸体のコンテンツ、または未成年者に関わるあらゆるコンテンツ；</li>
              <li>本人の同意のない、特定できる実在の人物の画像、またはなりすましを目的とした画像；</li>
              <li>使用する権利のない著作権のあるキャラクター、ブランドロゴ、商標；</li>
              <li>差別的、暴力的、嫌がらせ、または違法なコンテンツ。</li>
            </ul>
            <p>当方はプロンプトをフィルタリングしており、規則に違反するリクエストの拒否、コンテンツの削除、アカウントの停止を行うことがあります。拒否・削除されたコンテンツに使われたクレジットは返金されません。</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. クレジット・お支払い・サブスクリプション',
        body: (
          <>
            <p>
              価格は<Link href="/pricing">料金ページ</Link>に米ドルで表示しており、決済時に税金が加算される場合があります。お支払いは決済パートナーのWaffoが処理し、当方がカード情報を見たり保存したりすることはありません。
            </p>
            <ul>
              <li>買い切りパックのクレジットは購入から12か月間有効です。</li>
              <li>月額プランは解約するまで毎月自動更新されます。更新ごとにその月のクレジットが追加され、使わなかった月額クレジットは請求月の終わりに失効します。</li>
              <li>月額プランは「設定 → お支払い」からいつでも解約できます。解約すると以後の更新は止まり、支払い済みの期間が終わるまでクレジットを使えます。</li>
              <li>
                クレジットに現金価値はなく、譲渡できず、<Link href="/refund-policy">返金ポリシー</Link>に記載する場合を除き換金できません。
              </li>
            </ul>
            <p>今後の購入価格を変更することがあります。月額プランの価格変更は、お知らせした後の次回更新から適用され、適用前に解約することができます。</p>
          </>
        ),
      },
      { id: 'conduct', h: '7. 禁止事項', body: <p>サービスへの攻撃、過負荷、大規模なスクレイピング、リバースエンジニアリング、クレジットや回数制限の回避、法律に違反する目的での利用は禁止です。通常の閲覧を超える自動アクセスでギャラリーを利用するには、当方の書面による許可が必要です。</p> },
      {
        id: 'ip',
        h: '8. 当方のコンテンツと著作権',
        body: (
          <p>
            上記であなたに認めた権利を除き、サイトのデザイン、コード、ロゴ、文章、ギャラリー作品は {site} またはそのライセンサーに帰属します。サイト上のものがあなたの権利を侵害していると思われる場合は、<Link href="/dmca">著作権・DMCA</Link>ページをご覧ください。
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. 免責と責任の制限',
        body: (
          <>
            <p>本サービスは「現状のまま」「提供可能な範囲で」提供されます。常に利用できること、エラーがないこと、AIの結果が期待どおりであることは保証しません。第三者のプラットフォーム（Discordなど）には独自のアイコン規定があり、それに従うのは利用者の責任です。</p>
            <p>法律で認められる範囲で、{site} は間接的・派生的な損害について責任を負わず、あらゆる請求に対する当方の責任総額は、請求前12か月間にあなたが当方に支払った金額を上限とします。本規約は、放棄できない消費者保護法上の権利を制限するものではありません。</p>
          </>
        ),
      },
      { id: 'termination', h: '10. 停止と終了', body: <p>本規約に違反したアカウントは停止または削除することがあります。あなたに違反がないのに当方がアカウントを閉鎖した場合は、未使用の有料クレジットを返金します。あなたはいつでもサービスの利用をやめ、アカウントを削除できます。</p> },
      { id: 'changes', h: '11. 改定', body: <p>本規約は改定されることがあります。上部の日付が最新版を示します。重要な変更は、適用前にメールまたはサイト上でログイン中の利用者にお知らせします。</p> },
      {
        id: 'contact',
        h: '12. お問い合わせ',
        body: (
          <p>
            本規約に関するご質問：<Mail />
          </p>
        ),
      },
    ],
  },
  ko: {
    title: '이용약관',
    description: `${site} 이용 규칙: 무료 프사 갤러리, 프사 테두리 도구, AI 프사 생성기, 크레딧과 구독.`,
    lead: `${site}를 이용할 때의 규칙을 읽기 쉽게 정리했어요. 요약하면: 갤러리 프사는 내 계정에서 무료로 쓸 수 있고, AI로 만든 이미지는 내가 쓸 수 있으며, 생성기로 유해한 콘텐츠를 만들면 안 돼요.`,
    sections: [
      {
        id: 'agreement',
        h: '1. 동의',
        body: (
          <p>
            이 약관은 {domain} 및 관련 도구의 이용에 관해 이용자와 {operator}(이하 「{site}」, 「저희」) 사이에 맺는 계약이에요. 사이트를 이용하면 이 약관과 <Link href="/privacy-policy">개인정보 처리방침</Link>에
            동의하는 것으로 봐요. 동의하지 않는다면 사이트를 이용하지 마세요.
          </p>
        ),
      },
      {
        id: 'service',
        h: '2. PFPHive가 제공하는 것',
        body: (
          <ul>
            <li>계정 없이 둘러보고 다운로드할 수 있는 오리지널 프사와 배경 이미지 무료 갤러리.</li>
            <li>무료 브라우저 도구: 프사 테두리 도구와 투명 프사 도구. 이 도구에서 연 파일은 브라우저 안에서 처리돼요.</li>
            <li>글로 쓴 설명으로 새 이미지를 만드는 AI 프사 생성기. 크레딧을 사용하며 인증된 계정이 필요해요.</li>
          </ul>
        ),
      },
      {
        id: 'accounts',
        h: '3. 계정',
        body: (
          <p>
            계정은 만 {minAge}세 이상(또는 거주 국가의 최소 연령 이상)만 만들 수 있어요. 로그인 정보를 안전하게 관리하세요. 계정에서 일어나는 활동은 이용자 책임이에요. 한 사람당 계정은 하나만 가질 수 있으며, 무료 크레딧을
            받으려고 여러 계정을 만드는 것은 금지예요. 계정은 「설정 → 보안」에서 언제든 삭제할 수 있어요.
          </p>
        ),
      },
      {
        id: 'gallery',
        h: '4. 갤러리 이미지 사용',
        body: (
          <>
            <p>갤러리 이미지는 {site}를 위해 만든 오리지널 작품이에요. 무료로 다운로드해서 다음처럼 쓸 수 있어요:</p>
            <ul>
              <li>디스코드, SNS, 게임, 커뮤니티 등 개인 계정의 프사나 배경으로;</li>
              <li>자르기, 링, 프레임, 텍스트 등을 더해서.</li>
            </ul>
            <p>갤러리 이미지를 이미지 그대로 재판매하거나 재배포하는 것(다른 배경화면·프사 모음집 수록, NFT, 주문 제작 인쇄 상품 등), 내 작품이라고 주장하는 것, 로고나 상표로 쓰는 것은 안 돼요.</p>
          </>
        ),
      },
      {
        id: 'ai',
        h: '5. AI 생성기와 내 이미지',
        body: (
          <>
            <p>
              생성 1회에 크레딧 1개를 사용해요. 생성에 실패하면 크레딧은 자동으로 돌아와요. 생성한 이미지는 다운로드, 공유, 삭제하기 전까지 내 계정에서만 보여요. 이 약관을 지키는 한, 생성한 이미지는 상업적 용도를 포함한
              모든 합법적인 목적에 쓸 수 있어요. AI 결과물은 다른 사람을 위해 만든 결과물과 비슷할 수 있어서, 이미지가 유일하다고 보장할 수는 없어요.
            </p>
            <p>생성기로 다음을 만들면 안 돼요:</p>
            <ul>
              <li>성적이거나 노출된 콘텐츠, 또는 미성년자가 관련된 모든 콘텐츠;</li>
              <li>본인 동의 없이 알아볼 수 있는 실존 인물의 이미지, 또는 다른 사람을 사칭하려는 이미지;</li>
              <li>사용할 권리가 없는 저작권 캐릭터, 브랜드 로고, 상표;</li>
              <li>혐오, 폭력, 괴롭힘, 불법 콘텐츠.</li>
            </ul>
            <p>저희는 프롬프트를 필터링하며, 규칙을 어긴 요청을 거부하거나 콘텐츠를 삭제하거나 계정을 정지할 수 있어요. 거부되거나 삭제된 콘텐츠에 쓴 크레딧은 환불되지 않아요.</p>
          </>
        ),
      },
      {
        id: 'payments',
        h: '6. 크레딧, 결제, 구독',
        body: (
          <>
            <p>
              가격은 <Link href="/pricing">요금 페이지</Link>에 미국 달러로 표시되며, 결제 시 세금이 추가될 수 있어요. 결제는 결제 파트너 Waffo가 처리하고, 저희는 카드 정보를 보거나 저장하지 않아요.
            </p>
            <ul>
              <li>1회 구매 팩의 크레딧은 구매일로부터 12개월 동안 유효해요.</li>
              <li>월 구독은 해지할 때까지 매달 자동 갱신돼요. 갱신할 때마다 그달 크레딧이 추가되며, 쓰지 않은 월 크레딧은 결제월이 끝나면 소멸해요.</li>
              <li>월 구독은 「설정 → 결제」에서 언제든 해지할 수 있어요. 해지하면 이후 갱신이 멈추고, 이미 결제한 기간이 끝날 때까지 크레딧을 쓸 수 있어요.</li>
              <li>
                크레딧은 현금 가치가 없고 양도할 수 없으며, <Link href="/refund-policy">환불 정책</Link>에 적힌 경우를 제외하고 현금으로 바꿀 수 없어요.
              </li>
            </ul>
            <p>앞으로의 구매 가격은 바뀔 수 있어요. 월 구독 가격 변경은 알려 드린 뒤 다음 갱신부터 적용되며, 적용 전에 해지할 수 있어요.</p>
          </>
        ),
      },
      { id: 'conduct', h: '7. 이용 규칙', body: <p>서비스를 공격하거나 과부하를 주거나 대량으로 수집하거나 리버스 엔지니어링하는 것, 크레딧이나 사용 횟수 제한을 우회하는 것, 법을 어기는 데 사이트를 쓰는 것은 금지예요. 일반적인 열람을 넘는 자동화된 갤러리 접근은 저희의 서면 허락이 필요해요.</p> },
      {
        id: 'ip',
        h: '8. 저희 콘텐츠와 저작권',
        body: (
          <p>
            위에서 이용자에게 허락한 권리를 제외하고, 사이트 디자인, 코드, 로고, 글, 갤러리 작품은 {site} 또는 그 라이선스 제공자에게 있어요. 사이트의 무언가가 내 권리를 침해한다고 생각되면{' '}
            <Link href="/dmca">저작권 및 DMCA</Link> 페이지를 확인하세요.
          </p>
        ),
      },
      {
        id: 'disclaimer',
        h: '9. 면책 및 책임 제한',
        body: (
          <>
            <p>서비스는 「있는 그대로」, 「제공 가능한 범위에서」 제공돼요. 서비스가 항상 이용 가능하거나 오류가 없거나 AI 결과가 기대와 같다고 보장하지 않아요. 디스코드 같은 제3자 플랫폼에는 자체 프사 규정이 있으며, 이를 지키는 것은 이용자 책임이에요.</p>
            <p>법이 허용하는 범위에서 {site}는 간접적·결과적 손해에 책임지지 않으며, 모든 청구에 대한 저희의 총 책임은 청구 전 12개월 동안 이용자가 저희에게 지불한 금액으로 제한돼요. 이 약관은 포기할 수 없는 소비자 보호법상의 권리를 제한하지 않아요.</p>
          </>
        ),
      },
      { id: 'termination', h: '10. 정지 및 해지', body: <p>이 약관을 어긴 계정은 정지하거나 해지할 수 있어요. 이용자의 위반 없이 저희가 계정을 해지하는 경우, 사용하지 않은 유료 크레딧을 환불해요. 이용자는 언제든 서비스 이용을 중단하고 계정을 삭제할 수 있어요.</p> },
      { id: 'changes', h: '11. 변경', body: <p>이 약관은 바뀔 수 있어요. 상단의 날짜가 최신 버전을 나타내요. 중요한 변경은 적용 전에 이메일이나 사이트를 통해 로그인한 이용자에게 알려 드려요.</p> },
      {
        id: 'contact',
        h: '12. 문의',
        body: (
          <p>
            약관에 관한 문의: <Mail />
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
  return <LegalPage path={PATH} copy={legalCopy(COPY, locale)} locale={locale} />;
}
