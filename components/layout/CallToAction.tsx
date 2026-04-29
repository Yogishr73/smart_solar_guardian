'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Mail,
  MessageSquare,
  Phone,
  Zap,
} from 'lucide-react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   CallToAction
   Full-width CTA section for landing pages / feature pages.
   Three layout variants: 'centered', 'split', 'banner'.
   ══════════════════════════════════════════════════════════ */

export type CTAVariant = 'centered' | 'split' | 'banner';

/* ── Benefit pill ────────────────────────────────────────── */
function BenefitItem({ text, delay = 0 }: { text: string; delay?: number }) {
  const ref    = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true });

  return (
    <motion.li
      ref={ref}
      initial={{ opacity: 0, x: -8 }}
      animate={inView ? { opacity: 1, x: 0 } : undefined}
      transition={{ duration: 0.35, delay }}
      className="flex items-center gap-2"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-energy-400" />
      <span className="text-sm text-[var(--text-secondary)]">{text}</span>
    </motion.li>
  );
}

/* ── Contact chip row ────────────────────────────────────── */
function ContactChips() {
  const chips = [
    { icon: <Mail     className="h-3.5 w-3.5" />, label: 'support@solar.io',  href: 'mailto:support@solar.io' },
    { icon: <Phone    className="h-3.5 w-3.5" />, label: '+1 800 SOLAR AI',    href: 'tel:+18007652724' },
    { icon: <MessageSquare className="h-3.5 w-3.5" />, label: 'Live Chat',      href: '/support' },
  ];

  return (
    <div className="flex flex-wrap gap-2 mt-4">
      {chips.map((c) => (
        <a
          key={c.label}
          href={c.href}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)]',
            'bg-[var(--surface-3)] px-3 py-1.5 font-mono text-2xs text-[var(--text-secondary)]',
            'hover:border-solar-500/40 hover:text-solar-400 transition-colors duration-150',
          )}
        >
          {c.icon}
          {c.label}
        </a>
      ))}
    </div>
  );
}

/* ── Centered variant ────────────────────────────────────── */
function CenteredCTA({ heading, description, primaryHref, secondaryHref, primaryLabel, secondaryLabel }: CTAInternalProps) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.55 }}
      className="text-center max-w-2xl mx-auto"
    >
      {/* Glow icon */}
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-solar-500/30 bg-solar-500/10 mb-6 shadow-solar">
        <Zap className="h-7 w-7 text-solar-400" />
      </div>

      <h2 className="font-display text-3xl font-black tracking-tight text-[var(--text-primary)] sm:text-4xl mb-4">
        {heading}
      </h2>
      <p className="text-base text-[var(--text-secondary)] leading-relaxed mb-8">{description}</p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href={primaryHref} id="cta-primary" className="btn btn--primary btn--lg group">
          <Zap className="h-4 w-4" />
          {primaryLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href={secondaryHref} id="cta-secondary" className="btn btn--secondary btn--lg">
          <BarChart3 className="h-4 w-4" />
          {secondaryLabel}
        </Link>
      </div>

      {/* Trust note */}
      <p className="mt-6 font-mono text-2xs text-[var(--text-muted)]">
        No credit card required · Free 14-day trial · Cancel anytime
      </p>
    </motion.div>
  );
}

/* ── Split variant ───────────────────────────────────────── */
const SPLIT_BENEFITS = [
  'AI fault detection from day one',
  'Real-time telemetry for every panel',
  'Predictive maintenance alerts',
  'Energy optimisation engine',
  'Enterprise-grade security',
  'REST API + webhook integration',
  '99.9% uptime SLA',
  'Dedicated onboarding support',
];

function SplitCTA({ heading, description, primaryHref, secondaryHref, primaryLabel, secondaryLabel }: CTAInternalProps) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
      {/* Left column */}
      <motion.div
        ref={ref}
        initial={{ opacity: 0, x: -24 }}
        animate={inView ? { opacity: 1, x: 0 } : undefined}
        transition={{ duration: 0.5 }}
      >
        <h2 className="font-display text-2xl font-black tracking-tight text-[var(--text-primary)] sm:text-3xl mb-4">
          {heading}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-6">{description}</p>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 mb-8">
          {SPLIT_BENEFITS.map((b, i) => (
            <BenefitItem key={b} text={b} delay={i * 0.05} />
          ))}
        </ul>

        <div className="flex flex-wrap gap-3">
          <Link href={primaryHref}   id="cta-split-primary"   className="btn btn--primary group">
            <Zap className="h-4 w-4" />
            {primaryLabel}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <Link href={secondaryHref} id="cta-split-secondary" className="btn btn--ghost">
            {secondaryLabel}
          </Link>
        </div>
      </motion.div>

      {/* Right column — contact card */}
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={inView ? { opacity: 1, x: 0 } : undefined}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="card card--solar"
      >
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-solar-500/30 bg-solar-500/10">
            <MessageSquare className="h-5 w-5 text-solar-400" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-[var(--text-primary)]">Get in touch</p>
            <p className="font-mono text-2xs text-[var(--text-muted)]">Our team responds within 1 business hour</p>
          </div>
        </div>

        <p className="text-sm text-[var(--text-secondary)] mb-3">
          Whether you&apos;re scaling an existing installation or deploying from scratch, our solutions engineering team will guide you through every step.
        </p>

        <ContactChips />

        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
          <p className="font-mono text-2xs text-[var(--text-muted)]">Trusted by operators managing</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-display text-3xl font-black text-solar-400 tabular-nums">2,400+</span>
            <span className="font-mono text-xs text-[var(--text-muted)]">solar panels worldwide</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ── Banner variant ──────────────────────────────────────── */
function BannerCTA({ heading, description, primaryHref, primaryLabel }: CTAInternalProps) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={inView ? { opacity: 1, scale: 1 } : undefined}
      transition={{ duration: 0.45 }}
      className={clsx(
        'relative overflow-hidden rounded-2xl border border-solar-500/30',
        'bg-[var(--surface-2)] px-6 py-10 md:px-12',
      )}
    >
      {/* Background effects */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" aria-hidden />
      <div className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 60% 80% at 80% 50%, rgba(245,158,11,0.12) 0%, transparent 65%)' }}
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-solar-500/60 to-transparent" aria-hidden />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="font-display text-xl font-black tracking-tight text-[var(--text-primary)] sm:text-2xl mb-2">
            {heading}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link href={primaryHref} id="cta-banner-primary" className="btn btn--primary btn--lg group">
            <Zap className="h-4 w-4" />
            {primaryLabel}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

/* ── Props ──────────────────────────────────────────────── */
interface CTAInternalProps {
  heading:        string;
  description:    string;
  primaryHref:    string;
  secondaryHref:  string;
  primaryLabel:   string;
  secondaryLabel: string;
}

export interface CallToActionProps {
  variant?:       CTAVariant;
  heading?:       string;
  description?:   string;
  primaryHref?:   string;
  primaryLabel?:  string;
  secondaryHref?: string;
  secondaryLabel?: string;
  /** Wrap in a padded section container */
  asSection?:     boolean;
  className?:     string;
}

/* ── Main export ─────────────────────────────────────────── */
export function CallToAction({
  variant        = 'centered',
  heading        = 'Start monitoring smarter today',
  description    = 'Deploy the Smart Solar Guardian platform in minutes. Real-time telemetry, AI fault detection, and energy optimisation — out of the box.',
  primaryHref    = '/dashboard',
  primaryLabel   = 'Launch Dashboard',
  secondaryHref  = '/live',
  secondaryLabel = 'View Live Demo',
  asSection      = true,
  className,
}: CallToActionProps) {
  const internalProps: CTAInternalProps = {
    heading,
    description,
    primaryHref,
    secondaryHref,
    primaryLabel,
    secondaryLabel,
  };

  const inner =
    variant === 'centered' ? <CenteredCTA {...internalProps} />
    : variant === 'split'  ? <SplitCTA   {...internalProps} />
    :                        <BannerCTA  {...internalProps} />;

  if (!asSection) return <div className={className}>{inner}</div>;

  return (
    <section
      id="call-to-action"
      aria-labelledby={`cta-${variant}-heading`}
      className={clsx(
        'py-16',
        variant !== 'banner' && 'relative overflow-hidden',
        className,
      )}
    >
      {/* Background for centered/split */}
      {variant !== 'banner' && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-20" aria-hidden />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse 50% 60% at 50% 100%, rgba(245,158,11,0.08) 0%, transparent 70%)' }}
            aria-hidden
          />
        </>
      )}
      <div className="relative">{inner}</div>
    </section>
  );
}
