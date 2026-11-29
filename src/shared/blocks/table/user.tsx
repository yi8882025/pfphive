import { Link } from '@/core/i18n/navigation';
import { cn } from '@/shared/lib/utils';
import { User as UserType } from '@/shared/models/user';

export function User({
  value,
  placeholder,
  className,
}: {
  value: UserType;
  placeholder?: string;
  metadata?: Record<string, any>;
  className?: string;
}) {
  if (!value)
    return placeholder ? <div className={className}>{placeholder}</div> : null;
  return (
    <Link
      href={`/admin/users/${encodeURIComponent(value.id)}`}
      className={cn('link-u flex min-w-0 flex-col break-all', className)}
    >
      <span>{value.name}</span>
      <span className="text-sm">{value.email}</span>
    </Link>
  );
}
