'use client';
/**
 * components/charts/FaultHistogramChart.tsx
 * Horizontal bar chart showing fault type counts across the fleet.
 */

import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell, LabelList,
} from 'recharts';
import { C, ChartTooltip, FAULT_HEX, AXIS_STYLE, ChartEmpty, chartContainerStyle } from './shared';

export interface FaultBucket {
  faultType:  string;
  count:      number;
  panelIds?:  string[];
}

export interface FaultHistogramChartProps {
  data:           FaultBucket[];
  height?:        number;
  /** Highlight a specific fault type */
  highlighted?:   string;
  onBarClick?:    (bucket: FaultBucket) => void;
  animated?:      boolean;
  className?:     string;
}

function faultLabel(ft: string): string {
  return ft.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function FaultHistogramChart({
  data, height = 280, highlighted, onBarClick, animated = true, className,
}: FaultHistogramChartProps) {
  if (!data?.length) return <div style={chartContainerStyle(height)}><ChartEmpty /></div>;

  // Sort by count descending, exclude zero
  const sorted = [...data]
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  // Map fault type → display label for Y axis
  const display = sorted.map((d) => ({ ...d, label: faultLabel(d.faultType) }));

  return (
    <div style={chartContainerStyle(height)} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={display}
          layout="vertical"
          margin={{ top: 4, right: 40, left: 4, bottom: 4 }}
          onClick={(e) => {
            if (e?.activePayload?.[0] && onBarClick) {
              onBarClick(e.activePayload[0].payload as FaultBucket);
            }
          }}
          style={{ cursor: onBarClick ? 'pointer' : undefined }}
        >
          <CartesianGrid stroke={C.border} strokeDasharray="4 4" horizontal={false} />
          <XAxis
            type="number"
            tick={AXIS_STYLE.tick}
            axisLine={false} tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ ...AXIS_STYLE.tick, fontSize: 10 }}
            axisLine={false} tickLine={false}
            width={100}
          />
          <Tooltip
            content={
              <ChartTooltip
                unit=" panels"
                formatter={(v, n) => `${v} panel${v === 1 ? '' : 's'}`}
              />
            }
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />
          <Bar
            dataKey="count"
            name="Panels"
            radius={[0, 6, 6, 0]}
            isAnimationActive={animated}
            animationDuration={800}
            animationEasing="ease-out"
            maxBarSize={28}
          >
            {display.map((entry) => {
              const color   = FAULT_HEX[entry.faultType] ?? C.muted;
              const isHigh  = highlighted === entry.faultType;
              return (
                <Cell
                  key={entry.faultType}
                  fill={color}
                  fillOpacity={isHigh ? 1 : (highlighted ? 0.4 : 0.85)}
                  style={{
                    filter: isHigh ? `drop-shadow(0 0 6px ${color})` : undefined,
                    transition: 'fill-opacity 0.25s ease',
                  }}
                />
              );
            })}
            <LabelList
              dataKey="count"
              position="right"
              style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 11, fill: C.textSec }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default FaultHistogramChart;
