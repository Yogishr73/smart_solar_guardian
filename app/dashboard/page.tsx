'use client';

/**
 * app/dashboard/page.tsx
 * The main Live Monitoring Dashboard.
 */

import React, { useEffect, useState } from 'react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { KPIGrid } from '@/components/dashboard/KPIGrid';
import { LiveStatusBar } from '@/components/dashboard/LiveStatusBar';
import { AlertFeed } from '@/components/dashboard/AlertFeed';
import { PanelGrid } from '@/components/dashboard/PanelGrid';
import { WeatherOverlay } from '@/components/dashboard/WeatherOverlay';
import { EnergyLineChart } from '@/components/charts/EnergyLineChart';
import { EfficiencyAreaChart } from '@/components/charts/EfficiencyAreaChart';

import { useLiveSensors } from '@/hooks/useLiveSensors';
import { useFleetPredictions } from '@/hooks/usePrediction';
import { useFleetTwinState, storeTwinUpdate } from '@/hooks/useTwinState';
import { useRouter } from 'next/navigation';
import { useAlerts } from '@/hooks/usePanelData';
import type { FarmTwinMetrics } from '@/types/twin';

export default function DashboardPage() {
  const [farmMetrics, setFarmMetrics] = useState<FarmTwinMetrics | null>(null);
  
  const router = useRouter();
  
  // 1. Hook into live sensors (this triggers engine ticks via the polling fetch)
  const { snapshotList, isLoading: sensorsLoading, error: sensorsError, lastUpdatedAt } = useLiveSensors();
  const { predictions } = useFleetPredictions(snapshotList);
  
  // 2. Fetch alerts
  const { alerts, isLoading: alertsLoading, acknowledge, resolve } = useAlerts({ status: 'active' });

  // 3. Hook into local twin store (all panels)
  const { twins, isLoading: twinsLoading } = useFleetTwinState();

  // 4. On new snapshots, fetch farm twin metrics
  useEffect(() => {
    if (snapshotList.length > 0) {
      fetch('/api/twin/farm')
        .then(res => res.json())
        .then(data => {
          if (data && data.data) {
            setFarmMetrics(data.data);
          }
        })
        .catch(console.error);
    }
  }, [lastUpdatedAt]);

  // Pipe snapshots + predictions into twin store for the rest of the app
  useEffect(() => {
    if (snapshotList.length > 0 && predictions.size > 0) {
      snapshotList.forEach(snap => {
        storeTwinUpdate(snap, predictions.get(snap.panelId) ?? null);
      });
    }
  }, [snapshotList, predictions]);

  // Mock chart data derived from FarmTwinMetrics — deterministic, no Math.random()
  // to prevent chart re-renders on every farm metrics update.
  const mockEnergyData = React.useMemo(() => {
    const peak = farmMetrics?.totalPowerDcKw ?? 50;
    return Array.from({ length: 24 }).map((_, i) => ({
      timestampMs: Date.now() - (24 - i) * 3_600_000,
      power: Math.max(0, Math.sin((i / 24) * Math.PI) * peak),
    }));
  // Only recalculate when peak power actually changes — not on every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmMetrics?.totalPowerDcKw]);

  // Efficiency data is static within a session — no random, stable reference
  const mockEfficiencyData = React.useMemo(() => {
    return Array.from({ length: 24 }).map((_, i) => ({
      timestampMs: Date.now() - (24 - i) * 3_600_000,
      performanceRatio: 0.82 + (i % 4) * 0.01,
      efficiencyActual:  0.18 + (i % 3) * 0.005,
    }));
  }, []); // truly constant — empty deps is correct here

  return (
    <PageWrapper title="Command Center" description="Live fleet monitoring and AI fault detection">
      <LiveStatusBar 
        lastUpdatedAt={lastUpdatedAt} 
        error={sensorsError} 
        isPolling={!sensorsError} 
      />

      <KPIGrid metrics={farmMetrics} isLoading={!farmMetrics && sensorsLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <PanelGrid 
            twins={twins} 
            isLoading={twinsLoading} 
            className="flex-1"
            onPanelClick={(id) => router.push(`/panel/${id}`)}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div className="h-[280px] p-4 bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl">
               <h3 className="font-display text-sm font-semibold mb-2">Fleet Power Output</h3>
               <EnergyLineChart 
                 data={mockEnergyData} 
                 lines={[{ key: 'power', label: 'Power', color: '#10b981' }]} 
                 height={220} 
                 unit="kW"
               />
             </div>
             <div className="h-[280px] p-4 bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl">
               <h3 className="font-display text-sm font-semibold mb-2">Efficiency Trends</h3>
               <EfficiencyAreaChart 
                 data={mockEfficiencyData} 
                 height={220} 
               />
             </div>
          </div>
        </div>
        <div className="flex flex-col gap-6 h-full">
          <WeatherOverlay metrics={farmMetrics} />
          <AlertFeed 
            alerts={alerts} 
            isLoading={alertsLoading} 
            onAcknowledge={acknowledge} 
            onResolve={resolve} 
            className="flex-1 min-h-[400px]"
          />
        </div>
      </div>
    </PageWrapper>
  );
}
