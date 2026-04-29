import * as React from 'react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   Badge — inline status chips using existing .badge classes
   ══════════════════════════════════════════════════════════ */

export type BadgeVariant =
  | 'online'    // green  — operational / active
  | 'solar'     // amber  — solar / highlighted
  | 'warning'   // orange — degraded / caution
  | 'fault'     // red    — fault / error / critical
  | 'offline'   // grey   — inactive / offline
  | 'info'      // blue-ish neutral (mapped to void palette)
  | 'custom';   // pass your own className

export type BadgeSize = 'xs' | 'sm' | 'md';

/* ── Variant → CSS class map ─────────────────────────────── */
const VARIANT_MAP: Record<BadgeVariant, string> = {
  online:  'badge badge--online',
  solar:   'badge badge--solar',
  warning: 'badge badge--warning',
  fault:   'badge badge--fault',
  offline: 'badge badge--offline',
  info: [
    'badge',
    'bg-void-500/10 border border-void-400/30 text-void-300',
  ].join(' '),
  custom: 'badge',
};

/* ── Size overrides ──────────────────────────────────────── */
const SIZE_MAP: Record<BadgeSize, string> = {
  xs: 'text-2xs py-px px-1',
  sm: '',       // default badge sizing
  md: 'text-xs py-1 px-2.5',
};

/* ── Props ──────────────────────────────────────────────── */
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  /** Show the animated pulse dot on the left */
  dot?: boolean;
  /** Pass a custom icon on the left (takes priority over dot) */
  icon?: React.ReactNode;
}

/* ── Component ───────────────────────────────────────────── */
export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'offline',
      size    = 'sm',
      dot     = false,
      icon,
      children,
      className,
      ...props
    },
    ref,
  ) => (
    <span
      ref={ref}
      className={clsx(
        VARIANT_MAP[variant],
        SIZE_MAP[size],
        className,
      )}
      {...props}
    >
      {/* Left decoration: custom icon > pulse dot */}
      {icon
        ? <span className="shrink-0" aria-hidden>{icon}</span>
        : dot && <span className="badge__dot" aria-hidden />
      }
      {children}
    </span>
  ),
);

Badge.displayName = 'Badge';

/* ── StatusBadge convenience wrapper ─────────────────────── */
/**
 * Maps common operational statuses to the correct Badge variant
 * so callers don't need to translate status strings themselves.
 */
export type OperationalStatus =
  | 'online'
  | 'offline'
  | 'warning'
  | 'fault'
  | 'critical'
  | 'maintenance'
  | 'idle'
  | 'degraded'
  | 'unknown';

const STATUS_VARIANT_MAP: Record<OperationalStatus, BadgeVariant> = {
  online:      'online',
  offline:     'offline',
  warning:     'warning',
  fault:       'fault',
  critical:    'fault',
  maintenance: 'warning',
  idle:        'offline',
  degraded:    'warning',
  unknown:     'offline',
};

const STATUS_LABEL_MAP: Record<OperationalStatus, string> = {
  online:      'Online',
  offline:     'Offline',
  warning:     'Warning',
  fault:       'Fault',
  critical:    'Critical',
  maintenance: 'Maintenance',
  idle:        'Idle',
  degraded:    'Degraded',
  unknown:     'Unknown',
};

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant'> {
  status: OperationalStatus;
  /** Override the display label */
  label?: string;
}

export function StatusBadge({ status, label, ...props }: StatusBadgeProps) {
  return (
    <Badge
      variant={STATUS_VARIANT_MAP[status]}
      dot={status === 'online'}
      {...props}
    >
      {label ?? STATUS_LABEL_MAP[status]}
    </Badge>
  );
}

/* ── CountBadge — numeric notification chip ─────────────── */
export interface CountBadgeProps {
  count: number;
  max?: number;
  variant?: BadgeVariant;
  className?: string;
}

export function CountBadge({ count, max = 99, variant = 'fault', className }: CountBadgeProps) {
  if (count === 0) return null;
  const label = count > max ? `${max}+` : String(count);
  return (
    <span
      className={clsx(
        VARIANT_MAP[variant],
        'flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1 font-display text-2xs font-bold leading-none',
        className,
      )}
      aria-label={`${count} notifications`}
    >
      {label}
    </span>
  );
}
