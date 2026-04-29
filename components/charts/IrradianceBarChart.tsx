'use client';
/**
 * components/charts/IrradianceBarChart.tsx
 * Grouped / single bar chart for irradiance (GHI, POA, DHI)
 * over a time window — ideal for daily irradiance profiles.
 */

import React from 'react';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { C, ChartTooltip, ChartGradients, AXIS_STYLE, ChartEmpty, chartContainerStyle, fmtShortTime } from './shared';

export interface IrradianceDataPoint {
  timestampMs:     number;
  ghiWm2?:         number;
  poaWm2?:         number;
  dhiWm2?:         number;
  cloudCoverIndex?: number;
}

export interface IrradianceBarChartProps {
  data:         IrradianceDataPoint[];
  height?:      number;
  series?:      Array<'ghiWm2' | 'poaWm2' | 'dhiWm2'>;
  /** Show cloud cover as a line on secondary axis */
  showCloud?:   boolean;
  showLegend?:  boolean;
  animated?:    boolean;
  className?:   string;
}

const SERIES_CFG = {
  ghiWm2: { label: 'GHI',  color: C.solar,   opacity: 0.85 },
  poaWm2: { label: 'POA',  color: C.energy,  opacity: 0.80 },
  dhiWm2: { label: 'DHI',  color: C.void,    opacity: 0.70 },
} as const;

export function IrradianceBarChart({
  data,
  height    = 240,
  series    = ['ghiWm2', 'poaWm2'],
  showCloud = true,
  showLegend = true,
  animated  = true,
  className,
}: IrradianceBarChartProps) {
  if (!data?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: showCloud ? 40 : 16, left: 0, bottom: 0 }}>
          <ChartGradients />
          <CartesianGrid stroke={C.border} strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="timestampMs"
            tickFormatter={fmtShortTime}
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            minTickGap={60}
          />
          {/* Primary Y — irradiance W/m² */}
          <YAxis
            yAxisId="irr"
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            domain={[0, 'auto']}
            tickFormatter={(v) => `${v}`}
            label={{ value: 'W/m²', angle: -90, position: 'insideLeft', fill: C.muted, fontSize: 10, fontFamily: '"JetBrains Mono", monospace', dx: -2 }}
            width={48}
          />
          {/* Secondary Y — cloud cover 0–1 */}
          {showCloud && (
            <YAxis
              yAxisId="cloud"
              orientation="right"
              tick={{ ...AXIS_STYLE.tick, fontSize: 9 }}
              axisLine={false} tickLine={false}
              domain={[0, 1]}
              tickFormatter={(v) => `${Math.round(v * 100)}%`}
              width={36}
            />
          )}
          <Tooltip
            content={
              <ChartTooltip
                formatter={(v, name) =>
                  name === 'Cloud' ? `${(v * 100).toFixed(0)}%` : `${v.toFixed(0)} W/m²`
                }
              />
            }
            labelFormatter={(ms) => fmtShortTime(ms as number)}
          />
          {showLegend && (
            <Legend wrapperStyle={{ fontSize: 11, fontFamily: '"JetBrains Mono", monospace', color: C.textSec, paddingTop: 6 }} />
          )}
          {series.map((s) => {
            const cfg = SERIES_CFG[s];
            return (
              <Bar
                key={s}
                yAxisId="irr"
                dataKey={s}
                name={cfg.label}
                fill={cfg.color}
                fillOpacity={cfg.opacity}
                radius={[3, 3, 0, 0]}
                maxBarSize={18}
                isAnimationActive={animated}
                animationDuration={700}
                animationEasing="ease-out"
              />
            );
          })}
          {showCloud && (
            <Line
              yAxisId="cloud"
              type="monotone"
              dataKey="cloudCoverIndex"
              name="Cloud"
              stroke={C.muted}
              strokeWidth={1.5}
              dot={false}
              strokeDasharray="4 3"
              activeDot={{ r: 3, fill: C.muted, strokeWidth: 0 }}
              isAnimationActive={animated}
              animationDuration={900}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export default IrradianceBarChart;
