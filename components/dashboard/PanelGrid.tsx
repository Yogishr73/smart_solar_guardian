'use client';

/**
 * components/dashboard/PanelGrid.tsx
 * Wraps the HeatmapGrid with logic to map twin metrics into heatmap cells.
 */

import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { HeatmapGrid, HeatmapCell, HeatmapColorScale } from '@/components/charts/HeatmapGrid';
import type { PanelTwin } from '@/types/twin';

export interface PanelGridProps {
  twins: PanelTwin[];
  isLoading: boolean;
  onPanelClick?: (panelId: string) => void;
  className?: string;
}

export function PanelGrid({ twins, isLoading, onPanelClick, className }: PanelGridProps) {
  const [metric, setMetric] = useState<'performanceRatio' | 'powerDcW' | 'cellTempC' | 'aiAnomalyScore' | 'faultType'>('performanceRatio');

  const getMetricData = (twin: PanelTwin): { value: number; rawValue?: number; unit?: string } => {
    switch (metric) {
      case 'performanceRatio':
        return { value: twin.metrics.performanceRatio, rawValue: twin.metrics.performanceRatio, unit: '' };
      case 'powerDcW':
        // Normalize against rated power (assume ~350W for max if not available in spec)
        const maxPower = twin.spec?.ratedPowerW ?? 350;
        return { value: Math.min(1, twin.metrics.powerDcW / maxPower), rawValue: twin.metrics.powerDcW, unit: 'W' };
      case 'cellTempC':
        // Normalize 20C-80C to 0-1
        const temp = twin.metrics.cellTempC;
        return { value: Math.max(0, Math.min(1, (temp - 20) / 60)), rawValue: temp, unit: '°C' };
      case 'aiAnomalyScore':
        return { value: twin.metrics.aiAnomalyScore ?? 0, rawValue: twin.metrics.aiAnomalyScore ?? 0, unit: '' };
      case 'faultType':
      default:
        return { value: 0 };
    }
  };

  const cells: HeatmapCell[] = twins.map((t) => {
    const data = getMetricData(t);
    return {
      panelId: t.panelId,
      label: t.panelId.replace('PNL-', ''),
      value: data.value,
      rawValue: data.rawValue,
      unit: data.unit,
      status: t.metrics.operationalStatus,
      faultType: t.metrics.faultType,
    };
  });

  const getColorScale = (): HeatmapColorScale => {
    switch (metric) {
      case 'powerDcW': return 'energy';
      case 'performanceRatio': return 'solar';
      case 'cellTempC': return 'temperature';
      case 'aiAnomalyScore': return 'fault';
      default: return 'energy';
    }
  };

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="Fleet Heatmap" />
      <div className="flex gap-2 mb-4 overflow-x-auto custom-scrollbar pb-2">
        <select
          value={metric}
          onChange={(e) => setMetric(e.target.value as any)}
          className="bg-[var(--surface-3)] border border-[var(--border-subtle)] rounded-md text-xs font-mono text-[var(--text-primary)] px-2 py-1 outline-none focus:border-solar-500 transition-colors"
        >
          <option value="performanceRatio">Performance Ratio</option>
          <option value="powerDcW">Live Power (W)</option>
          <option value="cellTempC">Cell Temp (°C)</option>
          <option value="aiAnomalyScore">Anomaly Score</option>
          <option value="faultType">Fault Type (Color)</option>
        </select>
      </div>

      <div className="flex-1 min-h-[300px]">
        {isLoading && cells.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="animate-pulse flex gap-2 flex-wrap justify-center max-w-[400px]">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="w-12 h-12 bg-[var(--surface-3)] rounded-lg" />
              ))}
            </div>
          </div>
        ) : (
          <HeatmapGrid
            cells={cells}
            cols={5}
            colorScale={getColorScale()}
            colorByFault={metric === 'faultType'}
            onCellClick={(c) => onPanelClick?.(c.panelId)}
          />
        )}
      </div>
    </Card>
  );
}
