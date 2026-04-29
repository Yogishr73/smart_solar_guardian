'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  CloudLightning,
  Cpu,
  Eye,
  Gauge,
  Lock,
  SunMedium,
  Thermometer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   FeatureHighlights
   Grid of feature tiles — suitable for landing pages,
   feature overview sections, or marketing screens.
   Uses scroll-triggered entrance animations via useInView.
   ══════════════════════════════════════════════════════════ */

/* ── Feature data ────────────────────────────────────────── */
interface Feature {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  tag?: string;
  tagVariant?: 'solar' | 'energy' | 'fault' | 'info';
  /** Spans 2 columns on large screens */
  wide?: boolean;
  /** Uses glow border variant */
  glow?: 'solar' | 'energy' | 'fault';
}

const tagColorMap: Record<NonNullable<Feature['tagVariant']>, string> = {
  solar:  'badge badge--solar',
  energy: 'badge badge--online',
  fault:  'badge badge--fault',
  info:   'badge bg-void-500/10 border-void-400/30 text-void-300',
};

const FEATURES: Feature[] = [
  {
    id: 'feat-ai-detect',
    icon: <BrainCircuit className="h-6 w-6" />,
    title: 'AI Fault Detection',
    description:
      'Neural-network inference runs on every telemetry snapshot to detect micro-cracks, soiling, shading anomalies, and electrical faults before they escalate.',
    tag: 'Core',
    tagVariant: 'solar',
    wide: true,
    glow: 'solar',
  },
  {
    id: 'feat-realtime',
    icon: <Activity className="h-6 w-6" />,
    title: 'Real-Time Telemetry',
    description:
      'Sub-2-second polling delivers live voltage, current, power, and temperature readings per panel — no stale data.',
    tag: 'Live',
    tagVariant: 'energy',
    glow: 'energy',
  },
  {
    id: 'feat-thermal',
    icon: <Thermometer className="h-6 w-6" />,
    title: 'Thermal Mapping',
    description:
      'Colour-coded heat maps surface hot-spot panels instantly. Drill into individual temperature profiles to prioritise maintenance.',
    tag: 'Analytics',
    tagVariant: 'info',
  },
  {
    id: 'feat-alerts',
    icon: <AlertTriangle className="h-6 w-6" />,
    title: 'Intelligent Alerting',
    description:
      'Severity-ranked alerts (critical → warning → info) with one-click acknowledgment and automatic resolution tracking.',
    tag: 'Alerts',
    tagVariant: 'fault',
    glow: 'fault',
  },
  {
    id: 'feat-performance',
    icon: <TrendingUp className="h-6 w-6" />,
    title: 'Performance Analytics',
    description:
      'Day/week/month efficiency trends, clipping analysis, PR (Performance Ratio) tracking, and exportable reports.',
    tag: 'Reports',
    tagVariant: 'info',
  },
  {
    id: 'feat-inverter',
    icon: <Cpu className="h-6 w-6" />,
    title: 'Inverter Health',
    description:
      'Dedicated inverter monitoring for temperature, conversion efficiency, and AC/DC output — supports multi-inverter farms.',
    tag: 'Hardware',
    tagVariant: 'solar',
  },
  {
    id: 'feat-energy',
    icon: <Zap className="h-6 w-6" />,
    title: 'Energy Optimisation',
    description:
      'AI-driven production forecasting and grid-export scheduling to maximise revenue and minimise curtailment losses.',
    tag: 'AI',
    tagVariant: 'solar',
    wide: true,
    glow: 'energy',
  },
  {
    id: 'feat-irradiance',
    icon: <SunMedium className="h-6 w-6" />,
    title: 'Irradiance Tracking',
    description:
      'Correlate panel output against live solar irradiance to isolate underperformance from weather vs. hardware failure.',
    tag: 'Weather',
    tagVariant: 'info',
  },
  {
    id: 'feat-secure',
    icon: <Lock className="h-6 w-6" />,
    title: 'Enterprise Security',
    description:
      'End-to-end TLS, role-based access control, audit logs, and SOC-2 aligned security posture for enterprise deployments.',
    tag: 'Security',
    tagVariant: 'info',
  },
  {
    id: 'feat-uptime',
    icon: <Gauge className="h-6 w-6" />,
    title: '99.9% Uptime SLA',
    description:
      'Edge-cached API layer with automated failover ensures monitoring continues even during partial connectivity events.',
    tag: 'Reliability',
    tagVariant: 'energy',
  },
  {
    id: 'feat-api',
    icon: <CloudLightning className="h-6 w-6" />,
    title: 'Open REST API',
    description:
      'Full RESTful API with webhook support. Connect SCADA, BMS, or third-party analytics with minimal integration effort.',
    tag: 'Developer',
    tagVariant: 'info',
  },
  {
    id: 'feat-vision',
    icon: <Eye className="h-6 w-6" />,
    title: 'Visual Inspection Log',
    description:
      'Attach drone/inspection images to panel records. AI vision flags visual defects before they appear in telemetry.',
    tag: 'AI',
    tagVariant: 'solar',
  },
];

const GLOW_MAP: Record<NonNullable<Feature['glow']>, string> = {
  solar:  'card--solar',
  energy: 'card--energy',
  fault:  'card--fault',
};

/* ── Feature tile ───────────────────────────────────────── */
function FeatureTile({ feature, index }: { feature: Feature; index: number }) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.45, delay: (index % 4) * 0.08, ease: 'easeOut' }}
      className={clsx(
        'card group relative flex flex-col gap-3',
        feature.glow && GLOW_MAP[feature.glow],
        feature.wide && 'lg:col-span-2',
      )}
    >
      {/* Icon */}
      <div className="flex items-start justify-between gap-2">
        <span className={clsx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-3)] transition-colors duration-200',
          feature.glow === 'solar'  && 'text-solar-400  group-hover:border-solar-500/40',
          feature.glow === 'energy' && 'text-energy-400 group-hover:border-energy-500/40',
          feature.glow === 'fault'  && 'text-fault-400  group-hover:border-fault-500/40',
          !feature.glow             && 'text-[var(--text-secondary)] group-hover:text-solar-400 group-hover:border-solar-500/30',
        )}>
          {feature.icon}
        </span>

        {feature.tag && feature.tagVariant && (
          <span className={clsx(tagColorMap[feature.tagVariant], 'text-2xs py-0.5 px-1.5')}>
            {feature.tag}
          </span>
        )}
      </div>

      {/* Text */}
      <div>
        <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] mb-1">
          {feature.title}
        </h3>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {feature.description}
        </p>
      </div>
    </motion.div>
  );
}

/* ── Section label ───────────────────────────────────────── */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="section-label mb-3">{children}</div>
  );
}

/* ── Main component ──────────────────────────────────────── */
export interface FeatureHighlightsProps {
  /** Custom feature list — defaults to full FEATURES array */
  features?: Feature[];
  /** Override section heading */
  heading?: string;
  /** Override subheading */
  subheading?: string;
  className?: string;
}

export function FeatureHighlights({
  features   = FEATURES,
  heading    = 'Everything you need to run a solar operation',
  subheading = 'Built for engineers. Designed for operators. Trusted by asset managers.',
  className,
}: FeatureHighlightsProps) {
  const headerRef    = useRef<HTMLDivElement>(null);
  const headerInView = useInView(headerRef, { once: true, margin: '-40px' });

  return (
    <section
      id="feature-highlights"
      aria-labelledby="features-heading"
      className={clsx('py-16', className)}
    >
      {/* ── Section header ─────────────────── */}
      <motion.div
        ref={headerRef}
        initial={{ opacity: 0, y: 20 }}
        animate={headerInView ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: 0.5 }}
        className="mb-12 text-center max-w-2xl mx-auto"
      >
        <SectionLabel>
          <BarChart3 className="h-3.5 w-3.5 text-solar-400" />
          Platform Features
        </SectionLabel>
        <h2
          id="features-heading"
          className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl mb-3"
        >
          {heading}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{subheading}</p>
      </motion.div>

      {/* ── Feature grid ───────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f, i) => (
          <FeatureTile key={f.id} feature={f} index={i} />
        ))}
      </div>
    </section>
  );
}
