'use client';
/**
 * components/charts/EnergyLineChart.tsx
 * Multi-line chart for DC power / energy over time.
 * Props accept generic { timestampMs, [key]: number } series data.
 */

import React, { useId } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import {
  C, ChartTooltip, ChartGradients, ChartEmpty, AXIS_STYLE, fmtShortTime, chartContainerStyle,
} from './shared';

export interface EnergyLine {
  key:    string;
  label:  string;
  color:  string;
  unit?:  string;
  dashed?: boolean;
}

export interface EnergyDataPoint {
  timestampMs: number;
  [key: string]: number;
}

export interface EnergyLineChartProps {
  data:        EnergyDataPoint[];
  lines:       EnergyLine[];
  height?:     number;
  unit?:       string;
  /** Optional horizontal reference line (e.g. rated power) */
  refValue?:   number;
  refLabel?:   string;
  yDomain?:    [number | 'auto', number | 'auto'];
  showLegend?: boolean;
  animationDuration?: number;
  className?:  string;
}

export function EnergyLineChart({
  data, lines, height = 260, unit = 'W',
  refValue, refLabel, yDomain = [0, 'auto'],
  showLegend = true, animationDuration = 800, className,
}: EnergyLineChartProps) {
  const id = useId();
  if (!data?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <defs>
            {lines.map((l) => (
              <filter key={l.key} id={`glow-${id}-${l.key}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            ))}
          </defs>

          <CartesianGrid stroke={C.border} strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="timestampMs"
            tickFormatter={fmtShortTime}
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            minTickGap={60}
          />
          <YAxis
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            domain={yDomain}
            tickFormatter={(v) => `${v}`}
            width={42}
          />
          <Tooltip
            content={
              <ChartTooltip
                unit={unit}
                formatter={(v, n) => {
                  const line = lines.find((l) => l.label === n);
                  return `${v.toFixed(1)} ${line?.unit ?? unit}`;
                }}
              />
            }
            labelFormatter={(ms) => fmtShortTime(ms as number)}
          />
          {showLegend && (
            <Legend
              wrapperStyle={{
                fontSize: 11, fontFamily: '"JetBrains Mono", monospace',
                color: C.textSec, paddingTop: 8,
              }}
            />
          )}
          {refValue !== undefined && (
            <ReferenceLine
              y={refValue}
              stroke={C.muted}
              strokeDasharray="6 3"
              label={{ value: refLabel ?? 'Rated', fill: C.muted, fontSize: 10, fontFamily: '"JetBrains Mono", monospace' }}
            />
          )}
          {lines.map((l) => (
            <Line
              key={l.key}
              type="monotone"
              dataKey={l.key}
              name={l.label}
              stroke={l.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: l.color, strokeWidth: 0 }}
              strokeDasharray={l.dashed ? '6 3' : undefined}
              animationDuration={animationDuration}
              animationEasing="ease-out"
              isAnimationActive={false}
              filter={`url(#glow-${id}-${l.key})`}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default EnergyLineChart;
