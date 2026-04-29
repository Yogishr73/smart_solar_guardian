'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  SunMedium,
  Thermometer,
  TrendingUp,
  Wifi,
  Zap,
} from 'lucide-react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   SystemOverview
   Two-column system status + live metrics block.
   Ideal for marketing pages or dashboard landing sections.
   ══════════════════════════════════════════════════════════ */

/* ── Metric row ─────────────────────────────────────────── */
interface MetricRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext?: string;
  color?: 'solar' | 'energy' | 'fault' | 'warn' | 'neutral';
  progress?: number; // 0–100
  index?: number;
}

const COLOR_MAP = {
  solar:   { text: 'text-solar-400',  bar: 'from-solar-600 to-solar-400',   dot: 'bg-solar-500' },
  energy:  { text: 'text-energy-400', bar: 'from-energy-600 to-energy-400', dot: 'bg-energy-500' },
  fault:   { text: 'text-fault-400',  bar: 'from-fault-600 to-fault-400',   dot: 'bg-fault-500' },
  warn:    { text: 'text-warn-400',   bar: 'from-warn-500 to-warn-400',     dot: 'bg-warn-500' },
  neutral: { text: 'text-[var(--text-secondary)]', bar: 'from-slate-600 to-slate-400', dot: 'bg-slate-500' },
};

function MetricRow({ icon, label, value, subtext, color = 'solar', progress, index = 0 }: MetricRowProps) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-30px' });
  const c      = COLOR_MAP[color];

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: -12 }}
      animate={inView ? { opacity: 1, x: 0 } : undefined}
      transition={{ duration: 0.4, delay: index * 0.07, ease: 'easeOut' }}
      className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3"
    >
      {/* Icon */}
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)]">
        <span className={c.text}>{icon}</span>
      </span>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="font-mono text-2xs text-[var(--text-muted)] truncate">{label}</span>
          <span className={clsx('font-mono text-sm font-bold shrink-0 tabular-nums', c.text)}>{value}</span>
        </div>

        {progress !== undefined && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-3)] mb-1">
            <motion.div
              className={clsx('h-full rounded-full bg-gradient-to-r', c.bar)}
              initial={{ width: 0 }}
              animate={inView ? { width: `${progress}%` } : undefined}
              transition={{ duration: 0.9, delay: index * 0.07 + 0.2, ease: 'easeOut' }}
            />
          </div>
        )}

        {subtext && (
          <p className="font-mono text-2xs text-[var(--text-muted)] truncate">{subtext}</p>
        )}
      </div>
    </motion.div>
  );
}

/* ── Status check item ───────────────────────────────────── */
interface CheckItemProps {
  label: string;
  ok: boolean;
  index?: number;
}

function CheckItem({ label, ok, index = 0 }: CheckItemProps) {
  const ref    = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true });

  return (
    <motion.li
      ref={ref}
      initial={{ opacity: 0, x: 10 }}
      animate={inView ? { opacity: 1, x: 0 } : undefined}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className="flex items-center gap-2.5"
    >
      <CheckCircle2
        className={clsx('h-4 w-4 shrink-0', ok ? 'text-energy-400' : 'text-fault-400')}
      />
      <span className="font-mono text-xs text-[var(--text-secondary)]">{label}</span>
    </motion.li>
  );
}

/* ── System panel (right column) ─────────────────────────── */
function SystemPanel() {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  const CHECK_ITEMS: CheckItemProps[] = [
    { label: 'All 18 operational panels reporting',   ok: true  },
    { label: 'Inverter 1 — nominal output',           ok: true  },
    { label: 'Inverter 2 — high temp advisory',       ok: false },
    { label: 'Grid connection — stable',              ok: true  },
    { label: 'Panel 07 — output below threshold',     ok: false },
    { label: 'Panel 12 — micro-crack suspected',      ok: false },
    { label: 'Weather API — connected',               ok: true  },
    { label: 'Telemetry stream — active',             ok: true  },
    { label: 'AI inference engine — running',         ok: true  },
    { label: 'Alert pipeline — nominal',              ok: true  },
  ];

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.55, delay: 0.15 }}
      className="card card--solar h-full flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">System Health</h3>
          <p className="font-mono text-2xs text-[var(--text-muted)] mt-0.5">Live checklist · Updated 2 s</p>
        </div>
        <span className="badge badge--online">
          <span className="badge__dot" />
          Live
        </span>
      </div>

      {/* Check list */}
      <ul className="space-y-2.5 flex-1">
        {CHECK_ITEMS.map((item, i) => (
          <CheckItem key={item.label} {...item} index={i} />
        ))}
      </ul>

      {/* Summary footer */}
      <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
        <span className="font-mono text-2xs text-[var(--text-muted)]">System score</span>
        <span className="font-display text-lg font-bold text-solar-400 tabular-nums">87<span className="font-mono text-xs text-[var(--text-muted)]">/100</span></span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-solar-600 to-solar-400"
          initial={{ width: 0 }}
          animate={inView ? { width: '87%' } : undefined}
          transition={{ duration: 1, delay: 0.5, ease: 'easeOut' }}
        />
      </div>
    </motion.div>
  );
}

/* ── Main component ──────────────────────────────────────── */
export interface SystemOverviewProps {
  heading?:    string;
  subheading?: string;
  className?:  string;
}

const METRICS: MetricRowProps[] = [
  {
    icon: <Zap      className="h-4 w-4" />, label: 'Current Output',    value: '18.4 kW',
    subtext: 'Peak today: 21.1 kW', color: 'solar',  progress: 87,
  },
  {
    icon: <TrendingUp className="h-4 w-4" />, label: 'System Efficiency',  value: '94.2%',
    subtext: 'Target: ≥ 92%',        color: 'energy', progress: 94,
  },
  {
    icon: <BarChart3  className="h-4 w-4" />, label: 'Daily Generation',   value: '147.6 kWh',
    subtext: 'Yesterday: 132.7 kWh',  color: 'solar',  progress: 72,
  },
  {
    icon: <SunMedium  className="h-4 w-4" />, label: 'Panels Online',      value: '18 / 20',
    subtext: '2 require attention',   color: 'energy', progress: 90,
  },
  {
    icon: <Thermometer className="h-4 w-4" />, label: 'Avg Panel Temp',    value: '42 °C',
    subtext: 'Safe limit: 65 °C',     color: 'warn',   progress: 42,
  },
  {
    icon: <AlertTriangle className="h-4 w-4" />, label: 'Active Alerts',   value: '3',
    subtext: '1 critical · 2 warnings', color: 'fault', progress: 15,
  },
  {
    icon: <Cpu   className="h-4 w-4" />, label: 'Inverter Load',      value: '76%',
    subtext: 'Inverter 1 & 2 combined', color: 'solar',  progress: 76,
  },
  {
    icon: <Activity className="h-4 w-4" />, label: 'Uptime',            value: '99.8%',
    subtext: '30-day rolling average',  color: 'energy', progress: 99.8,
  },
  {
    icon: <Wifi  className="h-4 w-4" />, label: 'Grid Export',        value: '6.2 kW',
    subtext: 'Net metering active',     color: 'solar',  progress: 62,
  },
];

export function SystemOverview({
  heading    = 'System at a Glance',
  subheading = 'Live operational metrics across the entire 20-panel installation.',
  className,
}: SystemOverviewProps) {
  const headerRef    = useRef<HTMLDivElement>(null);
  const headerInView = useInView(headerRef, { once: true, margin: '-40px' });

  return (
    <section
      id="system-overview"
      aria-labelledby="system-overview-heading"
      className={clsx('py-16', className)}
    >
      {/* ── Header ─────────────────────────── */}
      <motion.div
        ref={headerRef}
        initial={{ opacity: 0, y: 16 }}
        animate={headerInView ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: 0.45 }}
        className="mb-10"
      >
        <div className="section-label mb-2">
          <Activity className="h-3.5 w-3.5 text-energy-400" />
          Live System Metrics
        </div>
        <h2
          id="system-overview-heading"
          className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
        >
          {heading}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{subheading}</p>
      </motion.div>

      {/* ── Two-column layout ─────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* Metrics grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 content-start">
          {METRICS.map((m, i) => (
            <MetricRow key={m.label} {...m} index={i} />
          ))}
        </div>

        {/* System panel */}
        <SystemPanel />
      </div>
    </section>
  );
}
