import * as React from 'react';
import { clsx } from 'clsx';

/* ══════════════════════════════════════════════════════════
   LoadingSpinner — Flexible spinner for async states
   ══════════════════════════════════════════════════════════ */

export type SpinnerVariant = 'solar' | 'energy' | 'fault' | 'neutral';
export type SpinnerSize   = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/* ── Size → Tailwind dims ────────────────────────────────── */
const SIZE_MAP: Record<SpinnerSize, { outer: string; ring: string; inner?: string }> = {
  xs: { outer: 'h-3 w-3',   ring: 'border-2' },
  sm: { outer: 'h-5 w-5',   ring: 'border-2' },
  md: { outer: 'h-8 w-8',   ring: 'border-[3px]' },
  lg: { outer: 'h-12 w-12', ring: 'border-4' },
  xl: { outer: 'h-16 w-16', ring: 'border-4', inner: 'h-8 w-8' },
};

/* ── Variant → color ─────────────────────────────────────── */
const COLOR_MAP: Record<SpinnerVariant, { track: string; spin: string }> = {
  solar:   { track: 'border-solar-500/20',  spin: 'border-t-solar-400' },
  energy:  { track: 'border-energy-500/20', spin: 'border-t-energy-400' },
  fault:   { track: 'border-fault-500/20',  spin: 'border-t-fault-400' },
  neutral: { track: 'border-[var(--border-default)]', spin: 'border-t-[var(--text-secondary)]' },
};

/* ── Props ──────────────────────────────────────────────── */
export interface LoadingSpinnerProps {
  variant?: SpinnerVariant;
  size?: SpinnerSize;
  /** Accessible label for screen readers */
  label?: string;
  className?: string;
}

/* ── Ring Spinner ────────────────────────────────────────── */
export function LoadingSpinner({
  variant  = 'solar',
  size     = 'md',
  label    = 'Loading…',
  className,
}: LoadingSpinnerProps) {
  const { outer, ring } = SIZE_MAP[size];
  const { track, spin }  = COLOR_MAP[variant];

  return (
    <span
      role="status"
      aria-label={label}
      className={clsx('inline-block', className)}
    >
      <span
        className={clsx(
          'block rounded-full animate-spin',
          outer, ring, track, spin,
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/* ── Pulse Dots Spinner ──────────────────────────────────── */
export interface PulseDotsProps {
  variant?: SpinnerVariant;
  label?: string;
  className?: string;
}

const DOT_COLOR: Record<SpinnerVariant, string> = {
  solar:   'bg-solar-400',
  energy:  'bg-energy-400',
  fault:   'bg-fault-400',
  neutral: 'bg-[var(--text-secondary)]',
};

export function PulseDots({ variant = 'solar', label = 'Loading…', className }: PulseDotsProps) {
  return (
    <span role="status" aria-label={label} className={clsx('inline-flex items-center gap-1', className)}>
      {[0, 160, 320].map((delay, i) => (
        <span
          key={i}
          className={clsx('h-1.5 w-1.5 rounded-full animate-bounce', DOT_COLOR[variant])}
          style={{ animationDelay: `${delay}ms`, animationDuration: '0.8s' }}
        />
      ))}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/* ── Full-page Loading overlay ───────────────────────────── */
export interface PageLoaderProps {
  message?: string;
  variant?: SpinnerVariant;
}

export function PageLoader({ message = 'Loading system data…', variant = 'solar' }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-[var(--surface-1)]"
    >
      {/* Decorative rings */}
      <div className="relative flex items-center justify-center">
        {/* Outer orbit ring */}
        <span className="absolute h-24 w-24 rounded-full border border-solar-500/20 animate-spin" style={{ animationDuration: '3s' }} />
        {/* Mid ring */}
        <span className="absolute h-16 w-16 rounded-full border border-solar-500/30 animate-spin" style={{ animationDuration: '2s', animationDirection: 'reverse' }} />
        {/* Center spinner */}
        <LoadingSpinner variant={variant} size="lg" label={message} />
      </div>

      {/* Message */}
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="font-display text-sm font-semibold text-[var(--text-primary)] tracking-wide">
          SMART SOLAR GUARDIAN
        </p>
        <p className="font-mono text-xs text-[var(--text-muted)] animate-pulse">
          {message}
        </p>
      </div>

      {/* Dot progress */}
      <PulseDots variant={variant} />
    </div>
  );
}

/* ── Inline skeleton shimmer row ─────────────────────────── */
export interface SkeletonProps {
  className?: string;
  rows?: number;
  rowHeights?: string[]; // e.g. ['h-4', 'h-3', 'h-3']
}

export function Skeleton({ className, rows = 1, rowHeights }: SkeletonProps) {
  const heights = rowHeights ?? Array(rows).fill('h-4');
  return (
    <div className={clsx('space-y-2', className)} aria-busy="true" aria-label="Loading">
      {heights.map((h, i) => (
        <div key={i} className={clsx('skeleton rounded', h)} />
      ))}
    </div>
  );
}

/* ── Card skeleton (full card placeholder) ───────────────── */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={clsx('card', className)} aria-busy="true" aria-label="Loading card">
      <Skeleton rowHeights={['h-3 w-24', 'h-8 w-32', 'h-3 w-40', 'h-3 w-28']} />
    </div>
  );
}
