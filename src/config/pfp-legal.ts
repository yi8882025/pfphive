/**
 * Facts shared by the PFPHive legal pages (about, privacy, terms, refunds, DMCA).
 * Set LEGAL_OPERATOR (person or company name) and SUPPORT_EMAIL in production.
 */
export const LEGAL = {
  site: 'PFPHive',
  domain: 'pfphive.com',
  operator: process.env.LEGAL_OPERATOR || 'PFPHive',
  email: process.env.SUPPORT_EMAIL || 'support@pfphive.com',
  updated: 'November 24, 2026',
  minAge: 13,
  refundDays: 14,
};

export const LEGAL_PAGES = [
  { path: '/about', label: 'About' },
  { path: '/terms-of-service', label: 'Terms of Service' },
  { path: '/privacy-policy', label: 'Privacy Policy' },
  { path: '/refund-policy', label: 'Refund Policy' },
  { path: '/dmca', label: 'DMCA & Copyright' },
];
