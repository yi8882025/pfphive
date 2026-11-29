import { passwordResetReady } from './password-reset';

// Public password registration needs both a verified-email flow and a sender.
export function emailRegistrationReady(configs: Record<string, string>) {
  return configs.email_verification_enabled === 'true' && passwordResetReady(configs);
}
