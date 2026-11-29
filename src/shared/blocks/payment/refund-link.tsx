import { Link } from '@/core/i18n/navigation';
import { automaticRefundProviders } from '@/shared/models/refund';

export function RefundLink({
  orderNo,
  provider,
  label,
  manualLabel,
}: {
  orderNo: string;
  provider: string;
  label: string;
  manualLabel: string;
}) {
  return (
    <Link
      className="btn btn-quiet min-h-11 whitespace-nowrap"
      href={`/admin/payments/${encodeURIComponent(orderNo)}/refund`}
    >
      {automaticRefundProviders.includes(provider) ? label : manualLabel}
    </Link>
  );
}
