'use client';

/**
 * components/analytics/ComparativeChart.tsx
 * A dual-bar or scatter chart wrapper to compare panel performance.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, Cell,
} from 'recharts';
import { C, ChartTooltip, AXIS_STYLE, chartContainerStyle } from '@/components/charts/shared';
import type { PanelTwin } from '@/types/twin';

export interface ComparativeChartProps {
  twins: PanelTwin[];
  className?: string;
}

export function ComparativeChart({ twins, className }: ComparativeChartProps) {
  // Extract data: Top 10 vs Bottom 10 panels based on PR
  const sorted = [...twins].sort((a, b) => b.metrics.performanceRatio - a.metrics.performanceRatio);
  
  // Just show top 8 and bottom 8 if there are enough, else all
  let displayData = sorted;
  if (sorted.length > 16) {
    displayData = [...sorted.slice(0, 8), ...sorted.slice(-8)];
  }

  const chartData = displayData.map((t) => ({
    label: t.panelId.replace('PNL-', ''),
    pr: Number((t.metrics.performanceRatio * 100).toFixed(1)),
    eff: Number((t.metrics.efficiencyActual * 100).toFixed(1)),
  }));

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="Comparative Fleet Performance" description="Performance Ratio (%) across panels" />
      <div style={chartContainerStyle(320)} className="p-4 pt-0 mt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid stroke={C.border} strokeDasharray="4 4" vertical={false} />
            <XAxis 
              dataKey="label" 
              tick={AXIS_STYLE.tick} 
              axisLine={false} 
              tickLine={false} 
            />
            <YAxis 
              tick={AXIS_STYLE.tick} 
              axisLine={false} 
              tickLine={false} 
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip 
              content={<ChartTooltip unit="%" />} 
              cursor={{ fill: 'rgba(255,255,255,0.05)' }} 
            />
            <Bar 
              dataKey="pr" 
              name="Performance Ratio" 
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
              animationDuration={800}
            >
              {chartData.map((entry, index) => {
                const color = entry.pr < 75 ? C.fault : (entry.pr > 85 ? C.energy : C.solar);
                return <Cell key={`cell-${index}`} fill={color} fillOpacity={0.85} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
