import * as React from 'react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   Card — base surface container with variants
   ══════════════════════════════════════════════════════════ */

export type CardVariant =
  | 'default'   // neutral surface
  | 'solar'     // amber glow border
  | 'energy'    // green glow border
  | 'fault'     // red glow border
  | 'glass'     // stronger backdrop blur / transparency
  | 'flat'      // no border / shadow, just surface-2 bg
  | 'cut';      // clip-path angled corner

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  /** Remove default padding */
  noPadding?: boolean;
  /** Render as a semantic <article> */
  as?: 'div' | 'article' | 'section' | 'aside';
}

const VARIANT_MAP: Record<CardVariant, string> = {
  default: 'card',
  solar:   'card card--solar',
  energy:  'card card--energy',
  fault:   'card card--fault',
  glass: [
    'rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)]/60',
    'backdrop-blur-xl shadow-card',
    'relative overflow-hidden',
  ].join(' '),
  flat:  'rounded-xl bg-[var(--surface-2)]',
  cut:   'card card--cut',
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant = 'default', noPadding = false, as: Tag = 'div', className, children, ...props }, ref) => (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={clsx(
        VARIANT_MAP[variant],
        noPadding && '!p-0',
        className,
      )}
      {...(props as React.HTMLAttributes<HTMLElement>)}
    >
      {children}
    </Tag>
  ),
);
Card.displayName = 'Card';

/* ── Card sub-parts ─────────────────────────────────────── */

/** Padded header row — typically title + action slot */
export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  titleId?: string;
  description?: string;
  action?: React.ReactNode;
}

export function CardHeader({ title, titleId, description, action, className, ...props }: CardHeaderProps) {
  return (
    <div
      className={clsx('flex items-start justify-between gap-3 mb-4', className)}
      {...props}
    >
      <div className="min-w-0">
        <h3
          id={titleId}
          className="font-display text-sm font-semibold leading-snug text-[var(--text-primary)] truncate"
        >
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 font-mono text-2xs text-[var(--text-muted)] truncate">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Divider line inside a card — splits sections without full padding */
export function CardDivider({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        '-mx-6 my-4 h-px bg-[var(--border-subtle)]',
        className,
      )}
    />
  );
}

/** Padded footer row, sits at the bottom of the card */
export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function CardFooter({ children, className, ...props }: CardFooterProps) {
  return (
    <div
      className={clsx(
        'mt-4 border-t border-[var(--border-subtle)] pt-3',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ── KPI Card — specialised card for metrics ─────────────── */
export interface KpiCardProps {
  id?: string;
  label: string;
  value: string | number;
  unit?: string;
  delta?: string;
  deltaDirection?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  subtext?: string;
  variant?: 'default' | 'solar' | 'energy' | 'fault' | 'warning';
  className?: string;
}

const KPI_VARIANT_MAP: Record<NonNullable<KpiCardProps['variant']>, string> = {
  default: 'kpi-card',
  solar:   'kpi-card card--solar',
  energy:  'kpi-card card--energy',
  fault:   'kpi-card card--fault',
  warning: 'kpi-card',
};

export function KpiCard({
  id,
  label,
  value,
  unit,
  delta,
  deltaDirection = 'neutral',
  icon,
  subtext,
  variant = 'default',
  className,
}: KpiCardProps) {
  const deltaClass =
    deltaDirection === 'up'   ? 'kpi-card__delta--up'
    : deltaDirection === 'down' ? 'kpi-card__delta--down'
    : 'text-[var(--text-muted)]';

  const arrow =
    deltaDirection === 'up'   ? '▲'
    : deltaDirection === 'down' ? '▼'
    : '•';

  return (
    <article
      id={id}
      aria-label={label}
      className={clsx(KPI_VARIANT_MAP[variant], 'animate-slide-in-up', className)}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <span className="kpi-card__label">{label}</span>
        {icon && (
          <span className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] p-1.5">
            {icon}
          </span>
        )}
      </div>

      {/* Value row */}
      <div className="flex items-baseline gap-1 mt-1">
        <span className="kpi-card__value tabular-nums">{value}</span>
        {unit && <span className="font-mono text-xs text-[var(--text-muted)]">{unit}</span>}
      </div>

      {/* Delta */}
      {delta && (
        <span className={clsx('kpi-card__delta', deltaClass)}>
          {arrow} {delta}
        </span>
      )}

      {/* Sub-text */}
      {subtext && (
        <p className="mt-1 font-mono text-2xs text-[var(--text-muted)] truncate">{subtext}</p>
      )}
    </article>
  );
}
