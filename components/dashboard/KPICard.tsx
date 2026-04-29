'use client';
/**
 * components/dashboard/KPICard.tsx
 * Single animated KPI metric tile for the dashboard top row.
 */

import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';

export type KPIVariant = 'solar' | 'energy' | 'fault' | 'void' | 'warn' | 'neutral';

const VARIANT_STYLES: Record<KPIVariant, { border: string; glow: string; value: string; icon: string }> = {
  solar:   { border: 'border-solar-500/30',  glow: 'shadow-[0_0_24px_rgba(245,158,11,0.18)]',  value: 'text-solar-400',  icon: 'bg-solar-500/10 border-solar-500/20 text-solar-400' },
  energy:  { border: 'border-energy-500/30', glow: 'shadow-[0_0_24px_rgba(16,185,129,0.18)]',  value: 'text-energy-400', icon: 'bg-energy-500/10 border-energy-500/20 text-energy-400' },
  fault:   { border: 'border-fault-500/30',  glow: 'shadow-[0_0_24px_rgba(244,63,94,0.18)]',   value: 'text-fault-400',  icon: 'bg-fault-500/10 border-fault-500/20 text-fault-400' },
  void:    { border: 'border-void-400/30',   glow: 'shadow-[0_0_24px_rgba(92,124,250,0.18)]',  value: 'text-void-300',   icon: 'bg-void-500/10 border-void-400/20 text-void-300' },
  warn:    { border: 'border-warn-500/30',   glow: 'shadow-[0_0_24px_rgba(249,115,22,0.18)]',  value: 'text-warn-400',   icon: 'bg-warn-500/10 border-warn-500/20 text-warn-400' },
  neutral: { border: 'border-[var(--border-subtle)]', glow: '', value: 'text-[var(--text-primary)]', icon: 'bg-[var(--surface-3)] border-[var(--border-subtle)] text-[var(--text-muted)]' },
};

/* ── Animated number counter ────────────────────────────────── */
function useCountUp(target: number, decimals = 1, duration = 700): string {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const fromRef = useRef(0);

  useEffect(() => {
    fromRef.current = current;
    startRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const animate = (now: number) => {
      if (!startRef.current) startRef.current = now;
      const t = Math.min(1, (now - startRef.current) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setCurrent(fromRef.current + (target - fromRef.current) * eased);
      if (t < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target]); // eslint-disable-line

  return current.toFixed(decimals);
}

export interface KPICardProps {
  id?:          string;
  label:        string;
  value:        number;
  unit?:        string;
  decimals?:    number;
  variant?:     KPIVariant;
  icon?:        React.ReactNode;
  trend?:       number;       // positive = good, negative = bad
  trendUnit?:   string;
  subtext?:     string;
  loading?:     boolean;
  className?:   string;
  /** Small spark-line data (last N values) */
  sparkData?:   number[];
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 80; const h = 28;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={w} height={h} className="opacity-70">
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KPICard({
  id, label, value, unit = '', decimals = 1, variant = 'neutral',
  icon, trend, trendUnit = '', subtext, loading = false, className, sparkData,
}: KPICardProps) {
  const styles     = VARIANT_STYLES[variant];
  const displayed  = useCountUp(value, decimals);

  const trendPos = trend !== undefined && trend >= 0;
  const trendColor = trend === undefined ? '' : trendPos ? 'text-energy-400' : 'text-fault-400';
  const trendArrow = trend === undefined ? '' : trendPos ? '▲' : '▼';

  const sparkColor =
    variant === 'energy' ? '#34d399'
    : variant === 'solar' ? '#f59e0b'
    : variant === 'fault' ? '#fb7185'
    : variant === 'void'  ? '#818cf8'
    : '#94a3b8';

  return (
    <article
      id={id}
      aria-label={label}
      className={clsx(
        'relative overflow-hidden rounded-xl border bg-[var(--surface-2)] p-5',
        'transition-all duration-300 hover:scale-[1.02] hover:bg-[var(--surface-3)]',
        'animate-slide-in-up',
        styles.border,
        styles.glow,
        className,
      )}
    >
      {/* Subtle radial highlight */}
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-10 blur-xl"
        style={{ background: sparkColor }}
      />

      {/* Header row */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <span className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)] leading-tight">
          {label}
        </span>
        {icon && (
          <span className={clsx('shrink-0 rounded-lg border p-1.5 text-sm', styles.icon)}>
            {icon}
          </span>
        )}
      </div>

      {/* Value */}
      {loading ? (
        <div className="h-9 w-24 animate-pulse rounded-md bg-[var(--surface-3)]" />
      ) : (
        <div className="flex items-baseline gap-1.5">
          <span className={clsx('font-display text-3xl font-bold tabular-nums', styles.value)}>
            {displayed}
          </span>
          {unit && (
            <span className="font-mono text-xs text-[var(--text-muted)]">{unit}</span>
          )}
        </div>
      )}

      {/* Trend + sparkline row */}
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="space-y-0.5">
          {trend !== undefined && (
            <span className={clsx('font-mono text-xs', trendColor)}>
              {trendArrow} {Math.abs(trend).toFixed(1)}{trendUnit} vs prev
            </span>
          )}
          {subtext && (
            <p className="font-mono text-2xs text-[var(--text-muted)] truncate max-w-[140px]">{subtext}</p>
          )}
        </div>
        {sparkData && <Sparkline data={sparkData} color={sparkColor} />}
      </div>
    </article>
  );
}

export default KPICard;
