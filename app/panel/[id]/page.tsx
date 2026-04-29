'use client';

/**
 * app/panel/[id]/page.tsx
 * Panel diagnostic details page showing live telemetry, twin state, history, and alerts.
 */

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/Button';

import { PanelHeader } from '@/components/panel/PanelHeader';
import { SensorDataTable } from '@/components/panel/SensorDataTable';
import { PanelHistoryChart } from '@/components/panel/PanelHistoryChart';
import { MaintenanceLog } from '@/components/panel/MaintenanceLog';
import { PredictionConfidenceChart } from '@/components/charts/PredictionConfidenceChart';

import { useTwinState } from '@/hooks/useTwinState';
import { useAlerts } from '@/hooks/usePanelData';

export default function PanelDetailPage() {
  const params = useParams();
  const router = useRouter();
  const panelId = typeof params.id === 'string' ? params.id : '';

  // Get twin state and rolling history for this specific panel
  const { twin, history, isLoading: twinLoading } = useTwinState(panelId);

  // Get alerts specifically for this panel (assuming the hook filters by panelId if we pass it, 
  // or we filter it client-side if the API doesn't support it directly yet).
  const { alerts, isLoading: alertsLoading } = useAlerts({ panelId });

  // Map history to the format needed by the Confidence timeline if we have anomaly scores
  const confidenceTimeline = React.useMemo(() => history.map((p) => ({
    timestampMs: p.timestampMs,
    confidence: p.aiAnomalyScore ?? 0,
    isFault: p.faultType !== 'none',
  })), [history]);

  // Build the probabilities array from the latest prediction if available
  // Fallback to empty array if no detailed probabilities are stored on the twin
  const probabilities = twin?.latestPrediction?.classProbabilities ?? [];

  return (
    <PageWrapper 
      title="Panel Diagnostics" 
      description={`Detailed telemetry and AI analysis for ${panelId}`}
    >
      <div className="mb-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="text-[var(--text-muted)]">
          <svg className="w-4 h-4 mr-2 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Dashboard
        </Button>
      </div>

      <PanelHeader twin={twin} isLoading={twinLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Left Column: Live Data & Logs */}
        <div className="flex flex-col gap-6">
          <SensorDataTable metrics={twin?.metrics} className="flex-none" />
          <MaintenanceLog alerts={alerts} isLoading={alertsLoading} className="flex-1 min-h-[300px]" />
        </div>

        {/* Right Column: Charts & Analysis */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="h-[340px]">
            <PanelHistoryChart history={history} className="h-full" />
          </div>
          
          <div className="h-[360px] bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col">
            <h3 className="font-display text-sm font-semibold mb-4 text-[var(--text-primary)]">AI Confidence Analysis</h3>
            <div className="flex-1">
              {twinLoading ? (
                <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-sm animate-pulse">
                  Analyzing...
                </div>
              ) : (
                <PredictionConfidenceChart 
                  probabilities={probabilities.length > 0 ? probabilities : undefined}
                  predictedFault={twin?.metrics.aiPredictedFaultType ?? 'none'}
                  timeline={confidenceTimeline}
                  height={280}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
