import { setRequestLocale } from 'next-intl/server';

import { LEGAL } from '@/config/pfp-legal';
import { LegalPage, legalCopy, Mail, type LegalCopy } from '@/shared/pfp/LegalPage';
import { toolMetadata } from '@/shared/pfp/tool-meta';
import type { ToolLocale } from '@/shared/pfp/tool-copy';

type Props = { params: Promise<{ locale: string }> };
const PATH = '/dmca';

const COPY: Record<ToolLocale, LegalCopy> = {
  en: {
    title: 'DMCA & Copyright',
    description: `How to report an image on ${LEGAL.site} that uses your artwork, character or likeness, and how to send a counter-notice.`,
    lead: 'Think an image on PFPHive uses your artwork, character or face? Tell us and we will take it down.',
    sections: [
      {
        id: 'policy',
        h: '1. Our policy',
        body: (
          <p>
            Gallery images on {LEGAL.site} are original AI-assisted artwork reviewed by our team before publishing. We do not knowingly publish fan art of copyrighted characters, brand logos or real people. If something
            slipped through, we want to know and will remove it quickly.
          </p>
        ),
      },
      {
        id: 'notice',
        h: '2. Sending a takedown notice',
        body: (
          <>
            <p>
              Email <Mail /> with the subject &quot;DMCA notice&quot; and include:
            </p>
            <ul>
              <li>your name, postal address, phone number and email;</li>
              <li>the work you own (or the person whose likeness is used) and where it can be seen;</li>
              <li>the exact {LEGAL.site} URL(s) of the image or page;</li>
              <li>a statement that you believe in good faith the use is not authorised by the owner, its agent or the law;</li>
              <li>a statement, under penalty of perjury, that the notice is accurate and you are the owner or authorised to act for the owner;</li>
              <li>your physical or electronic signature.</li>
            </ul>
            <p>We usually remove or disable the reported image within 2 business days of a complete notice. Knowingly false notices can make you liable for damages.</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. Counter-notice',
        body: (
          <p>
            If content you created was removed and you believe that was a mistake, send a counter-notice to <Mail /> with your contact details, the removed URL, a statement under penalty of perjury that it was removed by
            mistake or misidentification, your consent to the jurisdiction of the courts where you live (or where we are based if you live outside the United States), and your signature. We may restore the content
            10–14 business days later unless the original complainant tells us they have started legal action.
          </p>
        ),
      },
      { id: 'repeat', h: '4. Repeat infringers', body: <p>Accounts that repeatedly use the AI generator to infringe other people&apos;s rights will be closed.</p> },
      {
        id: 'other',
        h: '5. Other reports',
        body: (
          <p>
            To report an image for another reason — it shows a real person, it is offensive, or it is in the wrong category — email <Mail /> with the page URL. You do not need a formal notice for these.
          </p>
        ),
      },
    ],
  },
  pt: {
    title: 'DMCA e Direitos Autorais',
    description: `Como denunciar uma imagem no ${LEGAL.site} que usa sua obra, seu personagem ou sua imagem pessoal, e como enviar uma contranotificação.`,
    lead: 'Acha que uma imagem no PFPHive usa sua obra, seu personagem ou seu rosto? Avise-nos e nós a removeremos.',
    sections: [
      {
        id: 'policy',
        h: '1. Nossa política',
        body: (
          <p>
            As imagens da galeria do {LEGAL.site} são artes originais feitas com auxílio de IA e revisadas pela nossa equipe antes da publicação. Não publicamos intencionalmente fan art de personagens protegidos por direitos autorais, logotipos de marcas ou pessoas reais. Se algo
            passou despercebido, queremos saber e vamos removê-lo rapidamente.
          </p>
        ),
      },
      {
        id: 'notice',
        h: '2. Como enviar uma notificação de remoção',
        body: (
          <>
            <p>
              Envie um e-mail para <Mail /> com o assunto &quot;DMCA notice&quot; e inclua:
            </p>
            <ul>
              <li>seu nome, endereço postal, telefone e e-mail;</li>
              <li>a obra de sua titularidade (ou a pessoa cuja imagem pessoal está sendo usada) e onde ela pode ser vista;</li>
              <li>a(s) URL(s) exata(s) da imagem ou da página no {LEGAL.site};</li>
              <li>uma declaração de que você acredita de boa-fé que o uso não foi autorizado pelo titular, por seu representante ou pela lei;</li>
              <li>uma declaração, sob pena de perjúrio, de que a notificação é precisa e de que você é o titular ou está autorizado a agir em nome dele;</li>
              <li>sua assinatura física ou eletrônica.</li>
            </ul>
            <p>Normalmente removemos ou desativamos a imagem denunciada em até 2 dias úteis após recebermos uma notificação completa. Notificações sabidamente falsas podem torná-lo responsável por perdas e danos.</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. Contranotificação',
        body: (
          <p>
            Se um conteúdo criado por você foi removido e você acredita que isso foi um erro, envie uma contranotificação para <Mail /> com seus dados de contato, a URL removida, uma declaração sob pena de perjúrio de que ele foi removido por
            erro ou identificação equivocada, seu consentimento com a jurisdição dos tribunais do local onde você mora (ou de onde estamos sediados, se você mora fora dos Estados Unidos) e sua assinatura. Podemos restaurar o conteúdo
            10 a 14 dias úteis depois, a menos que o denunciante original nos informe que iniciou uma ação judicial.
          </p>
        ),
      },
      { id: 'repeat', h: '4. Infratores reincidentes', body: <p>Contas que usarem repetidamente o gerador com IA para violar direitos de outras pessoas serão encerradas.</p> },
      {
        id: 'other',
        h: '5. Outras denúncias',
        body: (
          <p>
            Para denunciar uma imagem por outro motivo — ela mostra uma pessoa real, é ofensiva ou está na categoria errada — envie um e-mail para <Mail /> com a URL da página. Para esses casos, você não precisa de uma notificação formal.
          </p>
        ),
      },
    ],
  },
  zh: {
    title: '版权与 DMCA',
    description: `如果 ${LEGAL.site} 上的图片使用了你的作品、角色或肖像，如何投诉，以及如何提交反通知。`,
    lead: '觉得 PFPHive 上的某张图用了你的作品、角色或你的脸？告诉我们，我们会下架。',
    sections: [
      { id: 'policy', h: '1. 我们的原则', body: <p>{LEGAL.site} 图库里的图片都是借助 AI 创作、上线前经过团队审核的原创作品。我们不会明知故犯地发布受版权保护角色的同人图、品牌标志或真人照片。如果有漏网的，我们希望知道，并会尽快删除。</p> },
      {
        id: 'notice',
        h: '2. 提交下架通知',
        body: (
          <>
            <p>
              发邮件到 <Mail />，标题写「DMCA notice」，并附上：
            </p>
            <ul>
              <li>你的姓名、邮寄地址、电话和邮箱；</li>
              <li>你拥有的作品（或被使用肖像的本人），以及在哪里可以看到它；</li>
              <li>{LEGAL.site} 上相关图片或页面的准确网址；</li>
              <li>一份声明：你善意地认为该使用未经权利人、其代理人或法律授权；</li>
              <li>一份声明：在作伪证须承担责任的前提下，保证通知内容准确，且你是权利人或有权代表权利人；</li>
              <li>你的手写签名或电子签名。</li>
            </ul>
            <p>收到完整的通知后，我们通常在 2 个工作日内删除或屏蔽相关图片。明知虚假的通知可能需要承担赔偿责任。</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. 反通知',
        body: (
          <p>
            如果你创作的内容被删除，而你认为是误删，可以发反通知到 <Mail />，内容包括：你的联系方式、被删除内容的网址、一份在作伪证须承担责任前提下的声明（说明该内容是因错误或误认而被删除）、你同意接受你所在地法院的管辖（如果你住在美国以外，则为我们所在地法院），以及你的签名。除非原投诉人告知我们已经提起诉讼，我们可能在 10–14 个工作日后恢复该内容。
          </p>
        ),
      },
      { id: 'repeat', h: '4. 反复侵权', body: <p>反复利用 AI 生成器侵犯他人权利的账号将被关闭。</p> },
      { id: 'other', h: '5. 其他举报', body: <p>如果因为其他原因举报图片——比如画的是真人、内容冒犯，或者分类错误——发邮件到 <Mail /> 并附上页面网址即可，不需要正式通知。</p> },
    ],
  },
  'zh-TW': {
    title: '著作權與 DMCA',
    description: `如果 ${LEGAL.site} 上的圖片使用了你的作品、角色或肖像，如何檢舉，以及如何提出反通知。`,
    lead: '覺得 PFPHive 上的某張圖用了你的作品、角色或你的臉？告訴我們，我們會下架。',
    sections: [
      { id: 'policy', h: '1. 我們的原則', body: <p>{LEGAL.site} 圖庫裡的圖片都是借助 AI 創作、上架前經團隊審核的原創作品。我們不會明知而發布受著作權保護角色的同人圖、品牌標誌或真人照片。如果有漏網之魚，我們希望知道，並會盡快移除。</p> },
      {
        id: 'notice',
        h: '2. 提出下架通知',
        body: (
          <>
            <p>
              寄信到 <Mail />，主旨寫「DMCA notice」，並附上：
            </p>
            <ul>
              <li>你的姓名、郵寄地址、電話和電子信箱；</li>
              <li>你擁有的作品（或被使用肖像的本人），以及可以在哪裡看到它；</li>
              <li>{LEGAL.site} 上相關圖片或頁面的確切網址；</li>
              <li>一份聲明：你善意相信該使用未經權利人、其代理人或法律授權；</li>
              <li>一份聲明：在偽證須負責的前提下，保證通知內容正確，且你是權利人或有權代表權利人；</li>
              <li>你的親筆簽名或電子簽名。</li>
            </ul>
            <p>收到完整通知後，我們通常會在 2 個工作天內移除或停用相關圖片。明知不實的通知可能須負損害賠償責任。</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. 反通知',
        body: (
          <p>
            如果你創作的內容被移除，而你認為是誤刪，可以寄反通知到 <Mail />，內容包括：你的聯絡方式、被移除內容的網址、一份在偽證須負責前提下的聲明（說明內容是因錯誤或誤認而被移除）、你同意接受你所在地法院的管轄（如果你住在美國以外，則為我們所在地的法院），以及你的簽名。除非原檢舉人告知我們已提起訴訟，我們可能在 10–14 個工作天後恢復該內容。
          </p>
        ),
      },
      { id: 'repeat', h: '4. 重複侵權', body: <p>反覆利用 AI 產生器侵害他人權利的帳號將被關閉。</p> },
      { id: 'other', h: '5. 其他檢舉', body: <p>如果因為其他原因檢舉圖片——例如畫的是真人、內容冒犯，或分類錯誤——寄信到 <Mail /> 並附上頁面網址即可，不需要正式通知。</p> },
    ],
  },
  ja: {
    title: '著作権・DMCA',
    description: `${LEGAL.site} の画像があなたの作品・キャラクター・肖像を使っている場合の申し立て方法と、異議申し立ての方法。`,
    lead: 'PFPHiveの画像があなたの作品やキャラクター、顔を使っていると思ったら、お知らせください。削除します。',
    sections: [
      { id: 'policy', h: '1. 基本方針', body: <p>{LEGAL.site} のギャラリー画像は、AIを活用して制作し、公開前にチームが確認したオリジナル作品です。著作権のあるキャラクターのファンアート、ブランドロゴ、実在の人物を故意に掲載することはありません。見落としがあればぜひ教えてください。速やかに削除します。</p> },
      {
        id: 'notice',
        h: '2. 削除通知の送り方',
        body: (
          <>
            <p>
              件名を「DMCA notice」として <Mail /> 宛てに、次の内容を記載してお送りください：
            </p>
            <ul>
              <li>氏名、住所、電話番号、メールアドレス；</li>
              <li>あなたが権利を持つ作品（または肖像を使われた本人）と、それを確認できる場所；</li>
              <li>該当する画像またはページの {LEGAL.site} 上の正確なURL；</li>
              <li>その利用が権利者・代理人・法律によって許可されていないと誠実に信じている旨の記述；</li>
              <li>偽証罪の制裁を前提として、通知内容が正確であり、あなたが権利者または権利者の代理権を持つ者である旨の記述；</li>
              <li>署名（手書きまたは電子署名）。</li>
            </ul>
            <p>不備のない通知を受け取ってから、通常2営業日以内に該当画像を削除または非表示にします。故意に虚偽の通知を行った場合、損害賠償責任を負うことがあります。</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. 異議申し立て（カウンター通知）',
        body: (
          <p>
            あなたが作成したコンテンツが誤って削除されたと考える場合は、<Mail /> 宛てにカウンター通知をお送りください。連絡先、削除されたURL、誤りまたは誤認により削除された旨の偽証罪の制裁を前提とした記述、お住まいの地域の裁判所（米国外にお住まいの場合は当方所在地の裁判所）の管轄に同意する旨、署名を記載してください。元の申立人から訴訟を起こした旨の連絡がない限り、10〜14営業日後にコンテンツを復元することがあります。
          </p>
        ),
      },
      { id: 'repeat', h: '4. 繰り返しの侵害', body: <p>AI生成を使って他人の権利を繰り返し侵害するアカウントは停止します。</p> },
      { id: 'other', h: '5. その他の報告', body: <p>実在の人物が描かれている、不快な内容である、カテゴリが間違っているなど、別の理由で画像を報告したい場合は、ページのURLを添えて <Mail /> までご連絡ください。正式な通知は不要です。</p> },
    ],
  },
  ko: {
    title: '저작권 및 DMCA',
    description: `${LEGAL.site}의 이미지가 내 작품, 캐릭터, 초상을 사용한 경우 신고하는 방법과 이의 제기 방법.`,
    lead: 'PFPHive의 이미지가 내 작품이나 캐릭터, 얼굴을 사용한 것 같나요? 알려 주시면 내려요.',
    sections: [
      { id: 'policy', h: '1. 기본 원칙', body: <p>{LEGAL.site} 갤러리의 이미지는 AI를 활용해 만들고 공개 전에 팀이 검수한 오리지널 작품이에요. 저작권이 있는 캐릭터의 팬아트, 브랜드 로고, 실존 인물을 알면서 게시하지 않아요. 놓친 것이 있다면 알려 주세요. 빠르게 삭제할게요.</p> },
      {
        id: 'notice',
        h: '2. 삭제 요청 보내기',
        body: (
          <>
            <p>
              제목을 「DMCA notice」로 하여 <Mail />로 다음 내용을 보내 주세요:
            </p>
            <ul>
              <li>이름, 우편 주소, 전화번호, 이메일;</li>
              <li>권리를 가진 작품(또는 초상이 사용된 본인)과 그것을 확인할 수 있는 곳;</li>
              <li>해당 이미지나 페이지의 정확한 {LEGAL.site} URL;</li>
              <li>해당 사용이 권리자, 대리인 또는 법률에 의해 허락되지 않았다고 선의로 믿는다는 진술;</li>
              <li>위증 시 처벌을 감수하고, 통지 내용이 정확하며 본인이 권리자이거나 권리자를 대리할 권한이 있다는 진술;</li>
              <li>서명(자필 또는 전자 서명).</li>
            </ul>
            <p>완전한 통지를 받으면 보통 영업일 기준 2일 이내에 해당 이미지를 삭제하거나 비공개 처리해요. 고의로 허위 통지를 하면 손해배상 책임을 질 수 있어요.</p>
          </>
        ),
      },
      {
        id: 'counter',
        h: '3. 이의 제기',
        body: (
          <p>
            내가 만든 콘텐츠가 실수로 삭제되었다고 생각되면 <Mail />로 이의 제기를 보내 주세요. 연락처, 삭제된 URL, 착오나 오인으로 삭제되었다는 위증 처벌을 전제로 한 진술, 거주지 법원(미국 외 거주자는 저희 소재지
            법원)의 관할에 동의한다는 내용, 그리고 서명을 포함해야 해요. 원 신고자가 소송을 제기했다고 알려 오지 않는 한, 영업일 기준 10~14일 후 콘텐츠를 복원할 수 있어요.
          </p>
        ),
      },
      { id: 'repeat', h: '4. 반복 침해', body: <p>AI 생성기를 이용해 다른 사람의 권리를 반복해서 침해하는 계정은 정지돼요.</p> },
      { id: 'other', h: '5. 기타 신고', body: <p>실존 인물이 그려져 있거나, 불쾌한 내용이거나, 카테고리가 잘못된 경우 등 다른 이유로 이미지를 신고하려면 페이지 URL과 함께 <Mail />로 알려 주세요. 정식 통지는 필요 없어요.</p> },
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
