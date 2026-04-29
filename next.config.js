/** @type {import('next').NextConfig} */
const nextConfig = {
  // ── Experimental features ────────────────────────────────────────────────
  experimental: {
    // Server Actions are stable in Next.js 14 – no flag needed
    // Keep for future opt-ins
  },

  // ── React strict mode ────────────────────────────────────────────────────
  reactStrictMode: true,

  // ── Image domains ────────────────────────────────────────────────────────
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
    // Allow SVG images (used for panel diagrams)
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  // ── Custom headers ───────────────────────────────────────────────────────
  async headers() {
    return [
      {
        // Apply security headers to all routes
        source: '/(.*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        // Cache sensor API responses for 1 second (near-live data)
        source: '/api/sensors/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=1, stale-while-revalidate=5',
          },
        ],
      },
      {
        // Cache static panel data for 60 seconds
        source: '/api/panels/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=60, stale-while-revalidate=120',
          },
        ],
      },
    ];
  },

  // ── Webpack customisations ───────────────────────────────────────────────
  webpack(config) {
    // Allow importing SVG files as React components
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: ['@svgr/webpack'],
    });

    return config;
  },

  // ── Environment variable exposure to client ──────────────────────────────
  env: {
    NEXT_PUBLIC_APP_NAME:    'Smart Solar Guardian',
    NEXT_PUBLIC_APP_VERSION: '0.1.0',
    NEXT_PUBLIC_PANEL_COUNT: '20',
    NEXT_PUBLIC_POLL_INTERVAL_MS: '2000',
  },

  // ── Compiler options ─────────────────────────────────────────────────────
  compiler: {
    // Remove console.log in production
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error', 'warn'] }
      : false,
  },

  // ── Output configuration ─────────────────────────────────────────────────
  // 'standalone' for Docker deployments — comment out for Vercel
  // output: 'standalone',

  // ── Redirect: root → landing page (already / but explicit for clarity) ───
  async redirects() {
    return [];
  },
};

module.exports = nextConfig;
