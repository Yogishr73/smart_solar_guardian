'use client';

/**
 * components/dashboard/KPIGrid.tsx
 * Renders the top row of KPI cards using the FarmTwinMetrics.
 */

import React from 'react';
import { KPICard } from './KPICard';
import type { FarmTwinMetrics } from '@/types/twin';

export interface KPIGridProps {
  metrics: FarmTwinMetrics | null;
  isLoading: boolean;
}

export function KPIGrid({ metrics, isLoading }: KPIGridProps) {
  // Use mock sparkline data for visual flair (in a real app, this would come from a history API)
  const mockSparkPower = [45, 52, 58, 65, 72, 68, 70, 75, 80, 82];
  const mockSparkPR = [0.85, 0.86, 0.85, 0.87, 0.88, 0.87, 0.86, 0.85, 0.84, 0.86];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <KPICard
        label="System Output"
        value={metrics?.totalPowerDcKw ?? 0}
        unit="kW"
        variant="energy"
        loading={isLoading}
        sparkData={mockSparkPower}
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        }
      />
      <KPICard
        label="Performance Ratio"
        value={(metrics?.avgPerformanceRatio ?? 0) * 100}
        unit="%"
        decimals={1}
        variant="solar"
        loading={isLoading}
        sparkData={mockSparkPR}
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        }
      />
      <KPICard
        label="Daily Energy"
        value={metrics?.dailyEnergyKwh ?? 0}
        unit="kWh"
        variant="neutral"
        loading={isLoading}
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      />
      <KPICard
        label="Active Faults"
        value={metrics?.aiFaultedPanelCount ?? 0}
        unit=""
        decimals={0}
        variant={metrics?.aiFaultedPanelCount && metrics.aiFaultedPanelCount > 0 ? 'fault' : 'neutral'}
        loading={isLoading}
        icon={
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        }
      />
    </div>
  );
}
