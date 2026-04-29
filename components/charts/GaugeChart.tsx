'use client';
/**
 * components/charts/GaugeChart.tsx
 * SVG arc gauge for single KPI values — PR, efficiency, confidence.
 * Pure SVG — no Recharts required.
 */

import React, { useEffect, useRef, useState } from 'react';
import { clsx }  from 'clsx';
import { C }     from './shared';

export type GaugeVariant = 'solar' | 'energy' | 'fault' | 'void' | 'auto';

export interface GaugeChartProps {
  /** Value to display (0–1 unless maxValue is set) */
  value:       number;
  maxValue?:   number;
  label?:      string;
  unit?:       string;
  variant?:    GaugeVariant;
  /** Low/high thresholds for auto colour switching */
  warnAt?:     number;
  critAt?:     number;
  size?:       number;
  strokeWidth?: number;
  /** Show tick marks */
  showTicks?:  boolean;
  animated?:   boolean;
  className?:  string;
  /** Sub-label text rendered below value */
  sublabel?:   string;
}

const VARIANT_COLORS: Record<Exclude<GaugeVariant, 'auto'>, string> = {
  solar:  C.solar,
  energy: C.energy,
  fault:  C.fault,
  void:   C.void,
};

function resolveColor(
  value:   number,
  max:     number,
  variant: GaugeVariant,
  warnAt?: number,
  critAt?: number,
): string {
  if (variant !== 'auto') return VARIANT_COLORS[variant];
  const norm = value / max;
  if (critAt !== undefined && norm <= critAt) return C.fault;
  if (warnAt !== undefined && norm <= warnAt) return C.warn;
  return C.energy;
}

export function GaugeChart({
  value, maxValue = 1, label, unit = '', variant = 'auto',
  warnAt, critAt, size = 180, strokeWidth = 14,
  showTicks = true, animated = true, className, sublabel,
}: GaugeChartProps) {
  const cx = size / 2;
  const cy = size / 2;
  const r  = (size - strokeWidth * 2) / 2;

  // Arc spans 220° starting from 200° (bottom-left)
  const startAngle = 200;
  const totalAngle = 220;
  const norm       = Math.min(1, Math.max(0, value / maxValue));

  const [displayed, setDisplayed] = useState(animated ? 0 : norm);
  // PERF: track current animation value in a ref to avoid stale closure in RAF callback
  const displayedRef = useRef(animated ? 0 : norm);

  useEffect(() => {
    if (!animated) { setDisplayed(norm); displayedRef.current = norm; return; }
    // Skip animation if value hasn't changed meaningfully (avoids micro-RAF loops)
    if (Math.abs(norm - displayedRef.current) < 0.005) return;

    let frame: number;
    const start = performance.now();
    const dur   = 700; // reduced from 900ms for snappier feel
    const from  = displayedRef.current;
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (norm - from) * eased;
      displayedRef.current = next;
      setDisplayed(next);
      if (t < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [norm]); // eslint-disable-line

  const color = resolveColor(value, maxValue, variant, warnAt, critAt);

  function polarToXY(angle: number, radius: number) {
    const rad = ((angle - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  }

  function arcPath(sweep: number) {
    const angle = startAngle + sweep * totalAngle;
    const p0    = polarToXY(startAngle, r);
    const p1    = polarToXY(angle, r);
    const large = sweep * totalAngle > 180 ? 1 : 0;
    return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
  }

  // Tick marks at 0%, 25%, 50%, 75%, 100%
  const ticks = showTicks ? [0, 0.25, 0.5, 0.75, 1] : [];

  const displayValue = maxValue === 1
    ? `${(value * 100).toFixed(1)}${unit}`
    : `${value.toFixed(unit === '%' ? 1 : 2)}${unit}`;

  return (
    <div className={clsx('flex flex-col items-center gap-1', className)}>
      <svg width={size} height={size * 0.78} viewBox={`0 0 ${size} ${size * 0.78}`} aria-label={label}>
        {/* Track */}
        <path
          d={arcPath(1)}
          fill="none"
          stroke={C.surface3}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {/* Fill */}
        <path
          d={arcPath(displayed)}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          style={{
            filter: `drop-shadow(0 0 6px ${color}88)`,
            transition: 'stroke 0.3s ease',
          }}
        />
        {/* Ticks */}
        {ticks.map((t) => {
          const angle = startAngle + t * totalAngle;
          const inner = polarToXY(angle, r - strokeWidth / 2 - 2);
          const outer = polarToXY(angle, r + strokeWidth / 2 + 2);
          return (
            <line key={t} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
              stroke={C.muted} strokeWidth={1} />
          );
        })}
        {/* Value text */}
        <text
          x={cx} y={cy + 10}
          textAnchor="middle"
          fontFamily='"Orbitron", system-ui'
          fontSize={size * 0.13}
          fontWeight={700}
          fill={color}
        >
          {displayValue}
        </text>
        {sublabel && (
          <text x={cx} y={cy + 10 + size * 0.09}
            textAnchor="middle"
            fontFamily='"JetBrains Mono", monospace'
            fontSize={size * 0.057}
            fill={C.muted}
          >
            {sublabel}
          </text>
        )}
      </svg>
      {label && (
        <p className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)] text-center">
          {label}
        </p>
      )}
    </div>
  );
}

export default GaugeChart;
