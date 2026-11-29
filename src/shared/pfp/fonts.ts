import { Inter, Unbounded } from 'next/font/google';

export const phDisplay = Unbounded({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-ph-display',
  display: 'swap',
});

export const phBody = Inter({
  subsets: ['latin'],
  variable: '--font-ph-body',
  display: 'swap',
});
