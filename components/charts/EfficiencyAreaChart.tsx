'use client';
/**
 * components/charts/EfficiencyAreaChart.tsx
 * Stacked / overlapping area chart for performance ratio,
 * efficiency, and degradation over time.
 */

import React from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import {
  C, ChartTooltip, ChartGradients, ChartEmpty, AXIS_STYLE, fmtShortTime, chartContainerStyle,
} from './shared';

export interface EfficiencyDataPoint {
  timestampMs:      number;
  performanceRatio?: number;
  efficiencyActual?: number;
  degradationPct?:   number;
  [key: string]:    number | undefined;
}

export interface EfficiencyAreaChartProps {
  data:            EfficiencyDataPoint[];
  height?:         number;
  /** Which series to render */
  series?:         Array<'performanceRatio' | 'efficiencyActual' | 'degradationPct'>;
  showLegend?:     boolean;
  animationDuration?: number;
  className?:      string;
}

const SERIES_CONFIG = {
  performanceRatio: { label: 'Perf. Ratio', color: C.energy,  grad: 'url(#gradEnergy)', unit: '' },
  efficiencyActual: { label: 'Efficiency',  color: C.solar,   grad: 'url(#gradSolar)',  unit: '' },
  degradationPct:   { label: 'Degradation', color: C.fault,   grad: 'url(#gradFault)',  unit: '%' },
} as const;

export function EfficiencyAreaChart({
  data,
  height = 240,
  series = ['performanceRatio', 'efficiencyActual'],
  showLegend = true,
  animationDuration = 900,
  className,
}: EfficiencyAreaChartProps) {
  if (!data?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  const isDeg = series.includes('degradationPct');
  const yDomain: [number | 'auto', number | 'auto'] = isDeg ? [0, 'auto'] : [0, 1];

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <ChartGradients />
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
            tickFormatter={(v) => isDeg ? `${v.toFixed(1)}%` : v.toFixed(2)}
            width={44}
          />
          <Tooltip
            content={
              <ChartTooltip
                formatter={(v, name) => {
                  const key = Object.entries(SERIES_CONFIG).find(([, c]) => c.label === name)?.[0];
                  const unit = key ? SERIES_CONFIG[key as keyof typeof SERIES_CONFIG].unit : '';
                  return unit === '%' ? `${v.toFixed(2)}%` : v.toFixed(4);
                }}
              />
            }
            labelFormatter={(ms) => fmtShortTime(ms as number)}
          />
          {showLegend && (
            <Legend wrapperStyle={{ fontSize: 11, fontFamily: '"JetBrains Mono", monospace', color: C.textSec, paddingTop: 8 }} />
          )}
          {/* PR=0.80 warning line */}
          {series.includes('performanceRatio') && (
            <ReferenceLine y={0.80} stroke={C.warn} strokeDasharray="5 3"
              label={{ value: 'PR warn', fill: C.warn, fontSize: 9, fontFamily: '"JetBrains Mono", monospace' }} />
          )}
          {series.map((s) => {
            const cfg = SERIES_CONFIG[s];
            return (
              <Area
                key={s}
                type="monotone"
                dataKey={s}
                name={cfg.label}
                stroke={cfg.color}
                strokeWidth={2}
                fill={cfg.grad}
                dot={false}
                activeDot={{ r: 4, fill: cfg.color, strokeWidth: 0 }}
                animationDuration={animationDuration}
                animationEasing="ease-out"
                isAnimationActive={false}
              />
            );
          })}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default EfficiencyAreaChart;
