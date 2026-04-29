'use client';

/**
 * components/twin/TwinVisualizer.tsx
 * A stylized SVG/CSS visual representation of the solar panel digital twin.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
import type { PanelTwin } from '@/types/twin';

export interface TwinVisualizerProps {
  twin: PanelTwin | null;
  className?: string;
}

export function TwinVisualizer({ twin, className }: TwinVisualizerProps) {
  if (!twin) return null;

  const m = twin.metrics;
  const isFault = m.faultType !== 'none' || m.aiPredictedFaultType !== 'none';
  const colorToken = isFault ? 'text-fault-500' : 'text-energy-500';
  const glowToken = isFault ? 'shadow-[0_0_40px_rgba(244,63,94,0.3)]' : 'shadow-[0_0_40px_rgba(16,185,129,0.2)]';

  return (
    <Card variant="glass" className={clsx('relative flex items-center justify-center min-h-[400px] overflow-hidden', className)}>
      {/* Background grid */}
      <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-10" />

      {/* The 3D-ish Panel Representation */}
      <div className={clsx('relative w-64 h-96 border-2 rounded-lg transform transition-all duration-700 hover:scale-105', 
        isFault ? 'border-fault-500/50 bg-fault-500/5' : 'border-energy-500/50 bg-energy-500/5',
        glowToken
      )}>
        {/* Panel Cells Grid */}
        <div className="absolute inset-2 grid grid-cols-6 grid-rows-10 gap-1 opacity-60">
          {Array.from({ length: 60 }).map((_, i) => (
            <div key={i} className={clsx(
              'rounded-sm border border-[var(--border-subtle)]',
              isFault && (i === 14 || i === 27) ? 'bg-fault-500 animate-pulse' : 'bg-[var(--surface-4)]'
            )} />
          ))}
        </div>

        {/* Scanning Line overlay */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-50 animate-[scan_3s_ease-in-out_infinite]" style={{ color: isFault ? '#f43f5e' : '#10b981' }} />
      </div>

      {/* Floating Indicators */}
      <div className="absolute top-6 left-6 flex flex-col gap-2">
        <div className="bg-[var(--surface-2)]/80 backdrop-blur border border-[var(--border-subtle)] px-3 py-1.5 rounded-md">
          <span className="font-mono text-xs text-[var(--text-muted)] uppercase">Live Sync</span>
          <div className="flex items-center gap-2 mt-1">
            <div className={clsx('w-2 h-2 rounded-full animate-ping', isFault ? 'bg-fault-400' : 'bg-energy-400')} />
            <span className={clsx('font-display font-semibold', colorToken)}>ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Anomaly Indicator */}
      {m.aiAnomalyScore !== null && (
        <div className="absolute bottom-6 right-6">
          <div className="bg-[var(--surface-2)]/80 backdrop-blur border border-[var(--border-subtle)] px-3 py-1.5 rounded-md text-right">
            <span className="font-mono text-xs text-[var(--text-muted)] uppercase">Anomaly Index</span>
            <div className="font-mono text-xl font-bold text-solar-400 mt-1">
              {(m.aiAnomalyScore * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      )}
      
      {/* Confidence Overlay */}
      {isFault && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
           <div className="bg-fault-500/20 border border-fault-500/50 backdrop-blur-sm px-6 py-3 rounded-xl transform -rotate-12 animate-pulse">
              <span className="font-display font-bold text-2xl text-fault-100 tracking-widest uppercase">
                {m.aiPredictedFaultType.replace(/_/g, ' ')}
              </span>
              <p className="font-mono text-sm text-fault-200 text-center mt-1">
                {(m.aiConfidence * 100).toFixed(0)}% Confidence
              </p>
           </div>
        </div>
      )}
    </Card>
  );
}
