import { setRequestLocale } from 'next-intl/server';

import { LEGAL } from '@/config/pfp-legal';
import { LegalPage, legalCopy, Mail, type LegalCopy } from '@/shared/pfp/LegalPage';
import { toolMetadata } from '@/shared/pfp/tool-meta';
import type { ToolLocale } from '@/shared/pfp/tool-copy';

type Props = { params: Promise<{ locale: string }> };
const PATH = '/privacy-policy';
const { site, domain, operator, minAge } = LEGAL;

const COPY: Record<ToolLocale, LegalCopy> = {
  en: {
    title: 'Privacy Policy',
    description: `What data ${site} collects, why, who processes it, how long it is kept and how to delete it.`,
    lead: 'You can browse and download pfps without an account. We only collect what we need to run accounts, the AI generator and payments — and we never sell it.',
    sections: [
      { id: 'who', h: '1. Who we are', body: <p>{site} ({domain}) is operated by {operator}, the controller of the personal data described here. Contact us about privacy at <Mail />.</p> },
      {
        id: 'collect',
        h: '2. What we collect',
        body: (
          <ul>
            <li>
              <b>Without an account:</b> standard server logs (IP address, browser type, pages requested, time) and, if analytics are enabled, anonymous usage statistics. Images you open in the PFP Maker or invisible pfp tool
              stay in your browser and are not uploaded to us.
            </li>
            <li>
              <b>Account:</b> email address, display name, a hashed password (or your Google profile name, email and picture if you sign in with Google), email verification status and sign-in sessions.
            </li>
            <li>
              <b>AI generator:</b> the description and options you submit, the generated images, credit balance and generation history.
            </li>
            <li>
              <b>Purchases:</b> what you bought, the amount, currency, country and payment status. Card details are entered on our payment partner&apos;s checkout and never reach our servers.
            </li>
            <li>
              <b>Messages:</b> anything you send us by email, such as support or copyright requests.
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. Why we use it',
        body: (
          <ul>
            <li>To run your account, generate images, keep your credit balance and deliver what you paid for (performance of our contract with you).</li>
            <li>To send account emails such as verification, password reset and receipts (contract).</li>
            <li>To prevent abuse — duplicate free-credit accounts, payment fraud, harmful prompts — and to keep the service secure (legitimate interest).</li>
            <li>To understand which pages and features are used so we can improve them (legitimate interest, or consent where the law requires it).</li>
            <li>To keep tax and accounting records (legal obligation).</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. Who processes it',
        body: (
          <>
            <p>We do not sell your personal data and do not use your prompts or images to train AI models. We share data only with service providers that help run the site:</p>
            <ul>
              <li>Hosting, CDN and file storage (Cloudflare) — the site and stored images.</li>
              <li>AI image provider — receives your prompt to create the image; it does not receive your email or name.</li>
              <li>Waffo — payment processing, fraud checks and receipts.</li>
              <li>Email delivery provider — verification, password reset and receipt emails.</li>
              <li>Google — only if you choose Google sign-in, and analytics if enabled.</li>
            </ul>
            <p>We may also disclose data when required by law or to protect the rights and safety of users and the service. Some providers process data outside your country; we rely on their standard contractual safeguards.</p>
          </>
        ),
      },
      {
        id: 'cookies',
        h: '5. Cookies',
        body: (
          <p>
            We use essential cookies to keep you signed in, remember your language and protect forms. Analytics cookies are used only if analytics are enabled and, where required, after you agree. You can block or delete
            cookies in your browser; signing in will not work without essential cookies.
          </p>
        ),
      },
      {
        id: 'retention',
        h: '6. How long we keep it',
        body: (
          <ul>
            <li>Generated images: until you delete them or delete your account.</li>
            <li>Account data: while your account exists; removed within 30 days after you delete the account.</li>
            <li>Payment and order records: as long as tax and accounting laws require (usually up to 7 years).</li>
            <li>Server logs: up to 90 days.</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. Your rights',
        body: (
          <p>
            Depending on where you live, you can ask to access, correct, export or delete your data, object to or restrict processing, and withdraw consent. You can delete images in the generator and delete your account in
            Settings → Security; for anything else, email <Mail />. We answer within 30 days. You may also complain to your local data protection authority.
          </p>
        ),
      },
      { id: 'security', h: '8. Security', body: <p>Connections are encrypted (HTTPS), passwords are stored hashed, and generated images are private files that only your signed-in account can open. No system is perfectly secure, but we work to protect your data and will notify you of a breach where the law requires.</p> },
      { id: 'children', h: '9. Children', body: <p>{site} is not meant for children under {minAge}. We do not knowingly collect their data; if you believe a child has created an account, contact us and we will delete it.</p> },
      { id: 'changes', h: '10. Changes', body: <p>We will update the date at the top when this policy changes and tell signed-in users about significant changes.</p> },
    ],
  },
  pt: {
    title: 'Política de Privacidade',
    description: `Quais dados o ${site} coleta, por quê, quem os trata, por quanto tempo são mantidos e como excluí-los.`,
    lead: 'Você pode navegar e baixar fotos de perfil sem uma conta. Só coletamos o necessário para operar as contas, o gerador com IA e os pagamentos — e nunca vendemos esses dados.',
    sections: [
      { id: 'who', h: '1. Quem somos', body: <p>O {site} ({domain}) é operado por {operator}, controlador dos dados pessoais descritos aqui. Para assuntos de privacidade, fale conosco em <Mail />.</p> },
      {
        id: 'collect',
        h: '2. O que coletamos',
        body: (
          <ul>
            <li>
              <b>Sem conta:</b> registros padrão do servidor (endereço IP, tipo de navegador, páginas solicitadas, horário) e, se a análise de uso estiver ativada, estatísticas de uso anônimas. As imagens que você abre no Criador de foto de perfil ou na ferramenta de foto de perfil invisível
              ficam no seu navegador e não são enviadas para nós.
            </li>
            <li>
              <b>Conta:</b> endereço de e-mail, nome de exibição, uma senha com hash (ou o nome, o e-mail e a foto do seu perfil Google, se você entrar com o Google), status de verificação do e-mail e sessões de login.
            </li>
            <li>
              <b>Gerador com IA:</b> a descrição e as opções que você envia, as imagens geradas, o saldo de créditos e o histórico de gerações.
            </li>
            <li>
              <b>Compras:</b> o que você comprou, o valor, a moeda, o país e o status do pagamento. Os dados do cartão são inseridos no checkout do nosso parceiro de pagamento e nunca chegam aos nossos servidores.
            </li>
            <li>
              <b>Mensagens:</b> tudo o que você nos envia por e-mail, como pedidos de suporte ou de direitos autorais.
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. Por que usamos esses dados',
        body: (
          <ul>
            <li>Para operar sua conta, gerar imagens, manter seu saldo de créditos e entregar o que você pagou (execução do nosso contrato com você).</li>
            <li>Para enviar e-mails da conta, como verificação, redefinição de senha e recibos (contrato).</li>
            <li>Para evitar abusos — contas duplicadas para obter créditos grátis, fraude em pagamentos, prompts nocivos — e manter o serviço seguro (legítimo interesse).</li>
            <li>Para entender quais páginas e recursos são usados e assim melhorá-los (legítimo interesse ou consentimento, quando a lei exigir).</li>
            <li>Para manter registros fiscais e contábeis (obrigação legal).</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. Quem trata os dados',
        body: (
          <>
            <p>Não vendemos seus dados pessoais e não usamos seus prompts nem suas imagens para treinar modelos de IA. Compartilhamos dados apenas com prestadores de serviço que ajudam a operar o site:</p>
            <ul>
              <li>Hospedagem, CDN e armazenamento de arquivos (Cloudflare) — o site e as imagens armazenadas.</li>
              <li>Provedor de imagens com IA — recebe seu prompt para criar a imagem; não recebe seu e-mail nem seu nome.</li>
              <li>Waffo — processamento de pagamentos, verificações antifraude e recibos.</li>
              <li>Provedor de envio de e-mails — e-mails de verificação, redefinição de senha e recibos.</li>
              <li>Google — apenas se você escolher entrar com o Google, e a análise de uso, se estiver ativada.</li>
            </ul>
            <p>Também podemos divulgar dados quando exigido por lei ou para proteger os direitos e a segurança dos usuários e do serviço. Alguns prestadores tratam dados fora do seu país; nesses casos, contamos com as cláusulas contratuais padrão de proteção desses prestadores.</p>
          </>
        ),
      },
      {
        id: 'cookies',
        h: '5. Cookies',
        body: (
          <p>
            Usamos cookies essenciais para manter você conectado, lembrar seu idioma e proteger formulários. Cookies de análise só são usados se a análise de uso estiver ativada e, quando exigido, depois que você concordar. Você pode bloquear ou excluir
            cookies no seu navegador; sem os cookies essenciais, não será possível entrar na sua conta.
          </p>
        ),
      },
      {
        id: 'retention',
        h: '6. Por quanto tempo mantemos os dados',
        body: (
          <ul>
            <li>Imagens geradas: até você excluí-las ou excluir sua conta.</li>
            <li>Dados da conta: enquanto sua conta existir; removidos em até 30 dias após você excluir a conta.</li>
            <li>Registros de pagamentos e pedidos: pelo tempo exigido pelas leis fiscais e contábeis (normalmente até 7 anos).</li>
            <li>Registros do servidor: até 90 dias.</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. Seus direitos',
        body: (
          <p>
            Dependendo de onde você mora, você pode solicitar acesso, correção, exportação ou exclusão dos seus dados, opor-se ao tratamento ou restringi-lo, e revogar seu consentimento. Você pode excluir imagens no gerador e excluir sua conta em
            Configurações → Segurança; para qualquer outra solicitação, envie um e-mail para <Mail />. Respondemos em até 30 dias. Você também pode apresentar uma reclamação à autoridade local de proteção de dados.
          </p>
        ),
      },
      { id: 'security', h: '8. Segurança', body: <p>As conexões são criptografadas (HTTPS), as senhas são armazenadas com hash e as imagens geradas são arquivos privados que só a sua conta conectada pode abrir. Nenhum sistema é perfeitamente seguro, mas trabalhamos para proteger seus dados e avisaremos você sobre um incidente de segurança quando a lei exigir.</p> },
      { id: 'children', h: '9. Crianças', body: <p>O {site} não se destina a crianças com menos de {minAge} anos. Não coletamos dados delas intencionalmente; se você acredita que uma criança criou uma conta, entre em contato conosco e nós a excluiremos.</p> },
      { id: 'changes', h: '10. Alterações', body: <p>Quando esta política mudar, atualizaremos a data no topo e informaremos os usuários conectados sobre mudanças significativas.</p> },
    ],
  },
  zh: {
    title: '隐私政策',
    description: `${site} 收集哪些数据、为什么收集、由谁处理、保存多久，以及如何删除。`,
    lead: '不用注册就能浏览和下载头像。我们只收集运行账号、AI 生成器和支付所必需的数据——而且绝不出售。',
    sections: [
      { id: 'who', h: '1. 我们是谁', body: <p>{site}（{domain}）由 {operator} 运营，是本政策所述个人数据的控制者。隐私相关问题请联系 <Mail />。</p> },
      {
        id: 'collect',
        h: '2. 我们收集什么',
        body: (
          <ul>
            <li>
              <b>不注册时：</b>常规服务器日志（IP 地址、浏览器类型、访问的页面、时间），以及启用统计时的匿名使用数据。你在头像制作工具或透明头像工具里打开的图片只留在你的浏览器里，不会上传给我们。
            </li>
            <li>
              <b>账号：</b>邮箱、昵称、加密存储的密码（如果用 Google 登录，则是你的 Google 名称、邮箱和头像）、邮箱验证状态和登录会话。
            </li>
            <li>
              <b>AI 生成器：</b>你提交的描述和选项、生成的图片、积分余额和生成记录。
            </li>
            <li>
              <b>购买：</b>购买的商品、金额、币种、国家和支付状态。银行卡信息在支付合作方的收银台填写，不会经过我们的服务器。
            </li>
            <li>
              <b>来信：</b>你通过邮件发给我们的内容，比如客服或版权请求。
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. 我们为什么使用这些数据',
        body: (
          <ul>
            <li>运行你的账号、生成图片、记录积分余额、交付你购买的服务（履行与你的合同）。</li>
            <li>发送账号邮件，如邮箱验证、重置密码和收据（合同）。</li>
            <li>防止滥用——重复注册领免费积分、支付欺诈、有害的描述——并保障服务安全（正当利益）。</li>
            <li>了解大家使用哪些页面和功能，以便改进（正当利益，法律要求时则基于你的同意）。</li>
            <li>保存税务和会计记录（法定义务）。</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. 谁会处理这些数据',
        body: (
          <>
            <p>我们不出售你的个人数据，也不用你的描述或图片训练 AI 模型。我们只和帮助网站运行的服务商共享数据：</p>
            <ul>
              <li>托管、CDN 和文件存储（Cloudflare）——网站和保存的图片。</li>
              <li>AI 图片服务商——接收你的描述来生成图片，不会收到你的邮箱或姓名。</li>
              <li>Waffo——支付处理、反欺诈检查和收据。</li>
              <li>邮件发送服务商——验证、重置密码和收据邮件。</li>
              <li>Google——仅在你选择 Google 登录时，以及启用统计时。</li>
            </ul>
            <p>在法律要求时，或为保护用户和服务的权利与安全，我们也可能披露数据。部分服务商会在你所在国家以外处理数据，我们依靠它们的标准合同保障措施。</p>
          </>
        ),
      },
      { id: 'cookies', h: '5. Cookie', body: <p>我们使用必要的 Cookie 来保持登录、记住你的语言和保护表单。统计类 Cookie 只在启用统计时使用，并在法律要求时先征得你的同意。你可以在浏览器里屏蔽或删除 Cookie；没有必要的 Cookie 就无法登录。</p> },
      {
        id: 'retention',
        h: '6. 保存多久',
        body: (
          <ul>
            <li>生成的图片：直到你删除图片或删除账号。</li>
            <li>账号数据：账号存在期间保存；删除账号后 30 天内清除。</li>
            <li>支付和订单记录：按税务和会计法律要求的期限保存（通常最长 7 年）。</li>
            <li>服务器日志：最长 90 天。</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. 你的权利',
        body: (
          <p>
            根据你所在地区的法律，你可以要求查阅、更正、导出或删除你的数据，反对或限制处理，以及撤回同意。图片可以在生成器里删除，账号可以在「设置 → 安全」里删除；其他请求请发邮件到 <Mail />。我们会在 30 天内回复。你也可以向当地的数据保护机构投诉。
          </p>
        ),
      },
      { id: 'security', h: '8. 安全', body: <p>连接全程加密（HTTPS），密码加密存储，生成的图片是只有你登录的账号才能打开的私有文件。没有绝对安全的系统，但我们会尽力保护你的数据，并在法律要求时通知你数据泄露情况。</p> },
      { id: 'children', h: '9. 未成年人', body: <p>{site} 不面向 {minAge} 岁以下的儿童。我们不会有意收集他们的数据；如果你认为有儿童注册了账号，请联系我们，我们会将其删除。</p> },
      { id: 'changes', h: '10. 政策变更', body: <p>本政策变更时，我们会更新顶部的日期；有重大变更时会通知已登录的用户。</p> },
    ],
  },
  'zh-TW': {
    title: '隱私權政策',
    description: `${site} 蒐集哪些資料、為什麼蒐集、由誰處理、保存多久，以及如何刪除。`,
    lead: '不用註冊就能瀏覽和下載頭貼。我們只蒐集經營帳號、AI 產生器和付款所需的資料——而且絕不出售。',
    sections: [
      { id: 'who', h: '1. 我們是誰', body: <p>{site}（{domain}）由 {operator} 經營，為本政策所述個人資料的控制者。隱私相關問題請聯絡 <Mail />。</p> },
      {
        id: 'collect',
        h: '2. 我們蒐集什麼',
        body: (
          <ul>
            <li>
              <b>未註冊時：</b>一般伺服器紀錄（IP 位址、瀏覽器類型、造訪的頁面、時間），以及啟用分析時的匿名使用統計。你在頭貼製作工具或透明頭貼工具中開啟的圖片只留在你的瀏覽器，不會上傳給我們。
            </li>
            <li>
              <b>帳號：</b>電子信箱、暱稱、雜湊加密的密碼（若使用 Google 登入，則為你的 Google 名稱、信箱和大頭貼）、信箱驗證狀態和登入工作階段。
            </li>
            <li>
              <b>AI 產生器：</b>你提交的描述和選項、生成的圖片、點數餘額和生成紀錄。
            </li>
            <li>
              <b>購買：</b>購買項目、金額、幣別、國家和付款狀態。信用卡資料在金流合作夥伴的結帳頁輸入，不會經過我們的伺服器。
            </li>
            <li>
              <b>來信：</b>你透過電子郵件寄給我們的內容，例如客服或著作權請求。
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. 我們為什麼使用這些資料',
        body: (
          <ul>
            <li>經營你的帳號、生成圖片、記錄點數餘額、交付你購買的服務（履行與你的契約）。</li>
            <li>寄送帳號相關郵件，例如信箱驗證、重設密碼和收據（契約）。</li>
            <li>防止濫用——重複註冊領取免費點數、付款詐欺、有害的描述——並維護服務安全（正當利益）。</li>
            <li>了解大家使用哪些頁面和功能，以便改善（正當利益，法律要求時則基於你的同意）。</li>
            <li>保存稅務與會計紀錄（法定義務）。</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. 誰會處理這些資料',
        body: (
          <>
            <p>我們不出售你的個人資料，也不用你的描述或圖片訓練 AI 模型。我們只與協助網站營運的服務供應商分享資料：</p>
            <ul>
              <li>主機、CDN 與檔案儲存（Cloudflare）——網站和儲存的圖片。</li>
              <li>AI 圖片供應商——接收你的描述以生成圖片，不會收到你的信箱或姓名。</li>
              <li>Waffo——付款處理、防詐檢查和收據。</li>
              <li>郵件寄送服務商——驗證、重設密碼和收據郵件。</li>
              <li>Google——僅在你選擇 Google 登入時，以及啟用分析時。</li>
            </ul>
            <p>在法律要求時，或為保護使用者與服務的權利和安全，我們也可能揭露資料。部分供應商會在你所在國家以外處理資料，我們依賴其標準契約保障措施。</p>
          </>
        ),
      },
      { id: 'cookies', h: '5. Cookie', body: <p>我們使用必要的 Cookie 來維持登入、記住你的語言和保護表單。分析類 Cookie 只在啟用分析時使用，並在法律要求時先取得你的同意。你可以在瀏覽器封鎖或刪除 Cookie；沒有必要的 Cookie 將無法登入。</p> },
      {
        id: 'retention',
        h: '6. 保存多久',
        body: (
          <ul>
            <li>生成的圖片：直到你刪除圖片或刪除帳號。</li>
            <li>帳號資料：帳號存在期間保存；刪除帳號後 30 天內清除。</li>
            <li>付款和訂單紀錄：依稅務與會計法規要求的期間保存（通常最長 7 年）。</li>
            <li>伺服器紀錄：最長 90 天。</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. 你的權利',
        body: (
          <p>
            依你所在地區的法律，你可以要求查閱、更正、匯出或刪除你的資料，反對或限制處理，以及撤回同意。圖片可以在產生器裡刪除，帳號可以在「設定 → 安全性」刪除；其他請求請寄信到 <Mail />。我們會在 30 天內回覆。你也可以向當地的個資保護主管機關申訴。
          </p>
        ),
      },
      { id: 'security', h: '8. 安全', body: <p>連線全程加密（HTTPS），密碼以雜湊方式儲存，生成的圖片是只有你登入的帳號才能開啟的私人檔案。沒有絕對安全的系統，但我們會盡力保護你的資料，並在法律要求時通知你資料外洩情況。</p> },
      { id: 'children', h: '9. 兒童', body: <p>{site} 不適合 {minAge} 歲以下的兒童使用。我們不會刻意蒐集他們的資料；如果你認為有兒童註冊了帳號，請聯絡我們，我們會將其刪除。</p> },
      { id: 'changes', h: '10. 政策變更', body: <p>本政策變更時，我們會更新頂部的日期；有重大變更時會通知已登入的使用者。</p> },
    ],
  },
  ja: {
    title: 'プライバシーポリシー',
    description: `${site} が収集するデータ、その目的、処理する事業者、保存期間、削除方法について。`,
    lead: 'アイコンの閲覧・ダウンロードはアカウントなしでできます。収集するのはアカウント、AI生成、決済の運営に必要なものだけで、販売することは一切ありません。',
    sections: [
      { id: 'who', h: '1. 運営者', body: <p>{site}（{domain}）は {operator} が運営しており、本ポリシーに記載する個人データの管理者です。プライバシーに関するお問い合わせは <Mail /> まで。</p> },
      {
        id: 'collect',
        h: '2. 収集する情報',
        body: (
          <ul>
            <li>
              <b>アカウントなしの場合：</b>一般的なサーバーログ（IPアドレス、ブラウザの種類、閲覧したページ、日時）と、アクセス解析が有効な場合は匿名の利用統計。アイコンメーカーや透明アイコンツールで開いた画像はブラウザ内にとどまり、当方にはアップロードされません。
            </li>
            <li>
              <b>アカウント：</b>メールアドレス、表示名、ハッシュ化したパスワード（Googleでログインした場合はGoogleの名前・メールアドレス・プロフィール画像）、メール認証の状態、ログインセッション。
            </li>
            <li>
              <b>AI生成：</b>入力した説明と選択した項目、生成した画像、クレジット残高、生成履歴。
            </li>
            <li>
              <b>購入：</b>購入内容、金額、通貨、国、支払い状況。カード情報は決済パートナーの決済画面で入力され、当方のサーバーには届きません。
            </li>
            <li>
              <b>お問い合わせ：</b>サポートや著作権に関する依頼など、メールでお送りいただいた内容。
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. 利用目的',
        body: (
          <ul>
            <li>アカウントの運営、画像の生成、クレジット残高の管理、購入されたサービスの提供（お客様との契約の履行）。</li>
            <li>メール認証、パスワード再設定、領収書などのアカウント関連メールの送信（契約）。</li>
            <li>無料クレジット目的の複数アカウント作成、決済詐欺、有害なプロンプトなどの不正利用の防止と、サービスの安全確保（正当な利益）。</li>
            <li>どのページや機能が使われているかを把握し、改善するため（正当な利益、または法律で必要な場合は同意）。</li>
            <li>税務・会計記録の保管（法的義務）。</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. 情報を取り扱う事業者',
        body: (
          <>
            <p>個人データを販売することはなく、プロンプトや画像をAIモデルの学習に使うこともありません。データを共有するのは、サイト運営を支える以下の事業者だけです：</p>
            <ul>
              <li>ホスティング、CDN、ファイル保存（Cloudflare）——サイトと保存された画像。</li>
              <li>AI画像サービス——画像を作るためにプロンプトを受け取ります。メールアドレスや名前は受け取りません。</li>
              <li>Waffo——決済処理、不正チェック、領収書。</li>
              <li>メール配信サービス——認証、パスワード再設定、領収書のメール。</li>
              <li>Google——Googleログインを選んだ場合と、アクセス解析が有効な場合のみ。</li>
            </ul>
            <p>法律で求められた場合や、利用者とサービスの権利・安全を守るために情報を開示することがあります。一部の事業者はお住まいの国の外でデータを処理しており、各社の標準契約条項による保護措置に依拠しています。</p>
          </>
        ),
      },
      { id: 'cookies', h: '5. Cookie', body: <p>ログイン状態の維持、言語設定の保存、フォームの保護のために必須のCookieを使います。解析用Cookieはアクセス解析が有効な場合にのみ使用し、法律で必要な場合は同意をいただいてから使用します。Cookieはブラウザでブロック・削除できますが、必須Cookieがないとログインできません。</p> },
      {
        id: 'retention',
        h: '6. 保存期間',
        body: (
          <ul>
            <li>生成した画像：画像またはアカウントを削除するまで。</li>
            <li>アカウント情報：アカウントがある間。アカウント削除後30日以内に消去します。</li>
            <li>決済・注文記録：税務・会計の法律で定められた期間（通常最長7年）。</li>
            <li>サーバーログ：最長90日。</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. お客様の権利',
        body: (
          <p>
            お住まいの地域の法律に応じて、データの開示・訂正・エクスポート・削除の請求、処理への異議や制限の申し出、同意の撤回ができます。画像は生成画面から、アカウントは「設定 → セキュリティ」から削除できます。それ以外は <Mail /> までご連絡ください。30日以内にお返事します。お住まいの地域のデータ保護機関に苦情を申し立てることもできます。
          </p>
        ),
      },
      { id: 'security', h: '8. セキュリティ', body: <p>通信は暗号化（HTTPS）され、パスワードはハッシュ化して保存し、生成した画像はログインしたご本人のアカウントだけが開ける非公開ファイルです。完全に安全なシステムはありませんが、データ保護に努め、法律で必要な場合は情報漏えいをお知らせします。</p> },
      { id: 'children', h: '9. お子さまについて', body: <p>{site} は{minAge}歳未満のお子さま向けではありません。お子さまのデータを故意に収集することはありません。お子さまがアカウントを作成したと思われる場合はご連絡ください。削除します。</p> },
      { id: 'changes', h: '10. 改定', body: <p>本ポリシーを改定した場合は上部の日付を更新し、重要な変更はログイン中の利用者にお知らせします。</p> },
    ],
  },
  ko: {
    title: '개인정보 처리방침',
    description: `${site}가 수집하는 정보, 수집 목적, 처리하는 업체, 보관 기간, 삭제 방법을 안내합니다.`,
    lead: '프사는 계정 없이도 둘러보고 다운로드할 수 있어요. 계정, AI 생성, 결제 운영에 필요한 정보만 수집하며 절대 판매하지 않아요.',
    sections: [
      { id: 'who', h: '1. 운영자', body: <p>{site}({domain})는 {operator}가 운영하며, 이 방침에서 설명하는 개인정보의 관리자예요. 개인정보 관련 문의는 <Mail />로 보내 주세요.</p> },
      {
        id: 'collect',
        h: '2. 수집하는 정보',
        body: (
          <ul>
            <li>
              <b>계정이 없을 때:</b> 일반 서버 로그(IP 주소, 브라우저 종류, 요청한 페이지, 시간)와 분석 기능이 켜져 있다면 익명 사용 통계. 프사 테두리 도구나 투명 프사 도구에서 연 이미지는 브라우저 안에만 있고 저희에게
              업로드되지 않아요.
            </li>
            <li>
              <b>계정:</b> 이메일 주소, 표시 이름, 해시 처리된 비밀번호(Google로 로그인하면 Google 이름, 이메일, 프로필 사진), 이메일 인증 상태, 로그인 세션.
            </li>
            <li>
              <b>AI 생성:</b> 입력한 설명과 옵션, 생성된 이미지, 크레딧 잔액, 생성 기록.
            </li>
            <li>
              <b>구매:</b> 구매한 상품, 금액, 통화, 국가, 결제 상태. 카드 정보는 결제 파트너의 결제창에서 입력되며 저희 서버에 전달되지 않아요.
            </li>
            <li>
              <b>문의:</b> 고객 지원이나 저작권 요청 등 이메일로 보내 주신 내용.
            </li>
          </ul>
        ),
      },
      {
        id: 'use',
        h: '3. 이용 목적',
        body: (
          <ul>
            <li>계정 운영, 이미지 생성, 크레딧 잔액 관리, 구매한 서비스 제공(이용자와의 계약 이행).</li>
            <li>이메일 인증, 비밀번호 재설정, 영수증 등 계정 관련 메일 발송(계약).</li>
            <li>무료 크레딧을 노린 중복 계정, 결제 사기, 유해한 프롬프트 등 악용 방지와 서비스 보안 유지(정당한 이익).</li>
            <li>어떤 페이지와 기능이 쓰이는지 파악해 개선하기 위해(정당한 이익, 법이 요구하는 경우 동의).</li>
            <li>세무·회계 기록 보관(법적 의무).</li>
          </ul>
        ),
      },
      {
        id: 'share',
        h: '4. 정보를 처리하는 업체',
        body: (
          <>
            <p>개인정보를 판매하지 않으며, 프롬프트나 이미지를 AI 모델 학습에 사용하지 않아요. 사이트 운영을 돕는 아래 업체와만 정보를 공유해요:</p>
            <ul>
              <li>호스팅, CDN, 파일 저장(Cloudflare) — 사이트와 저장된 이미지.</li>
              <li>AI 이미지 제공 업체 — 이미지를 만들기 위해 프롬프트를 받으며, 이메일이나 이름은 받지 않아요.</li>
              <li>Waffo — 결제 처리, 사기 방지 검사, 영수증.</li>
              <li>이메일 발송 업체 — 인증, 비밀번호 재설정, 영수증 메일.</li>
              <li>Google — Google 로그인을 선택한 경우와 분석 기능이 켜진 경우에만.</li>
            </ul>
            <p>법에 따라 요구되거나 이용자와 서비스의 권리 및 안전을 보호하기 위해 정보를 공개할 수 있어요. 일부 업체는 이용자의 국가 밖에서 정보를 처리하며, 저희는 해당 업체의 표준 계약 조항에 따른 보호 조치에 의존해요.</p>
          </>
        ),
      },
      { id: 'cookies', h: '5. 쿠키', body: <p>로그인 유지, 언어 설정 저장, 양식 보호를 위해 필수 쿠키를 사용해요. 분석 쿠키는 분석 기능이 켜진 경우에만, 법이 요구하는 경우 동의를 받은 뒤 사용해요. 브라우저에서 쿠키를 차단하거나 삭제할 수 있지만, 필수 쿠키가 없으면 로그인할 수 없어요.</p> },
      {
        id: 'retention',
        h: '6. 보관 기간',
        body: (
          <ul>
            <li>생성한 이미지: 이미지나 계정을 삭제할 때까지.</li>
            <li>계정 정보: 계정이 있는 동안. 계정 삭제 후 30일 이내에 삭제해요.</li>
            <li>결제 및 주문 기록: 세무·회계 법령이 요구하는 기간(보통 최대 7년).</li>
            <li>서버 로그: 최대 90일.</li>
          </ul>
        ),
      },
      {
        id: 'rights',
        h: '7. 이용자의 권리',
        body: (
          <p>
            거주 지역의 법에 따라 내 정보의 열람, 정정, 내보내기, 삭제를 요청하고, 처리에 반대하거나 제한을 요청하고, 동의를 철회할 수 있어요. 이미지는 생성 화면에서, 계정은 「설정 → 보안」에서 삭제할 수 있고, 그 밖의 요청은{' '}
            <Mail />로 보내 주세요. 30일 이내에 답변드려요. 거주 지역의 개인정보 보호 기관에 민원을 제기할 수도 있어요.
          </p>
        ),
      },
      { id: 'security', h: '8. 보안', body: <p>연결은 암호화(HTTPS)되고, 비밀번호는 해시 처리해 저장하며, 생성된 이미지는 로그인한 본인 계정만 열 수 있는 비공개 파일이에요. 완벽하게 안전한 시스템은 없지만 정보를 보호하기 위해 노력하며, 법이 요구하는 경우 유출 사실을 알려 드려요.</p> },
      { id: 'children', h: '9. 아동', body: <p>{site}는 만 {minAge}세 미만 아동을 대상으로 하지 않아요. 아동의 정보를 고의로 수집하지 않으며, 아동이 계정을 만들었다고 생각되면 연락해 주세요. 삭제할게요.</p> },
      { id: 'changes', h: '10. 변경', body: <p>이 방침이 바뀌면 상단의 날짜를 업데이트하고, 중요한 변경은 로그인한 이용자에게 알려 드려요.</p> },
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
