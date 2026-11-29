import bundleAnalyzer from '@next/bundle-analyzer';
import { createMDX } from 'fumadocs-mdx/next';
import createNextIntlPlugin from 'next-intl/plugin';

const withMDX = createMDX();

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/core/i18n/request.ts',
});

// Every canonical, hreflang, sitemap entry and payment return url is built
// from NEXT_PUBLIC_APP_URL, and NEXT_PUBLIC_ values are fixed at build time.
// Stop a production build that would point search engines at a preview or
// placeholder address instead of the real domain.
function checkAppUrl() {
  if (process.env.VERCEL_ENV !== 'production') return;
  const value = process.env.NEXT_PUBLIC_APP_URL || '';
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`NEXT_PUBLIC_APP_URL is not a valid url: "${value}"`);
  }
  const problems = [];
  if (url.protocol !== 'https:') problems.push('use https');
  if (url.username || url.password) problems.push('remove the user name');
  if (url.pathname !== '/' || url.search || url.hash) {
    problems.push('use the bare domain, without a path, query or hash');
  }
  if (url.hostname === 'localhost' || url.hostname.endsWith('.vercel.app')) {
    problems.push('use the production domain, not a preview address');
  }
  if (problems.length) {
    throw new Error(
      `NEXT_PUBLIC_APP_URL "${value}": ${problems.join('; ')}. Fix it in Vercel > Settings > Environment Variables, then redeploy.`
    );
  }
}
checkAppUrl();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep production builds from overwriting the running local preview's chunks.
  distDir: process.env.NEXT_DIST_DIR || (process.env.NODE_ENV === 'development' ? '.next-local' : '.next'),
  outputFileTracingExcludes: { '/*': ['./work/**/*'] },
  output: process.env.VERCEL ? undefined : 'standalone',
  reactStrictMode: false,
  // Embedded browsers and extension bridges can wrap eval; keep module scope intact.
  webpack(config, { dev }) {
    if (dev) {
      config.devtool = false;
      config.plugins = config.plugins.filter(plugin => plugin?.constructor?.name !== 'EvalSourceMapDevToolPlugin');
    }
    return config;
  },
  poweredByHeader: false,
  // Send <title>, description, canonical and hreflang in the initial <head>
  // to every client. Next 16 otherwise streams metadata into <body> for any
  // user agent not on its "limited bots" list, and Googlebot is not on it:
  // its raw HTML had canonical and hreflang at the end of <body>, where
  // Google ignores rel=canonical. Metadata here is cheap to compute.
  htmlLimitedBots: /.*/,
  pageExtensions: ['ts', 'tsx', 'js', 'jsx', 'md', 'mdx'],
  images: {
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    qualities: [60, 70, 75],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
      },
    ],
  },
  async redirects() {
    return [];
  },
  async headers() {
    return [
      {
        source: '/imgs/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Allow OAuth popups to retain window.opener after cross-origin navigation
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
  turbopack: {
    resolveAlias: {
      // fs: {
      //   browser: './empty.ts', // We recommend to fix code imports before using this method
      // },
    },
  },
  experimental: {
    turbopackFileSystemCacheForDev: true,
    // Disable mdxRs for Vercel deployment compatibility with fumadocs-mdx
    ...(process.env.VERCEL ? {} : { mdxRs: true }),
  },
  reactCompiler: true,
};

export default withBundleAnalyzer(withNextIntl(withMDX(nextConfig)));
