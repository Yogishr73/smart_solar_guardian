'use client';

/**
 * components/panel/PanelHistoryChart.tsx
 * Multi-metric history chart for a single panel.
 */

import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { EnergyLineChart } from '@/components/charts/EnergyLineChart';
import { EfficiencyAreaChart } from '@/components/charts/EfficiencyAreaChart';
import type { TwinHistoryPoint } from '@/types/twin';

export interface PanelHistoryChartProps {
  history: TwinHistoryPoint[];
  className?: string;
}

type ChartView = 'power' | 'performance';

export function PanelHistoryChart({ history, className }: PanelHistoryChartProps) {
  const [view, setView] = useState<ChartView>('power');

  // Convert TwinHistoryPoint to standard chart point formats
  const energyData = React.useMemo(() => history.map((p) => ({
    timestampMs: p.timestampMs,
    power: p.powerDcW,
    poa: p.poaWm2,
  })), [history]);

  const efficiencyData = React.useMemo(() => history.map((p) => ({
    timestampMs: p.timestampMs,
    performanceRatio: p.performanceRatio,
    // Add mock efficiency if not in history directly
    efficiencyActual: p.performanceRatio * 0.22, 
  })), [history]);

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader 
        title="Historical Telemetry" 
        action={
          <div className="flex bg-[var(--surface-3)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
            <button
              onClick={() => setView('power')}
              className={clsx(
                'px-3 py-1 text-xs font-mono rounded-md transition-colors',
                view === 'power' ? 'bg-[var(--surface-4)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              )}
            >
              Power
            </button>
            <button
              onClick={() => setView('performance')}
              className={clsx(
                'px-3 py-1 text-xs font-mono rounded-md transition-colors',
                view === 'performance' ? 'bg-[var(--surface-4)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              )}
            >
              Efficiency
            </button>
          </div>
        }
      />
      <div className="flex-1 p-4">
        {history.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-sm">
            Waiting for history buffer...
          </div>
        ) : view === 'power' ? (
          <EnergyLineChart 
            data={energyData}
            lines={[
              { key: 'power', label: 'DC Power', color: '#10b981' },
              { key: 'poa', label: 'POA Irradiance', color: '#f59e0b', dashed: true },
            ]}
            height={280}
            unit="W"
          />
        ) : (
          <EfficiencyAreaChart
            data={efficiencyData}
            height={280}
          />
        )}
      </div>
    </Card>
  );
}
