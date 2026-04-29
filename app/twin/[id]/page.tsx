'use client';

/**
 * app/twin/[id]/page.tsx
 * The main Digital Twin Simulation module page.
 */

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/Button';

import { TwinVisualizer } from '@/components/twin/TwinVisualizer';
import { TwinStatePanel } from '@/components/twin/TwinStatePanel';
import { TwinControlBar } from '@/components/twin/TwinControlBar';
import { TwinMetricsSidebar } from '@/components/twin/TwinMetricsSidebar';

import { useTwinState } from '@/hooks/useTwinState';

export default function TwinSimulationPage() {
  const params = useParams();
  const router = useRouter();
  const panelId = typeof params.id === 'string' ? params.id : '';

  // Get live twin state
  const { twin, isLoading } = useTwinState(panelId);

  return (
    <PageWrapper 
      title="Digital Twin Simulation" 
      description={`Real-time behavioral mirroring and fault injection for ${panelId}`}
    >
      <div className="mb-4 flex justify-between items-center">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="text-[var(--text-muted)]">
          <svg className="w-4 h-4 mr-2 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-6">
        {/* Left Column: Metrics Sidebar */}
        <div className="lg:col-span-1 flex flex-col gap-6 h-full">
          <TwinMetricsSidebar twin={twin} className="flex-1 min-h-[400px]" />
        </div>

        {/* Right Column: Visualization & Controls */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TwinVisualizer twin={twin} className="h-[400px]" />
            <TwinStatePanel twin={twin} className="h-[400px]" />
          </div>
          
          <TwinControlBar panelId={panelId} />
        </div>
      </div>
    </PageWrapper>
  );
}
