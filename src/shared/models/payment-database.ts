import { envConfigs } from '@/config';
export function assertAtomicPaymentDatabase() {
  // D1's compatibility wrapper executes transaction callbacks without a transaction;
  // MySQL's returning shim reports a match even when UPDATE matched zero rows.
  if (
    !['sqlite', 'turso', 'postgresql'].includes(envConfigs.database_provider)
  ) {
    throw new Error(
      'Payments require a transactional SQLite/Turso or PostgreSQL database'
    );
  }
}
