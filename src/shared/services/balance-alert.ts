import 'server-only';

import {
  claimBalanceAlertDay,
  readBalanceAlertSettings,
} from '@/shared/models/balance-alert';
import {
  ApimartBalance,
  BalanceRequestError,
  readApimartApiKey,
  requestApimartBalance,
} from '@/shared/services/apimart-balance';
import { getEmailServiceWithConfigs } from '@/shared/services/email';

const failureReasons = {
  missing_key: '未配置 APIMart API Key',
  authentication: 'APIMart Key 无效或没有查询权限',
  rate_limit: 'APIMart 请求频率受限',
  provider: 'APIMart 服务返回错误',
  invalid_response: 'APIMart 返回的余额数据无效',
  network: '网络连接失败或查询超时',
  settings: '无法读取 APIMart 设置',
};

export async function sendDailyBalanceAlert(now = new Date()) {
  const settings = await readBalanceAlertSettings();
  const recipient = settings.apimart_balance_alert_email || '';
  if (!recipient) return { status: 'disabled' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))
    throw new Error('invalid_recipient');
  const rawThreshold = settings.apimart_balance_alert_threshold;
  const threshold = rawThreshold ? Number(rawThreshold) : 5;
  if (!Number.isFinite(threshold) || threshold < 0)
    throw new Error('invalid_threshold');

  let balance: ApimartBalance | undefined;
  let failure: keyof typeof failureReasons | undefined;
  try {
    balance = await requestApimartBalance(await readApimartApiKey());
  } catch (error) {
    failure = error instanceof BalanceRequestError ? error.code : 'settings';
  }
  if (balance && balance.usd >= threshold) return { status: 'healthy' };

  // The owner's daily limit follows the same Beijing day as the schedule.
  const day = new Date(now.getTime() + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  if (!(await claimBalanceAlertDay(day))) return { status: 'already_notified' };

  const text = balance
    ? [
        `APIMart 余额低于提醒阈值 $${threshold.toFixed(2)}。`,
        `当前余额：$${balance.usd.toFixed(4)}（约人民币 ¥${balance.cnyApprox.toFixed(2)}）。`,
        `按当前档位估算：基础 ${balance.estimates.basic} 张，标准 ${balance.estimates.standard} 张。`,
        '张数仅按 API 成本估算，实际计费以 APIMart 返回为准。',
      ]
    : [
        '无法查询 APIMart 余额。',
        `原因：${failureReasons[failure || 'settings']}。`,
        '当前余额未知，未将查询失败当作余额为 0。请检查后台 Key 和服务状态。',
      ];
  text.push(
    '充值或查看账户：https://apimart.ai',
    '同一北京时间日期最多发送一次提醒。'
  );
  const sent = await getEmailServiceWithConfigs(settings).sendEmail({
    to: recipient,
    subject: balance ? 'APIMart 余额不足提醒' : '无法查询 APIMart 余额',
    text: text.join('\n\n'),
  });
  if (!sent.success) throw new Error('email_failed');
  return { status: 'sent', kind: balance ? 'low_balance' : 'query_failed' };
}
