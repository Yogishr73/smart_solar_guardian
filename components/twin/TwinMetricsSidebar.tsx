'use client';

/**
 * components/twin/TwinMetricsSidebar.tsx
 * Sidebar detailing raw twin state metrics, spec, and anomaly score components.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import type { PanelTwin } from '@/types/twin';

export interface TwinMetricsSidebarProps {
  twin: PanelTwin | null;
  className?: string;
}

export function TwinMetricsSidebar({ twin, className }: TwinMetricsSidebarProps) {
  if (!twin) {
    return (
      <Card className={className}>
        <CardHeader title="Twin Telemetry" />
        <div className="p-4 text-[var(--text-muted)] text-sm font-mono text-center">Loading twin data...</div>
      </Card>
    );
  }

  const m = twin.metrics;

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader 
        title="Live Twin Telemetry" 
        action={
          <span className="font-mono text-3xs uppercase tracking-widest text-energy-400">
            {twin.syncState}
          </span>
        }
      />
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        
        {/* Identity & Spec */}
        <div>
          <h4 className="font-mono text-2xs uppercase tracking-widest text-[var(--text-secondary)] mb-2 border-b border-[var(--border-subtle)] pb-1">
            Identity & Spec
          </h4>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Model</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{twin.spec?.model || 'Generic-350'}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Rated Power</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{twin.spec?.ratedPowerW || 350}W</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Position</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">R{twin.position.row} C{twin.position.col}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Tilt / Orient</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{twin.position.tiltDeg}° {twin.position.orientation}</span>
            </div>
          </div>
        </div>

        {/* Environmental Inputs */}
        <div>
          <h4 className="font-mono text-2xs uppercase tracking-widest text-[var(--text-secondary)] mb-2 border-b border-[var(--border-subtle)] pb-1">
            Environmental Inputs
          </h4>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">POA Irradiance</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{m.poaWm2.toFixed(1)} W/m²</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">GHI</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{m.ghiWm2.toFixed(1)} W/m²</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Ambient Temp</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{m.ambientTempC.toFixed(1)} °C</span>
            </div>
            <div className="flex justify-between">
              <span className="font-mono text-xs text-[var(--text-muted)]">Cloud Cover</span>
              <span className="font-mono text-xs text-[var(--text-primary)]">{(m.cloudCoverIndex * 100).toFixed(0)}%</span>
            </div>
          </div>
        </div>

        {/* AI Confidence Components */}
        {m.aiAnomalyScore !== null && (
          <div>
            <h4 className="font-mono text-2xs uppercase tracking-widest text-[var(--text-secondary)] mb-2 border-b border-[var(--border-subtle)] pb-1">
              AI Prediction Matrix
            </h4>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-mono text-xs text-[var(--text-muted)]">Anomaly Score</span>
                  <span className="font-mono text-xs text-solar-400">{(m.aiAnomalyScore * 100).toFixed(1)}%</span>
                </div>
                <div className="h-1.5 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
                  <div className="h-full bg-solar-500 rounded-full" style={{ width: `${m.aiAnomalyScore * 100}%` }} />
                </div>
              </div>
              
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-mono text-xs text-[var(--text-muted)]">Pattern Match Confidence</span>
                  <span className={clsx('font-mono text-xs', m.aiConfidence > 0.5 ? 'text-fault-400' : 'text-energy-400')}>
                    {(m.aiConfidence * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
                  <div className={clsx('h-full rounded-full', m.aiConfidence > 0.5 ? 'bg-fault-500' : 'bg-energy-500')} style={{ width: `${m.aiConfidence * 100}%` }} />
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </Card>
  );
}
