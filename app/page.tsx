import type { Metadata } from 'next';
import Link from 'next/link';
import { PageWrapper } from '@/components/layout/PageWrapper';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Cpu,
  SunMedium,
  TrendingUp,
  Zap,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Thermometer,
  Wifi,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Dashboard — Smart Solar Guardian',
  description:
    'Real-time overview of your solar installation: live KPIs, panel health, active alerts, and energy output.',
};

/* ══════════════════════════════════════════════════════════════
   STATIC DATA (replace with real hooks / API calls later)
   ══════════════════════════════════════════════════════════════ */
const KPI_CARDS = [
  {
    id: 'kpi-output',
    label: 'Current Output',
    value: '18.4',
    unit: 'kW',
    delta: '+2.3%',
    deltaDir: 'up' as const,
    icon: <Zap className="h-5 w-5 text-solar-400" />,
    variant: 'solar',
    subtext: 'Peak today: 21.1 kW',
  },
  {
    id: 'kpi-efficiency',
    label: 'System Efficiency',
    value: '94.2',
    unit: '%',
    delta: '+0.8%',
    deltaDir: 'up' as const,
    icon: <TrendingUp className="h-5 w-5 text-energy-400" />,
    variant: 'energy',
    subtext: 'Target: 92 %',
  },
  {
    id: 'kpi-panels',
    label: 'Panels Online',
    value: '18',
    unit: '/ 20',
    delta: '2 faulted',
    deltaDir: 'down' as const,
    icon: <SunMedium className="h-5 w-5 text-solar-400" />,
    variant: 'default',
    subtext: 'Panel 07 & 12 need attention',
  },
  {
    id: 'kpi-alerts',
    label: 'Active Alerts',
    value: '3',
    unit: '',
    delta: '+1 today',
    deltaDir: 'down' as const,
    icon: <AlertTriangle className="h-5 w-5 text-fault-400" />,
    variant: 'fault',
    subtext: '1 critical, 2 warnings',
  },
  {
    id: 'kpi-daily',
    label: 'Daily Generation',
    value: '147.6',
    unit: 'kWh',
    delta: '+11.2%',
    deltaDir: 'up' as const,
    icon: <BarChart3 className="h-5 w-5 text-energy-400" />,
    variant: 'energy',
    subtext: 'vs. yesterday: 132.7 kWh',
  },
  {
    id: 'kpi-temp',
    label: 'Avg Panel Temp',
    value: '42',
    unit: '°C',
    delta: '+3°C vs baseline',
    deltaDir: 'down' as const,
    icon: <Thermometer className="h-5 w-5 text-warn-400" />,
    variant: 'warning',
    subtext: 'Safe range: < 65 °C',
  },
];

const RECENT_ALERTS = [
  {
    id: 'alert-1',
    severity: 'critical',
    title: 'Panel 07 — Output Critical',
    detail: 'Output dropped below 40% threshold. Possible soiling or micro-crack.',
    time: '2 min ago',
    resolved: false,
  },
  {
    id: 'alert-2',
    severity: 'warning',
    title: 'Inverter 2 — High Temperature',
    detail: 'Inverter temperature reached 72 °C. Ventilation check recommended.',
    time: '8 min ago',
    resolved: false,
  },
  {
    id: 'alert-3',
    severity: 'info',
    title: 'Scheduled Maintenance',
    detail: 'Routine inspection window in 3 days. 4 panels flagged for cleaning.',
    time: '1 hr ago',
    resolved: false,
  },
  {
    id: 'alert-4',
    severity: 'resolved',
    title: 'Panel 03 — Restored',
    detail: 'Connection re-established after brief interruption.',
    time: '3 hr ago',
    resolved: true,
  },
];

const PANEL_GRID = Array.from({ length: 20 }, (_, i) => {
  const id = i + 1;
  const status: 'ok' | 'warning' | 'fault' | 'offline' =
    [7, 12].includes(id)  ? 'fault'
    : [4, 16].includes(id)  ? 'warning'
    : id === 19             ? 'offline'
    : 'ok';
  const efficiency = status === 'fault' ? 38 + Math.random() * 10
    : status === 'warning' ? 70 + Math.random() * 10
    : status === 'offline' ? 0
    : 90 + Math.random() * 8;
  return { id, status, efficiency: Math.round(efficiency) };
});

const QUICK_ACTIONS = [
  { id: 'qa-live',    label: 'Live View',       href: '/twin/PANEL-001',  icon: <Activity className="h-4 w-4" /> },
  { id: 'qa-panels',  label: 'All Panels',      href: '/panel/PANEL-001', icon: <SunMedium className="h-4 w-4" /> },
  { id: 'qa-thermal', label: 'Thermal Map',     href: '/panel/PANEL-001', icon: <Thermometer className="h-4 w-4" /> },
  { id: 'qa-energy',  label: 'Energy Report',   href: '/analytics',       icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'qa-inv',     label: 'Inverters',       href: '/admin',           icon: <Cpu className="h-4 w-4" /> },
  { id: 'qa-alerts',  label: 'All Alerts',      href: '/admin',           icon: <AlertTriangle className="h-4 w-4" /> },
];

/* ══════════════════════════════════════════════════════════════
   HELPER COMPONENTS
   ══════════════════════════════════════════════════════════════ */

/* ── KPI Card ─────────────────────────────────────────────── */
function KpiCard({
  id, label, value, unit, delta, deltaDir, icon, variant, subtext,
}: (typeof KPI_CARDS)[0]) {
  const borderMap: Record<string, string> = {
    solar:   'card--solar',
    energy:  'card--energy',
    fault:   'card--fault',
    warning: '',
    default: '',
  };

  return (
    <article
      id={id}
      aria-label={label}
      className={`kpi-card animate-slide-in-up ${borderMap[variant] ?? ''}`}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <span className="kpi-card__label">{label}</span>
        <span className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] p-1.5">
          {icon}
        </span>
      </div>

      {/* Value */}
      <div className="flex items-baseline gap-1 mt-1">
        <span className="kpi-card__value tabular-nums">{value}</span>
        <span className="font-mono text-xs text-[var(--text-muted)]">{unit}</span>
      </div>

      {/* Delta */}
      <span className={`kpi-card__delta ${deltaDir === 'up' ? 'kpi-card__delta--up' : 'kpi-card__delta--down'}`}>
        {deltaDir === 'up' ? '▲' : '▼'} {delta}
      </span>

      {/* Sub-text */}
      <p className="mt-1 font-mono text-2xs text-[var(--text-muted)] truncate">{subtext}</p>
    </article>
  );
}

/* ── Alert item ───────────────────────────────────────────── */
function AlertRow({ alert }: { alert: (typeof RECENT_ALERTS)[0] }) {
  const cls = {
    critical: 'alert-item--critical',
    warning:  'alert-item--warning',
    info:     'alert-item--info',
    resolved: 'alert-item--resolved',
  }[alert.severity];

  const dotColor = {
    critical: 'bg-fault-500',
    warning:  'bg-warn-500',
    info:     'bg-solar-500',
    resolved: 'bg-energy-500',
  }[alert.severity];

  return (
    <li id={alert.id} className={`alert-item ${cls}`}>
      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotColor} ${alert.severity === 'critical' ? 'animate-pulse' : ''}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">{alert.title}</p>
        <p className="font-mono text-2xs text-[var(--text-muted)] mt-0.5 truncate">{alert.detail}</p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="font-mono text-2xs text-[var(--text-muted)]">{alert.time}</span>
        {alert.resolved && (
          <CheckCircle2 className="h-3.5 w-3.5 text-energy-400" />
        )}
      </div>
    </li>
  );
}

/* ── Panel cell ───────────────────────────────────────────── */
function PanelCell({ panel }: { panel: (typeof PANEL_GRID)[0] }) {
  const colorMap: Record<(typeof panel)['status'], string> = {
    ok:      'bg-energy-500/20 border-energy-500/40 hover:border-energy-400',
    warning: 'bg-warn-500/20   border-warn-500/40   hover:border-warn-400',
    fault:   'bg-fault-500/20  border-fault-500/50  hover:border-fault-400 animate-pulse-solar',
    offline: 'bg-[var(--surface-3)] border-[var(--border-subtle)] opacity-40',
  };

  const labelColor: Record<(typeof panel)['status'], string> = {
    ok:      'text-energy-400',
    warning: 'text-warn-400',
    fault:   'text-fault-400',
    offline: 'text-[var(--text-muted)]',
  };

  return (
    <div
      id={`panel-cell-${panel.id}`}
      title={`Panel ${String(panel.id).padStart(2, '0')} — ${panel.efficiency}%`}
      className={`panel-cell flex flex-col items-center justify-center gap-0.5 p-1 ${colorMap[panel.status]}`}
    >
      <span className={`font-display text-2xs font-bold leading-none ${labelColor[panel.status]}`}>
        {String(panel.id).padStart(2, '0')}
      </span>
      <span className="font-mono text-2xs text-[var(--text-muted)] leading-none">
        {panel.status === 'offline' ? '—' : `${panel.efficiency}%`}
      </span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   DASHBOARD PAGE
   ══════════════════════════════════════════════════════════════ */
export default function DashboardPage() {
  return (
    <PageWrapper>
      {/* ── Hero band ──────────────────────────────────────────────────── */}
      <section
        id="dashboard-hero"
        className="relative mb-8 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-6 md:p-8"
        aria-labelledby="dashboard-title"
      >
        {/* Decorative radial */}
        <div
          className="pointer-events-none absolute inset-0 bg-hero-gradient opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" aria-hidden />

        {/* Scan-line sweep */}
        <div className="pointer-events-none absolute left-0 right-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-solar-400/60 to-transparent"
          style={{ animation: 'scan-h 4s linear infinite' }}
          aria-hidden
        />

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Title block */}
          <div>
            <div className="section-label mb-2">
              <Wifi className="h-3.5 w-3.5 text-energy-400" />
              Real-Time Monitoring
            </div>
            <h1
              id="dashboard-title"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] md:text-3xl"
            >
              System Dashboard
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Live overview of your 20-panel solar installation · Updated every 2 s
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            <Link href="/twin/PANEL-001" id="hero-live-btn" className="btn btn--primary">
              <Activity className="h-4 w-4" />
              Live View
            </Link>
            <Link href="/analytics" id="hero-report-btn" className="btn btn--secondary">
              <BarChart3 className="h-4 w-4" />
              Reports
            </Link>
          </div>
        </div>

        {/* Live data ticker */}
        <div className="relative mt-6 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-0)]/60 px-4 py-2">
          <div className="flex gap-10 animate-ticker whitespace-nowrap font-mono text-xs text-[var(--text-muted)]">
            {[
              ['OUTPUT', '18.4 kW'],
              ['EFFICIENCY', '94.2%'],
              ['DAILY GEN', '147.6 kWh'],
              ['TEMP', '42 °C'],
              ['UPTIME', '99.8%'],
              ['CO₂ OFFSET', '12.4 t'],
              ['IRRADIANCE', '924 W/m²'],
              ['GRID EXPORT', '6.2 kW'],
            ].flatMap(([k, v], i) => [
              <span key={`${i}a`}><span className="text-[var(--text-muted)]">{k}: </span><span className="text-solar-400">{v}</span></span>,
              <span key={`${i}b`}><span className="text-[var(--text-muted)]">{k}: </span><span className="text-solar-400">{v}</span></span>,
            ])}
          </div>
        </div>
      </section>

      {/* ── KPI Grid ─────────────────────────────────────────────────────── */}
      <section id="kpi-section" aria-label="Key performance indicators" className="mb-8">
        <div className="section-label mb-4">Performance KPIs</div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6 stagger-children">
          {KPI_CARDS.map((kpi) => (
            <KpiCard key={kpi.id} {...kpi} />
          ))}
        </div>
      </section>

      {/* ── Main two-column grid ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 mb-8">

        {/* ── Panel health grid (2/3 width) ─────────────────── */}
        <section
          id="panel-grid-section"
          aria-labelledby="panel-grid-title"
          className="card lg:col-span-2"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 id="panel-grid-title" className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Panel Health Grid
              </h2>
              <p className="font-mono text-2xs text-[var(--text-muted)] mt-0.5">
                20 panels · Click to inspect
              </p>
            </div>

            {/* Legend */}
            <div className="hidden sm:flex items-center gap-4 font-mono text-2xs">
              {[
                { color: 'bg-energy-500', label: 'OK' },
                { color: 'bg-warn-500',   label: 'Warn' },
                { color: 'bg-fault-500',  label: 'Fault' },
                { color: 'bg-slate-600',  label: 'Offline' },
              ].map((l) => (
                <span key={l.label} className="flex items-center gap-1.5 text-[var(--text-muted)]">
                  <span className={`h-2 w-2 rounded-sm ${l.color}`} />
                  {l.label}
                </span>
              ))}
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {PANEL_GRID.map((p) => (
              <PanelCell key={p.id} panel={p} />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="font-mono text-2xs text-[var(--text-muted)]">
              18 / 20 operational · 2 require action
            </span>
            <Link
              href="/dashboard"
              id="view-all-panels"
              className="flex items-center gap-1 font-mono text-2xs text-solar-400 hover:text-solar-300 transition-colors"
            >
              View all <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        </section>

        {/* ── Recent alerts (1/3 width) ────────────────────── */}
        <section
          id="alerts-section"
          aria-labelledby="alerts-title"
          className="card flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 id="alerts-title" className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Recent Alerts
            </h2>
            <span className="badge badge--fault">
              <span className="badge__dot" />
              3 Active
            </span>
          </div>

          <ul className="flex-1 space-y-2">
            {RECENT_ALERTS.map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>

          <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
            <Link
              href="/admin"
              id="view-all-alerts"
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm font-medium text-solar-400 hover:bg-solar-500/10 transition-colors duration-150"
            >
              <span>View all alerts</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>

      {/* ── Quick Actions ────────────────────────────────────────────────── */}
      <section id="quick-actions" aria-labelledby="quick-actions-title" className="mb-8">
        <div className="section-label mb-4">
          <h2 id="quick-actions-title" className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">
            Quick Access
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK_ACTIONS.map((qa) => (
            <Link
              key={qa.id}
              id={qa.id}
              href={qa.href}
              className="group flex flex-col items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 text-center transition-all duration-200 hover:border-solar-500/40 hover:bg-solar-500/5 hover:shadow-solar"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-secondary)] group-hover:border-solar-500/40 group-hover:text-solar-400 transition-colors duration-200">
                {qa.icon}
              </span>
              <span className="font-mono text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors duration-150">
                {qa.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── System info strip ────────────────────────────────────────────── */}
      <section
        id="system-info"
        aria-label="System information"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4"
      >
        {[
          { label: 'App Version',   value: process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0', icon: <Cpu className="h-4 w-4 text-[var(--text-muted)]" /> },
          { label: 'Total Panels',  value: `${process.env.NEXT_PUBLIC_PANEL_COUNT ?? 20} units`, icon: <SunMedium className="h-4 w-4 text-solar-400" /> },
          { label: 'Poll Interval', value: `${+(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS ?? 2000) / 1000} s`, icon: <Activity className="h-4 w-4 text-energy-400" /> },
          { label: 'Connectivity',  value: 'Online · Secure', icon: <Wifi className="h-4 w-4 text-energy-400" /> },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 py-3"
          >
            <span className="shrink-0">{item.icon}</span>
            <div className="min-w-0">
              <p className="font-mono text-2xs text-[var(--text-muted)] truncate">{item.label}</p>
              <p className="font-mono text-xs font-semibold text-[var(--text-primary)] truncate">{item.value}</p>
            </div>
          </div>
        ))}
      </section>
    </PageWrapper>
  );
}
