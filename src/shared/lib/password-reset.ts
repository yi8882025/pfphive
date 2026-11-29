import { localMailEnabled } from './local-mail-enabled';

export function passwordResetReady(configs: Record<string, string>) {
  const resendConfigured = Boolean(
    configs.resend_api_key?.trim() && configs.resend_sender_email?.trim()
  );
  return (
    configs.email_auth_enabled === 'true' &&
    (resendConfigured || localMailEnabled())
  );
}
export const resetRequestPaths = [
  '/request-password-reset',
  '/forget-password',
];
