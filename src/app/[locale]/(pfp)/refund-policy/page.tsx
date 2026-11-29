import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { LEGAL } from '@/config/pfp-legal';
import { LegalPage, legalCopy, Mail, type LegalCopy } from '@/shared/pfp/LegalPage';
import { toolMetadata } from '@/shared/pfp/tool-meta';
import type { ToolLocale } from '@/shared/pfp/tool-copy';

type Props = { params: Promise<{ locale: string }> };
const PATH = '/refund-policy';
const D = LEGAL.refundDays;

const COPY: Record<ToolLocale, LegalCopy> = {
  en: {
    title: 'Refund Policy',
    description: `When ${LEGAL.site} refunds credit packs and the monthly plan, how failed generations are handled, and how to cancel.`,
    lead: `Failed generations are refunded automatically. Unused credit packs can be refunded within ${D} days, and the monthly plan can be cancelled anytime.`,
    sections: [
      { id: 'failed', h: '1. Failed generations', body: <p>If an AI generation fails or times out, the credit goes back to your balance automatically — you never pay for an image you did not get. You can see every generation in Settings → Credits.</p> },
      {
        id: 'packs',
        h: '2. One-time credit packs',
        body: (
          <ul>
            <li>Unused packs: a full refund within {D} days of purchase if no credits from the pack have been used.</li>
            <li>Partly used packs: within {D} days we refund the unused part, in proportion to the credits left.</li>
            <li>After {D} days, packs are not refundable, but credits stay valid for 12 months.</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. Monthly plan',
        body: (
          <ul>
            <li>Cancel any time in Settings → Billing. No further charges are made; you keep this month&apos;s credits until the period ends.</li>
            <li>First payment: a full refund within {D} days if you have used fewer than 10 of that month&apos;s credits.</li>
            <li>Renewals: if you forgot to cancel, contact us within 7 days of the renewal; if none of that month&apos;s credits have been used, we refund the renewal.</li>
            <li>We do not give partial refunds for the remaining days of a month after cancelling.</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. Technical problems', body: <p>If a paid image is clearly broken (for example blank, corrupted, or not the requested format), tell us and we will return the credit even if the generation finished. Disliking the artistic result of a valid image is not a technical problem, but we are happy to help you write a better prompt.</p> },
      {
        id: 'not',
        h: '5. Not refundable',
        body: (
          <ul>
            <li>Free trial credits.</li>
            <li>
              Credits used on content refused or removed for breaking our <Link href="/terms-of-service">Terms of Service</Link>, or accounts closed for abuse or fraud.
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. How to request a refund',
        body: (
          <p>
            Email <Mail /> from your account email with the order date and amount. We reply within 3 business days. Approved refunds go back to the original payment method through our payment partner Waffo and usually
            appear within 5–10 business days, depending on your bank. Refunded credits are removed from your balance. Your local consumer laws may give you further rights; this policy does not limit them.
          </p>
        ),
      },
    ],
  },
  pt: {
    title: 'Política de Reembolso',
    description: `Quando o ${LEGAL.site} reembolsa pacotes de créditos e o plano mensal, como as gerações com falha são tratadas e como cancelar.`,
    lead: `Gerações com falha são reembolsadas automaticamente. Pacotes de créditos não usados podem ser reembolsados em até ${D} dias, e o plano mensal pode ser cancelado a qualquer momento.`,
    sections: [
      { id: 'failed', h: '1. Gerações com falha', body: <p>Se uma geração com IA falhar ou exceder o tempo limite, o crédito volta automaticamente para o seu saldo — você nunca paga por uma imagem que não recebeu. Você pode ver todas as gerações em Configurações → Créditos.</p> },
      {
        id: 'packs',
        h: '2. Pacotes de créditos avulsos',
        body: (
          <ul>
            <li>Pacotes não usados: reembolso integral em até {D} dias após a compra, se nenhum crédito do pacote tiver sido usado.</li>
            <li>Pacotes parcialmente usados: em até {D} dias, reembolsamos a parte não usada, proporcionalmente aos créditos restantes.</li>
            <li>Após {D} dias, os pacotes não são reembolsáveis, mas os créditos continuam válidos por 12 meses.</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. Plano mensal',
        body: (
          <ul>
            <li>Cancele a qualquer momento em Configurações → Cobrança. Nenhuma nova cobrança é feita; você mantém os créditos deste mês até o fim do período.</li>
            <li>Primeiro pagamento: reembolso integral em até {D} dias se você tiver usado menos de 10 dos créditos daquele mês.</li>
            <li>Renovações: se você se esqueceu de cancelar, entre em contato conosco em até 7 dias após a renovação; se nenhum dos créditos daquele mês tiver sido usado, reembolsamos a renovação.</li>
            <li>Não oferecemos reembolsos parciais pelos dias restantes de um mês após o cancelamento.</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. Problemas técnicos', body: <p>Se uma imagem paga estiver claramente com defeito (por exemplo, em branco, corrompida ou fora do formato solicitado), avise-nos e devolveremos o crédito mesmo que a geração tenha sido concluída. Não gostar do resultado artístico de uma imagem válida não é um problema técnico, mas teremos prazer em ajudar você a escrever um prompt melhor.</p> },
      {
        id: 'not',
        h: '5. Não reembolsáveis',
        body: (
          <ul>
            <li>Créditos de boas-vindas gratuitos.</li>
            <li>
              Créditos usados em conteúdo recusado ou removido por violar nossos <Link href="/terms-of-service">Termos de Uso</Link>, ou contas encerradas por abuso ou fraude.
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. Como solicitar um reembolso',
        body: (
          <p>
            Envie um e-mail para <Mail /> a partir do e-mail da sua conta, informando a data e o valor do pedido. Respondemos em até 3 dias úteis. Os reembolsos aprovados voltam para a forma de pagamento original por meio do nosso parceiro de pagamento Waffo e normalmente
            aparecem em 5 a 10 dias úteis, dependendo do seu banco. Os créditos reembolsados são removidos do seu saldo. As leis de defesa do consumidor do seu país podem conceder a você direitos adicionais; esta política não os limita.
          </p>
        ),
      },
    ],
  },
  zh: {
    title: '退款政策',
    description: `${LEGAL.site} 什么情况下可以退款（积分包和月度会员）、生成失败怎么处理、怎么取消订阅。`,
    lead: `生成失败会自动退回积分。没用过的积分包 ${D} 天内可退款，月度会员随时可以取消。`,
    sections: [
      { id: 'failed', h: '1. 生成失败', body: <p>AI 生成失败或超时，积分会自动退回你的余额——没拿到的图不会扣钱。每一次生成记录都可以在「设置 → 积分」里查看。</p> },
      {
        id: 'packs',
        h: '2. 一次性积分包',
        body: (
          <ul>
            <li>未使用的积分包：购买后 {D} 天内、且积分包里的积分一点没用，可全额退款。</li>
            <li>部分使用的积分包：{D} 天内按剩余积分的比例退还未使用的部分。</li>
            <li>超过 {D} 天的积分包不能退款，但积分在 12 个月内仍然有效。</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. 月度会员',
        body: (
          <ul>
            <li>随时可在「设置 → 账单」取消。取消后不会再扣费，当月积分保留到本期结束。</li>
            <li>首次付款：{D} 天内、当月积分用了不到 10 积分，可全额退款。</li>
            <li>自动续费：如果忘了取消，请在续费后 7 天内联系我们；当月积分一点没用的，我们会退还这次续费。</li>
            <li>取消后，当月剩余天数不按比例退款。</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. 技术问题', body: <p>如果付费生成的图明显有问题（比如空白、损坏、不是你选的比例），告诉我们，即使生成已完成也会退回积分。对一张正常图片的画面效果不满意不属于技术问题，不过我们很乐意帮你把描述写得更好。</p> },
      {
        id: 'not',
        h: '5. 不予退款的情况',
        body: (
          <ul>
            <li>免费赠送的试用积分。</li>
            <li>
              因违反<Link href="/terms-of-service">服务条款</Link>而被拒绝或删除的内容所用的积分，以及因滥用或欺诈被关闭的账号。
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. 如何申请退款',
        body: (
          <p>
            用你的账号邮箱发邮件到 <Mail />，写明订单日期和金额。我们会在 3 个工作日内回复。批准的退款会通过支付合作方 Waffo 原路退回，通常 5–10 个工作日到账，具体看你的银行。退款后对应的积分会从余额中扣除。你所在地的消费者保护法律可能给你更多权利，本政策不会限制这些权利。
          </p>
        ),
      },
    ],
  },
  'zh-TW': {
    title: '退款政策',
    description: `${LEGAL.site} 在什麼情況下退款（點數包與月費方案）、生成失敗如何處理，以及如何取消訂閱。`,
    lead: `生成失敗會自動退回點數。未使用的點數包 ${D} 天內可退款，月費方案隨時可以取消。`,
    sections: [
      { id: 'failed', h: '1. 生成失敗', body: <p>AI 生成失敗或逾時，點數會自動退回你的餘額——沒拿到的圖不會扣錢。每一次生成紀錄都可以在「設定 → 點數」查看。</p> },
      {
        id: 'packs',
        h: '2. 一次性點數包',
        body: (
          <ul>
            <li>未使用的點數包：購買後 {D} 天內、且點數包內的點數完全沒用，可全額退款。</li>
            <li>部分使用的點數包：{D} 天內依剩餘點數比例退還未使用的部分。</li>
            <li>超過 {D} 天的點數包不能退款，但點數在 12 個月內仍然有效。</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. 月費方案',
        body: (
          <ul>
            <li>隨時可在「設定 → 帳單」取消。取消後不會再扣款，當月點數保留到本期結束。</li>
            <li>首次付款：{D} 天內、當月點數用了不到 10 點，可全額退款。</li>
            <li>自動續訂：如果忘了取消，請在續訂後 7 天內聯絡我們；當月點數完全沒用的話，我們會退還這次續訂費用。</li>
            <li>取消後，當月剩餘天數不按比例退款。</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. 技術問題', body: <p>如果付費生成的圖明顯有問題（例如空白、損壞、不是你選的比例），告訴我們，即使生成已完成也會退回點數。對一張正常圖片的畫面效果不滿意不屬於技術問題，但我們很樂意幫你把描述寫得更好。</p> },
      {
        id: 'not',
        h: '5. 不予退款的情況',
        body: (
          <ul>
            <li>免費贈送的試用點數。</li>
            <li>
              因違反<Link href="/terms-of-service">服務條款</Link>而被拒絕或移除的內容所使用的點數，以及因濫用或詐欺遭關閉的帳號。
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. 如何申請退款',
        body: (
          <p>
            請用帳號信箱寄信到 <Mail />，註明訂單日期和金額。我們會在 3 個工作天內回覆。核准的退款會透過金流合作夥伴 Waffo 退回原付款方式，通常 5–10 個工作天入帳，依你的銀行而定。退款後對應點數會從餘額扣除。你所在地的消費者保護法規可能給你更多權利，本政策不會限制這些權利。
          </p>
        ),
      },
    ],
  },
  ja: {
    title: '返金ポリシー',
    description: `${LEGAL.site} のクレジットパックと月額プランの返金条件、生成失敗時の扱い、解約方法について。`,
    lead: `生成に失敗したクレジットは自動で返却されます。未使用のクレジットパックは${D}日以内なら返金でき、月額プランはいつでも解約できます。`,
    sections: [
      { id: 'failed', h: '1. 生成の失敗', body: <p>AI生成が失敗またはタイムアウトした場合、クレジットは自動で残高に戻ります。受け取れなかった画像に料金はかかりません。すべての生成履歴は「設定 → クレジット」で確認できます。</p> },
      {
        id: 'packs',
        h: '2. 買い切りクレジットパック',
        body: (
          <ul>
            <li>未使用のパック：購入から{D}日以内で、そのパックのクレジットを1つも使っていなければ全額返金します。</li>
            <li>一部使用したパック：{D}日以内であれば、残りのクレジットの割合に応じて未使用分を返金します。</li>
            <li>{D}日を過ぎたパックは返金できませんが、クレジットは12か月間有効です。</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. 月額プラン',
        body: (
          <ul>
            <li>「設定 → お支払い」からいつでも解約できます。以後の請求は発生せず、今月のクレジットは期間終了まで使えます。</li>
            <li>初回のお支払い：{D}日以内で、その月のクレジットの使用が10未満なら全額返金します。</li>
            <li>自動更新：解約し忘れた場合は更新から7日以内にご連絡ください。その月のクレジットを1つも使っていなければ更新分を返金します。</li>
            <li>解約後、月の残り日数分の日割り返金は行いません。</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. 技術的な問題', body: <p>有料で生成した画像が明らかに壊れている場合（真っ白、破損している、指定した比率でないなど）はお知らせください。生成が完了していてもクレジットを返却します。正常な画像の仕上がりが好みに合わないことは技術的な問題にはあたりませんが、より良いプロンプトづくりはお手伝いします。</p> },
      {
        id: 'not',
        h: '5. 返金の対象外',
        body: (
          <ul>
            <li>無料でお渡ししたお試しクレジット。</li>
            <li>
              <Link href="/terms-of-service">利用規約</Link>違反により拒否・削除されたコンテンツに使われたクレジット、および不正利用や詐欺で停止されたアカウント。
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. 返金の申請方法',
        body: (
          <p>
            アカウントのメールアドレスから <Mail /> 宛てに、注文日と金額を書いてお送りください。3営業日以内に返信します。承認された返金は決済パートナーのWaffoを通じて元のお支払い方法に戻り、銀行にもよりますが通常5〜10営業日で反映されます。返金したクレジットは残高から差し引かれます。お住まいの地域の消費者保護法による権利がある場合、本ポリシーはそれを制限しません。
          </p>
        ),
      },
    ],
  },
  ko: {
    title: '환불 정책',
    description: `${LEGAL.site}의 크레딧 팩과 월 구독 환불 조건, 생성 실패 처리, 구독 해지 방법을 안내합니다.`,
    lead: `생성에 실패하면 크레딧이 자동으로 환불돼요. 사용하지 않은 크레딧 팩은 ${D}일 이내 환불할 수 있고, 월 구독은 언제든 해지할 수 있어요.`,
    sections: [
      { id: 'failed', h: '1. 생성 실패', body: <p>AI 생성이 실패하거나 시간이 초과되면 크레딧이 자동으로 잔액에 돌아와요. 받지 못한 이미지에는 비용이 들지 않아요. 모든 생성 기록은 「설정 → 크레딧」에서 확인할 수 있어요.</p> },
      {
        id: 'packs',
        h: '2. 1회 구매 크레딧 팩',
        body: (
          <ul>
            <li>사용하지 않은 팩: 구매 후 {D}일 이내이고 해당 팩의 크레딧을 하나도 쓰지 않았다면 전액 환불해요.</li>
            <li>일부 사용한 팩: {D}일 이내라면 남은 크레딧 비율만큼 사용하지 않은 부분을 환불해요.</li>
            <li>{D}일이 지난 팩은 환불되지 않지만, 크레딧은 12개월 동안 유효해요.</li>
          </ul>
        ),
      },
      {
        id: 'monthly',
        h: '3. 월 구독',
        body: (
          <ul>
            <li>「설정 → 결제」에서 언제든 해지할 수 있어요. 이후 결제는 되지 않으며, 이번 달 크레딧은 기간이 끝날 때까지 쓸 수 있어요.</li>
            <li>첫 결제: {D}일 이내이고 그달 크레딧을 10개 미만으로 사용했다면 전액 환불해요.</li>
            <li>자동 갱신: 해지를 잊었다면 갱신 후 7일 이내에 연락해 주세요. 그달 크레딧을 하나도 쓰지 않았다면 갱신 금액을 환불해요.</li>
            <li>해지 후 남은 날짜에 대한 일할 환불은 하지 않아요.</li>
          </ul>
        ),
      },
      { id: 'quality', h: '4. 기술적인 문제', body: <p>유료로 생성한 이미지가 명백히 잘못된 경우(예: 빈 화면, 파일 손상, 선택한 비율이 아님) 알려 주시면 생성이 완료되었더라도 크레딧을 돌려드려요. 정상적인 이미지의 그림 결과가 마음에 들지 않는 것은 기술적인 문제가 아니지만, 더 좋은 프롬프트를 쓰도록 기꺼이 도와드릴게요.</p> },
      {
        id: 'not',
        h: '5. 환불되지 않는 경우',
        body: (
          <ul>
            <li>무료로 제공된 체험 크레딧.</li>
            <li>
              <Link href="/terms-of-service">이용약관</Link> 위반으로 거부되거나 삭제된 콘텐츠에 사용된 크레딧, 그리고 남용이나 사기로 정지된 계정.
            </li>
          </ul>
        ),
      },
      {
        id: 'how',
        h: '6. 환불 신청 방법',
        body: (
          <p>
            계정 이메일로 <Mail />에 주문 날짜와 금액을 적어 보내 주세요. 영업일 기준 3일 이내에 답변드려요. 승인된 환불은 결제 파트너 Waffo를 통해 원래 결제 수단으로 돌아가며, 은행에 따라 보통 영업일 기준 5~10일 안에
            반영돼요. 환불된 크레딧은 잔액에서 차감돼요. 거주 지역의 소비자 보호법이 더 많은 권리를 보장한다면 이 정책은 그 권리를 제한하지 않아요.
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
