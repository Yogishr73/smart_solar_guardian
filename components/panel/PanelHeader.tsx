'use client';

/**
 * components/panel/PanelHeader.tsx
 * Top header block for the panel diagnostics page.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { FaultBadge } from './FaultBadge';
import type { PanelTwin } from '@/types/twin';
import { TwinSyncState } from '@/types/twin';

export interface PanelHeaderProps {
  twin: PanelTwin | null;
  isLoading: boolean;
}

export function PanelHeader({ twin, isLoading }: PanelHeaderProps) {
  if (isLoading || !twin) {
    return (
      <Card variant="glass" className="mb-6 p-6 animate-pulse">
        <div className="h-8 w-48 bg-[var(--surface-3)] rounded mb-4" />
        <div className="flex gap-4">
          <div className="h-6 w-24 bg-[var(--surface-3)] rounded" />
          <div className="h-6 w-32 bg-[var(--surface-3)] rounded" />
        </div>
      </Card>
    );
  }

  const isSynced = twin.syncState === TwinSyncState.Synced;

  return (
    <Card variant="glass" className="mb-6 relative overflow-hidden">
      {/* Decorative background glow based on fault state */}
      <div 
        className={clsx(
          'absolute -right-20 -top-20 w-64 h-64 rounded-full opacity-10 blur-3xl',
          twin.metrics.faultType !== 'none' ? 'bg-fault-500' : 'bg-energy-500'
        )} 
      />

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-display text-3xl font-bold tracking-wide text-[var(--text-primary)]">
              {twin.panelLabel}
            </h1>
            <StatusBadge status={twin.metrics.operationalStatus} />
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm font-mono text-[var(--text-muted)] mt-4">
            <div className="flex items-center gap-1">
              <span className="uppercase tracking-widest text-2xs">Inverter:</span>
              <span className="text-[var(--text-primary)]">{twin.inverterId || 'INV-01'}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="uppercase tracking-widest text-2xs">Position:</span>
              <span className="text-[var(--text-primary)]">R{twin.position.row} C{twin.position.col}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="uppercase tracking-widest text-2xs">Model:</span>
              <span className="text-[var(--text-primary)]">{twin.spec?.model || 'Generic 350W'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3 bg-[var(--surface-2)] border border-[var(--border-subtle)] p-4 rounded-xl min-w-[200px]">
          <div className="w-full flex justify-between items-center">
            <span className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">AI Prediction</span>
            <span className={clsx(
              'h-2 w-2 rounded-full',
              isSynced ? 'bg-energy-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-warn-500'
            )} />
          </div>
          
          <div className="w-full mt-1">
            <FaultBadge 
              faultType={twin.metrics.aiPredictedFaultType} 
              confidence={twin.metrics.aiConfidence} 
              size="md"
            />
          </div>

          {twin.metrics.aiAnomalyScore !== null && (
            <div className="w-full mt-2 pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center">
              <span className="font-mono text-2xs text-[var(--text-secondary)]">Anomaly Score</span>
              <span className="font-mono text-xs font-bold text-solar-400">
                {(twin.metrics.aiAnomalyScore * 100).toFixed(0)}
              </span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
