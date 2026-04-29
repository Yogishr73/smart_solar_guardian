import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/layout/ThemeProvider';

/* ── App-wide metadata ───────────────────────────────────────────────────── */
export const metadata: Metadata = {
  title: {
    template: '%s | Smart Solar Guardian',
    default: 'Smart Solar Guardian — AI-Powered Solar Monitoring',
  },
  description:
    'Real-time solar panel monitoring, fault detection, and energy optimisation powered by AI. Monitor 20+ panels, track live KPIs, and receive instant fault alerts.',
  keywords: [
    'solar monitoring',
    'smart solar',
    'energy management',
    'AI fault detection',
    'photovoltaic',
    'renewable energy dashboard',
  ],
  authors: [{ name: 'Smart Solar Guardian' }],
  creator: 'Smart Solar Guardian',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Smart Solar Guardian — AI-Powered Solar Monitoring',
    description:
      'Real-time solar panel monitoring, fault detection, and energy optimisation powered by AI.',
    siteName: 'Smart Solar Guardian',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Smart Solar Guardian',
    description: 'AI-powered solar monitoring dashboard.',
  },
};

export const viewport: Viewport = {
  themeColor: '#f59e0b',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

/* ── Root layout ─────────────────────────────────────────────────────────── */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      /* dark class applied by ThemeProvider on mount */
    >
      <head>
        {/* Preconnect for Google Fonts (already @imported in globals.css) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
