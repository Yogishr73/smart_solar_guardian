import Link from 'next/link';
import { Zap, Github, ExternalLink } from 'lucide-react';

/* ── Footer link groups ───────────────────────────────────── */
const FOOTER_LINKS = [
  {
    title: 'Platform',
    links: [
      { label: 'Dashboard',   href: '/' },
      { label: 'Live View',   href: '/live' },
      { label: 'Panels',      href: '/panels' },
      { label: 'Alerts',      href: '/alerts' },
      { label: 'Performance', href: '/performance' },
    ],
  },
  {
    title: 'Analytics',
    links: [
      { label: 'Energy Reports', href: '/energy' },
      { label: 'Thermal Map',    href: '/thermal' },
      { label: 'Inverters',      href: '/inverters' },
      { label: 'Site Map',       href: '/map' },
    ],
  },
  {
    title: 'System',
    links: [
      { label: 'Settings',       href: '/settings' },
      { label: 'API Reference',  href: '/api-docs', external: true },
      { label: 'Documentation',  href: '/help' },
      { label: 'Status Page',    href: '/status', external: true },
    ],
  },
];

/* ── Status row items ─────────────────────────────────────── */
const STATUS_ITEMS = [
  { label: 'Version',    value: process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0', color: 'text-[var(--text-muted)]' },
  { label: 'Panels',     value: `${process.env.NEXT_PUBLIC_PANEL_COUNT ?? 20} units`, color: 'text-solar-400' },
  { label: 'Poll Rate',  value: `${(+(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS ?? 2000) / 1000).toFixed(1)} s`,    color: 'text-energy-400' },
  { label: 'API Status', value: 'Operational', color: 'text-energy-400' },
];

/* ── Footer ───────────────────────────────────────────────── */
export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer
      id="main-footer"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--surface-0)] overflow-hidden"
    >
      {/* Decorative top glow */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-solar-500/40 to-transparent"
        aria-hidden
      />
      {/* Background grid */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden />

      {/* ── Main content ───────────────────── */}
      <div className="relative mx-auto max-w-[var(--content-max-w)] px-6 py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">

          {/* Brand column */}
          <div className="lg:col-span-2">
            {/* Logo */}
            <Link
              href="/"
              id="footer-logo"
              className="inline-flex items-center gap-2.5 group mb-4"
              aria-label="Smart Solar Guardian home"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-solar-500/30 bg-solar-500/10 group-hover:border-solar-400/60 transition-colors">
                <Zap className="h-4.5 w-4.5 text-solar-400" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  SMART SOLAR
                </span>
                <span className="font-mono text-2xs tracking-[0.2em] uppercase text-[var(--text-muted)]">
                  Guardian
                </span>
              </div>
            </Link>

            {/* Tagline */}
            <p className="max-w-xs text-sm text-[var(--text-secondary)] leading-relaxed mb-5">
              AI-powered solar monitoring platform. Real-time fault detection, predictive maintenance, and energy optimisation for modern solar installations.
            </p>

            {/* Status pills */}
            <div className="flex flex-wrap gap-2">
              {STATUS_ITEMS.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 py-1"
                >
                  <span className="font-mono text-2xs text-[var(--text-muted)]">{s.label}:</span>
                  <span className={`font-mono text-2xs font-medium ${s.color}`}>{s.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {FOOTER_LINKS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-3 font-mono text-2xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                {group.title}
              </h3>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      {...('external' in link && link.external
                        ? { target: '_blank', rel: 'noopener noreferrer' }
                        : {})}
                      className="group inline-flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text-solar)] transition-colors duration-150"
                    >
                      <span>{link.label}</span>
                      {'external' in link && link.external && (
                        <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* ── Bottom bar ─────────────────────── */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 sm:flex-row sm:items-center">
          {/* Copyright */}
          <p className="font-mono text-2xs text-[var(--text-muted)]">
            © {year} Smart Solar Guardian. All rights reserved.
          </p>

          {/* Data ticker */}
          <div className="flex items-center gap-3 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-energy-500 shrink-0" />
            <div className="overflow-hidden w-64">
              <div className="flex gap-8 animate-ticker whitespace-nowrap font-mono text-2xs text-[var(--text-muted)]">
                <span>OUTPUT: 18.4 kW</span>
                <span>EFFICIENCY: 94.2%</span>
                <span>TEMP: 42 °C</span>
                <span>UPTIME: 99.8%</span>
                <span>CO₂ SAVED: 12.4 t</span>
                {/* Duplicate for seamless loop */}
                <span>OUTPUT: 18.4 kW</span>
                <span>EFFICIENCY: 94.2%</span>
                <span>TEMP: 42 °C</span>
                <span>UPTIME: 99.8%</span>
                <span>CO₂ SAVED: 12.4 t</span>
              </div>
            </div>
          </div>

          {/* GitHub link */}
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            id="footer-github"
            aria-label="GitHub repository"
            className="btn btn--ghost btn--icon"
          >
            <Github className="h-4 w-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}
