'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  ArrowRight,
  Zap,
  Shield,
  Wifi,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

/* ══════════════════════════════════════════════════════════
   HeroLanding
   Full-screen marketing hero for the public landing /
   unauthenticated entry point. NOT the same as the
   dashboard hero band in app/page.tsx.
   Drop into any page with showSidebar={false}.
   ══════════════════════════════════════════════════════════ */

/* ── Animated stat pill ─────────────────────────────────── */
interface StatPillProps {
  label: string;
  value: string;
  color?: 'solar' | 'energy' | 'fault';
  delay?: number;
}

function StatPill({ label, value, color = 'solar', delay = 0 }: StatPillProps) {
  const colorMap = {
    solar:  { text: 'text-solar-400',  dot: 'bg-solar-500',  border: 'border-solar-500/20' },
    energy: { text: 'text-energy-400', dot: 'bg-energy-500', border: 'border-energy-500/20' },
    fault:  { text: 'text-fault-400',  dot: 'bg-fault-500',  border: 'border-fault-500/20' },
  }[color];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
      className={`flex items-center gap-2 rounded-lg border ${colorMap.border} bg-[var(--surface-2)] px-3 py-2`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${colorMap.dot} animate-pulse shrink-0`} />
      <span className="font-mono text-2xs text-[var(--text-muted)]">{label}</span>
      <span className={`font-mono text-xs font-semibold ${colorMap.text}`}>{value}</span>
    </motion.div>
  );
}

/* ── Animated orbit decoration ───────────────────────────── */
function OrbitDecoration() {
  return (
    <div className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[520px] h-[520px] hidden lg:block" aria-hidden>
      {/* Outer ring */}
      <div className="absolute inset-0 rounded-full border border-solar-500/10 animate-spin" style={{ animationDuration: '20s' }} />
      {/* Mid ring */}
      <div className="absolute inset-10 rounded-full border border-solar-500/15 animate-spin" style={{ animationDuration: '14s', animationDirection: 'reverse' }} />
      {/* Inner ring */}
      <div className="absolute inset-20 rounded-full border border-solar-400/20 animate-spin" style={{ animationDuration: '8s' }} />

      {/* Core glow disc */}
      <div className="absolute inset-[30%] rounded-full bg-solar-500/5 shadow-solar-lg" />

      {/* Orbiting dots */}
      {[0, 120, 240].map((deg, i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -ml-1.5 -mt-1.5"
          style={{ transform: `rotate(${deg}deg) translateX(200px)` }}
        >
          <span className="block h-full w-full rounded-full bg-solar-400/60 shadow-solar animate-glow-pulse" style={{ animationDelay: `${i * 0.8}s` }} />
        </div>
      ))}

      {/* Icon nodes on ring */}
      {[
        { deg: 30,  icon: <Zap      className="h-3.5 w-3.5 text-solar-400" /> },
        { deg: 150, icon: <Shield   className="h-3.5 w-3.5 text-energy-400" /> },
        { deg: 270, icon: <Activity className="h-3.5 w-3.5 text-fault-300" /> },
      ].map(({ deg, icon }, i) => (
        <div
          key={i}
          className="absolute left-1/2 top-1/2 -ml-4 -mt-4 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-3)]"
          style={{ transform: `rotate(${deg}deg) translateX(160px) rotate(-${deg}deg)` }}
        >
          {icon}
        </div>
      ))}
    </div>
  );
}

/* ── Main component ──────────────────────────────────────── */
export interface HeroLandingProps {
  /** Override headline */
  headline?: string;
  /** Override sub-copy */
  description?: string;
  /** Primary CTA href */
  primaryHref?: string;
  /** Secondary CTA href */
  secondaryHref?: string;
}

export function HeroLanding({
  headline    = 'AI-Powered Solar Monitoring at Scale',
  description = 'Real-time fault detection, predictive maintenance, and energy optimisation for industrial and commercial solar installations. 20+ panels. Zero blind spots.',
  primaryHref   = '/dashboard',
  secondaryHref = '/twin/PANEL-001',
}: HeroLandingProps) {
  return (
    <section
      id="hero-landing"
      aria-labelledby="hero-headline"
      className="relative min-h-[calc(100vh-var(--navbar-height))] overflow-hidden flex items-center"
    >
      {/* ── Background layers ───────────────────────── */}
      {/* Base grid */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden />

      {/* Radial solar glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 70% 60% at 60% 40%, rgba(245,158,11,0.12) 0%, transparent 65%)' }}
        aria-hidden
      />

      {/* Top glow strip */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-solar-500/50 to-transparent"
        aria-hidden
      />

      {/* Scan line */}
      <div
        className="pointer-events-none absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-solar-400/40 to-transparent"
        style={{ animation: 'scan-h 6s linear infinite' }}
        aria-hidden
      />

      {/* Orbit decoration */}
      <OrbitDecoration />

      {/* ── Content ─────────────────────────────────── */}
      <div className="relative mx-auto w-full max-w-[var(--content-max-w)] px-6 py-24">
        <div className="max-w-2xl">
          {/* Eyebrow badge */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-6"
          >
            <Badge variant="solar" dot className="text-xs">
              <Wifi className="h-3 w-3 mr-1" />
              Live Monitoring Active
            </Badge>
          </motion.div>

          {/* Headline */}
          <motion.h1
            id="hero-headline"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="font-display text-4xl font-black tracking-tight leading-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl text-glow-solar mb-6"
          >
            {headline}
          </motion.h1>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-base text-[var(--text-secondary)] leading-relaxed mb-8 max-w-xl"
          >
            {description}
          </motion.p>

          {/* CTA row */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.3 }}
            className="flex flex-wrap items-center gap-3 mb-12"
          >
            <Link
              href={primaryHref}
              id="hero-primary-cta"
              className="btn btn--primary btn--lg group"
            >
              <Zap className="h-4 w-4" />
              Launch Dashboard
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
            </Link>

            <Link
              href={secondaryHref}
              id="hero-secondary-cta"
              className="btn btn--secondary btn--lg"
            >
              <Activity className="h-4 w-4" />
              Live View
            </Link>

            <Link
              href="/analytics"
              id="hero-tertiary-cta"
              className="btn btn--ghost btn--lg"
            >
              <BarChart3 className="h-4 w-4" />
              View Reports
            </Link>
          </motion.div>

          {/* Live stat pills */}
          <div className="flex flex-wrap gap-3">
            <StatPill label="Output"     value="18.4 kW"  color="solar"  delay={0.4} />
            <StatPill label="Efficiency" value="94.2%"    color="energy" delay={0.5} />
            <StatPill label="CO₂ Saved"  value="12.4 t"   color="energy" delay={0.6} />
            <StatPill label="Uptime"     value="99.8%"    color="solar"  delay={0.7} />
          </div>
        </div>
      </div>

      {/* ── Bottom fade-out ──────────────────────────── */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[var(--surface-1)] to-transparent"
        aria-hidden
      />
    </section>
  );
}
