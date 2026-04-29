'use client';
/**
 * components/charts/shared.tsx
 * Shared primitives — tooltip, gradient defs, empty state, theme palette.
 * Imported by every chart component.
 */

import React from 'react';
import type { TooltipProps } from 'recharts';

/* ── Design token hex values (matches globals.css + tailwind.config) ── */
export const C = {
  solar:    '#f59e0b',
  solarLt:  '#fbbf24',
  energy:   '#10b981',
  energyLt: '#34d399',
  fault:    '#f43f5e',
  faultLt:  '#fb7185',
  warn:     '#f97316',
  void:     '#5c7cfa',
  voidLt:   '#818cf8',
  muted:    '#475569',
  surface2: '#111827',
  surface3: '#1a2235',
  surface4: '#1f2d42',
  border:   'rgba(255,255,255,0.08)',
  text:     '#f1f5f9',
  textSec:  '#94a3b8',
} as const;

export const FAULT_HEX: Record<string, string> = {
  none:           C.energy,
  soiling:        C.solar,
  shading:        C.void,
  micro_crack:    C.fault,
  hot_spot:       '#ef4444',
  pid_effect:     C.warn,
  bypass_diode:   '#fb923c',
  string_open:    '#dc2626',
  string_short:   '#991b1b',
  delamination:   '#d97706',
  snail_trail:    '#ca8a04',
  inverter_fault: C.voidLt,
  weather_event:  '#67e8f9',
  unknown_fault:  C.muted,
};

/* ── Custom Tooltip ─────────────────────────────────────────── */
export interface ChartTooltipPayloadItem {
  name:  string;
  value: number | string;
  color: string;
  unit?: string;
}

export interface ChartTooltipProps {
  label?:   string;
  payload?: ChartTooltipPayloadItem[];
  active?:  boolean;
  unit?:    string;
  formatter?: (v: number, name: string) => string;
}

export function ChartTooltip({ active, payload, label, unit, formatter }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background:  'rgba(17,24,39,0.95)',
        border:      '1px solid rgba(255,255,255,0.10)',
        borderRadius: 10,
        padding:     '8px 12px',
        backdropFilter: 'blur(12px)',
        boxShadow:   '0 8px 32px rgba(0,0,0,0.5)',
        fontFamily:  '"JetBrains Mono", monospace',
        fontSize:    11,
        minWidth:    120,
      }}
    >
      {label && (
        <p style={{ color: C.textSec, marginBottom: 6, fontSize: 10, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          {label}
        </p>
      )}
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: C.text }}>
          <span style={{ color: p.color, maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {p.name}
          </span>
          <span style={{ fontWeight: 600, color: p.color }}>
            {formatter ? formatter(p.value as number, p.name) : `${p.value}${unit ?? p.unit ?? ''}`}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ── SVG gradient definitions ───────────────────────────────── */
export function ChartGradients() {
  return (
    <defs>
      <linearGradient id="gradSolar" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stopColor={C.solar}  stopOpacity={0.35} />
        <stop offset="100%" stopColor={C.solar}  stopOpacity={0.01} />
      </linearGradient>
      <linearGradient id="gradEnergy" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stopColor={C.energy} stopOpacity={0.35} />
        <stop offset="100%" stopColor={C.energy} stopOpacity={0.01} />
      </linearGradient>
      <linearGradient id="gradFault" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stopColor={C.fault}  stopOpacity={0.35} />
        <stop offset="100%" stopColor={C.fault}  stopOpacity={0.01} />
      </linearGradient>
      <linearGradient id="gradVoid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"   stopColor={C.void}   stopOpacity={0.35} />
        <stop offset="100%" stopColor={C.void}   stopOpacity={0.01} />
      </linearGradient>
    </defs>
  );
}

/* ── Empty state ────────────────────────────────────────────── */
export function ChartEmpty({ message = 'Awaiting data…' }: { message?: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100%', gap: 8,
      color: C.muted, fontFamily: '"JetBrains Mono", monospace', fontSize: 12,
    }}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth={1.5}>
        <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" strokeLinecap="round" />
      </svg>
      {message}
    </div>
  );
}

/* ── Axis tick styles ───────────────────────────────────────── */
export const AXIS_STYLE = {
  tick:     { fill: C.muted, fontSize: 10, fontFamily: '"JetBrains Mono", monospace' },
  line:     { stroke: C.border },
  grid:     { stroke: C.border, strokeDasharray: '4 4' },
  cartesian: { stroke: C.border },
};

/* ── Shared container style ─────────────────────────────────── */
export function chartContainerStyle(height: number | string = 260): React.CSSProperties {
  return { width: '100%', height, minHeight: 120 };
}

/* ── Time label formatter ───────────────────────────────────── */
export function fmtTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function fmtShortTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
