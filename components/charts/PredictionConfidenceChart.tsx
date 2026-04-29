'use client';
/**
 * components/charts/PredictionConfidenceChart.tsx
 * Radial bar + stacked bar hybrid showing per-fault-class
 * probability distribution from a PredictionResult.
 * Two views: "probability bars" + "confidence timeline".
 */

import React, { useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell, ReferenceLine,
  RadialBarChart, RadialBar, Legend,
} from 'recharts';
import { clsx }                from 'clsx';
import { C, ChartTooltip, FAULT_HEX, AXIS_STYLE, ChartEmpty, chartContainerStyle, fmtShortTime } from './shared';
import type { FaultClassProbability } from '@/types/ai';

/* ── Probability distribution bar chart ────────────────────── */

export interface ProbabilityBarChartProps {
  probabilities:  FaultClassProbability[];
  predictedFault: string;
  height?:        number;
  onBarClick?:    (ft: string) => void;
  className?:     string;
}

function faultLabel(ft: string) {
  return ft.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ProbabilityBarChart({
  probabilities, predictedFault, height = 280, onBarClick, className,
}: ProbabilityBarChartProps) {
  if (!probabilities?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  const sorted = [...probabilities]
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 10)
    .map((p) => ({ ...p, label: faultLabel(p.faultType), pct: +(p.probability * 100).toFixed(2) }));

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={sorted}
          layout="vertical"
          margin={{ top: 4, right: 52, left: 4, bottom: 4 }}
          onClick={(e) => {
            if (e?.activePayload?.[0] && onBarClick) {
              onBarClick((e.activePayload[0].payload as { faultType: string }).faultType);
            }
          }}
          style={{ cursor: onBarClick ? 'pointer' : undefined }}
        >
          <CartesianGrid stroke={C.border} strokeDasharray="4 4" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ ...AXIS_STYLE.tick, fontSize: 10 }}
            axisLine={false} tickLine={false}
            width={100}
          />
          <Tooltip
            content={<ChartTooltip unit="%" formatter={(v) => `${v.toFixed(2)}%`} />}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />
          {/* 50% reference */}
          <ReferenceLine x={50} stroke={C.muted} strokeDasharray="4 3" />
          <Bar dataKey="pct" name="Probability" radius={[0, 6, 6, 0]} maxBarSize={24} animationDuration={700} animationEasing="ease-out" isAnimationActive={false}>
            {sorted.map((entry) => {
              const color  = FAULT_HEX[entry.faultType] ?? C.muted;
              const isTop  = entry.faultType === predictedFault;
              return (
                <Cell
                  key={entry.faultType}
                  fill={color}
                  fillOpacity={isTop ? 1 : 0.35}
                  style={{ filter: isTop ? `drop-shadow(0 0 5px ${color}88)` : undefined }}
                />
              );
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Confidence timeline ────────────────────────────────────── */

export interface ConfidencePoint {
  timestampMs:   number;
  confidence:    number;   // 0–1 calibrated
  anomalyScore?: number;   // 0–1
  isFault?:      boolean;
}

export interface ConfidenceTimelineProps {
  data:       ConfidencePoint[];
  height?:    number;
  className?: string;
}

export function ConfidenceTimeline({ data, height = 180, className }: ConfidenceTimelineProps) {
  if (!data?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={C.border} strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="timestampMs"
            tickFormatter={fmtShortTime}
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            minTickGap={80}
          />
          <YAxis
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            domain={[0, 1]}
            tickFormatter={(v) => `${Math.round(v * 100)}%`}
            width={38}
          />
          <Tooltip
            content={
              <ChartTooltip
                formatter={(v, name) => `${(v * 100).toFixed(1)}%`}
              />
            }
            labelFormatter={(ms) => fmtShortTime(ms as number)}
          />
          <ReferenceLine y={0.75} stroke={C.solar} strokeDasharray="5 3"
            label={{ value: 'High', fill: C.solar, fontSize: 9, fontFamily: '"JetBrains Mono", monospace' }} />
          <ReferenceLine y={0.50} stroke={C.muted} strokeDasharray="3 4" />
          <Bar dataKey="confidence" name="Confidence" maxBarSize={14} radius={[3, 3, 0, 0]} animationDuration={700} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.isFault ? C.fault : C.energy}
                fillOpacity={0.85}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Combined tabbed component ──────────────────────────────── */

export interface PredictionConfidenceChartProps {
  probabilities?:  FaultClassProbability[];
  predictedFault?: string;
  timeline?:       ConfidencePoint[];
  height?:         number;
  onFaultSelect?:  (ft: string) => void;
  className?:      string;
}

type Tab = 'distribution' | 'timeline';

export function PredictionConfidenceChart({
  probabilities, predictedFault = 'none', timeline,
  height = 300, onFaultSelect, className,
}: PredictionConfidenceChartProps) {
  const [tab, setTab] = useState<Tab>(probabilities?.length ? 'distribution' : 'timeline');
  const tabs: { id: Tab; label: string; disabled: boolean }[] = [
    { id: 'distribution', label: 'Probability',  disabled: !probabilities?.length },
    { id: 'timeline',     label: 'Confidence',   disabled: !timeline?.length },
  ];

  return (
    <div className={clsx('w-full', className)}>
      {/* Tab bar */}
      <div className="mb-3 flex gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`pred-chart-tab-${t.id}`}
            disabled={t.disabled}
            onClick={() => setTab(t.id)}
            className={clsx(
              'rounded-md px-3 py-1 font-mono text-xs transition-all duration-150 focus:outline-none',
              tab === t.id
                ? 'bg-[var(--surface-4)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
              t.disabled && 'opacity-30 cursor-not-allowed',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'distribution' && probabilities && (
        <ProbabilityBarChart
          probabilities={probabilities}
          predictedFault={predictedFault}
          height={height}
          onBarClick={onFaultSelect}
        />
      )}
      {tab === 'timeline' && timeline && (
        <ConfidenceTimeline data={timeline} height={height} />
      )}
    </div>
  );
}

export default PredictionConfidenceChart;
