'use client';

/**
 * app/analytics/page.tsx
 * Analytics Intelligence Center combining AI model retraining and fleet comparative reports.
 */

import React, { useState, useEffect } from 'react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { AnalyticsFilterBar } from '@/components/analytics/AnalyticsFilterBar';
import { ComparativeChart } from '@/components/analytics/ComparativeChart';
import { CsvUploadCenter } from '@/components/analytics/CsvUploadCenter';
import { FaultHistogramChart } from '@/components/charts/FaultHistogramChart';
import { IrradianceBarChart } from '@/components/charts/IrradianceBarChart';
import { Card, CardHeader } from '@/components/ui/Card';

import { useFleetTwinState, storeTwinUpdate } from '@/hooks/useTwinState';
import { useLiveSensors } from '@/hooks/useLiveSensors';
import { useFleetPredictions } from '@/hooks/usePrediction';
import type { FarmTwinMetrics } from '@/types/twin';

export default function AnalyticsPage() {
  const { twins, isLoading: twinsLoading } = useFleetTwinState();
  const [farmMetrics, setFarmMetrics] = useState<FarmTwinMetrics | null>(null);

  // Hook into live engines to ensure twin state is hydrated on cold start
  const { snapshotList, lastUpdatedAt } = useLiveSensors();
  const { predictions } = useFleetPredictions(snapshotList);

  useEffect(() => {
    if (snapshotList.length > 0 && predictions.size > 0) {
      snapshotList.forEach(snap => {
        storeTwinUpdate(snap, predictions.get(snap.panelId) ?? null);
      });
    }
  }, [snapshotList, predictions]);

  useEffect(() => {
    if (snapshotList.length > 0) {
      fetch('/api/twin/farm')
        .then(res => res.json())
        .then(data => {
          if (data && data.data) setFarmMetrics(data.data);
        })
        .catch(console.error);
    }
  }, [lastUpdatedAt]);

  // Prepare Fault Histogram data
  const faultData = farmMetrics?.faultBreakdown?.map(fb => ({
    faultType: fb.faultType,
    count: fb.count,
  })) || [];

  // Mock Irradiance Data for demonstration of the component
  const irradianceData = React.useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => ({
      timestampMs: Date.now() - (7 - i) * 86400000,
      ghiWm2: 800 + Math.random() * 200,
      poaWm2: 750 + Math.random() * 200,
      cloudCoverIndex: Math.random() * 0.5,
    }));
  }, []);

  return (
    <PageWrapper 
      title="Intelligence Center" 
      description="AI model management and fleet comparative analytics"
    >
      <AnalyticsFilterBar className="mb-6" />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        
        {/* Left Column: AI Model Management */}
        <div className="xl:col-span-1 flex flex-col gap-6">
          <Card variant="glass" className="border-energy-500/20 bg-energy-500/5">
            <CardHeader 
              title="AI Model Retraining" 
              description="Upload labeled historical datasets to improve classification accuracy" 
            />
            <div className="p-4 pt-0">
              <CsvUploadCenter />
            </div>
          </Card>

          <Card>
            <CardHeader title="Fault Distribution" description="Active AI classifications" />
            <div className="p-4">
              <FaultHistogramChart data={faultData} height={260} />
            </div>
          </Card>
        </div>

        {/* Right Column: Comparative Reports */}
        <div className="xl:col-span-2 flex flex-col gap-6">
          <ComparativeChart twins={twins} className="min-h-[380px]" />
          
          <Card>
            <CardHeader title="Irradiance Profiling" description="Daily GHI vs POA vs Cloud Cover" />
            <div className="p-4">
              <IrradianceBarChart data={irradianceData} height={300} />
            </div>
          </Card>
        </div>

      </div>
    </PageWrapper>
  );
}
