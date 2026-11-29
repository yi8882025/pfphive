/** Trial records use the viewer's language; other ledger descriptions stay intact. */
export function creditDescription(
  record: { transactionScene: string | null; description: string | null },
  trialLabel: string,
  refundLabel?: string
) {
  if (['refund_clawback', 'refund'].includes(record.transactionScene || ''))
    return refundLabel || record.description;
  return record.transactionScene === 'trial' ? trialLabel : record.description;
}
