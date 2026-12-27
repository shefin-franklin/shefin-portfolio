import path from 'node:path';
import { apiOrigin } from './src/lib/api-origin.ts';
import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs/config';

// Define the base Next.js configuration
const baseConfig: NextConfig = {
  // Trace shared contracts and root dependencies into standalone builds.
  outputFileTracingRoot: path.resolve(__dirname, '..'),
  turbopack: { root: path.resolve(__dirname, '..') },
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  async headers() {
    // Scanned content is user-supplied. Keep it out of search, shared caches and referrers.
    const headers = [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Cache-Control', value: 'private, no-store' },
      {
        key: 'Content-Security-Policy',
        value: "frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
      }
    ];
    return [
      {
        source: '/:path((?!embed/formforge/).*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
          }
        ]
      },
      {
        source: '/embed/formforge/:id',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors https: 'self'; object-src 'none'; base-uri 'self'"
          },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
        ]
      },
      {
        source: '/auth/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store' }
        ]
      },
      { source: '/qr/links/:path*', headers },
      { source: '/qr/text', headers },
      {
        source: '/tools/eventforge/:id/scan',
        headers: [
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Referrer-Policy', value: 'no-referrer' }
        ]
      },
      { source: '/tools/resume/view/:path*', headers },
      { source: '/tools/certificates/verify/:path*', headers },
      { source: '/url-shortener/:slug/:path*', headers },
      { source: '/qr/open/:path*', headers }
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: apiOrigin + '/api/:path*'
      }
    ];
  },
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.slingacademy.com',
        port: ''
      }
    ]
  },
  transpilePackages: ['geist'],
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
  }
};

let configWithPlugins = baseConfig;

// Conditionally enable Sentry configuration
if (!process.env.NEXT_PUBLIC_SENTRY_DISABLED) {
  configWithPlugins = withSentryConfig(configWithPlugins, {
    org: process.env.NEXT_PUBLIC_SENTRY_ORG,
    project: process.env.NEXT_PUBLIC_SENTRY_PROJECT,
    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,

    // Upload a larger set of source maps for prettier stack traces (increases build time)
    widenClientFileUpload: true,

    // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
    tunnelRoute: '/monitoring',

    // Disable Sentry telemetry
    telemetry: false,

    // Annotate React components for readable breadcrumbs and replays (webpack and Turbopack)
    reactComponentAnnotation: {
      enabled: true
    },

    // Strip Sentry SDK debug logging from the bundle
    bundleSizeOptimizations: {
      excludeDebugStatements: true
    },

    // Disable source map upload when org/project are not configured
    sourcemaps: {
      disable: !process.env.NEXT_PUBLIC_SENTRY_ORG || !process.env.NEXT_PUBLIC_SENTRY_PROJECT
    }
  });
}

const nextConfig = configWithPlugins;
export default nextConfig;
