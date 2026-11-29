// Sanitized from the 2026-10-05 live merchant sandbox observations.
// Real timing, period numbers, date truncation and money are preserved; identities
// are replaced. Test signatures use generated fixture keys, never provider keys.
export const observedWaffoRenewal = {
  initial: {
    paidAt: '2026-10-05T17:28:21.645Z',
    start: '2026-10-05T17:28:20.000Z',
    end: '2026-11-05T17:28:20.000Z',
    paymentEventAt: '2026-10-05T17:28:23.285Z',
    periodEventAt: '2026-10-05T17:28:24.032Z',
    periodNumber: 1,
  },
  renewal: {
    paidAt: '2026-10-05T17:35:21.165Z',
    start: '2026-11-05T17:28:20.000Z',
    end: '2026-11-05T17:35:18.000Z',
    updatedAt: '2026-10-05T17:35:22.038Z',
    paymentEventAt: '2026-10-05T17:35:22.150Z',
    periodEventAt: '2026-10-05T17:35:23.675Z',
    periodNumber: 2,
  },
  amount: {
    subtotal: '9.99',
    taxAmount: '0.00',
    total: '9.99',
    currency: 'USD',
  },
};
