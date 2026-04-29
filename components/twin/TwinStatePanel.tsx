'use client';

/**
 * components/twin/TwinStatePanel.tsx
 * Compares Expected (Ideal) vs Actual (Live) states side-by-side.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import type { PanelTwin } from '@/types/twin';

export interface TwinStatePanelProps {
  twin: PanelTwin | null;
  className?: string;
}

export function TwinStatePanel({ twin, className }: TwinStatePanelProps) {
  if (!twin) return null;
  
  const m = twin.metrics;
  
  // Calculate expected ideal values based on spec and current irradiance
  const poa = m.poaWm2;
  const tempC = m.ambientTempC;
  const ratedW = twin.spec?.ratedPowerW ?? 350;
  const tempCoef = twin.spec?.tempCoefficientPct ?? -0.0035;
  
  // Simplified ideal model: Rated * (POA/1000) * (1 + coef * ((m.cellTempC ?? 25) - 25))
  let expectedPower = ratedW * (poa / 1000) * (1 + tempCoef * ((m.cellTempC ?? 25) - 25));
  if (expectedPower < 0) expectedPower = 0;

  const expectedPR = 0.85; // baseline ideal PR
  
  const stateComparisons = [
    { label: 'DC Power (W)', actual: m.powerDcW, expected: expectedPower, unit: 'W', invert: false },
    { label: 'Perf Ratio', actual: m.performanceRatio, expected: expectedPR, unit: '', invert: false },
    { label: 'Cell Temp (°C)', actual: m.cellTempC, expected: tempC + (poa / 800) * 20, unit: '°C', invert: true },
  ];

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="Digital Twin Model" description="Live vs Ideal Baseline" />
      <div className="p-4 space-y-5">
        {stateComparisons.map((c) => {
          const diff = c.actual - c.expected;
          const diffPct = c.expected > 0 ? (diff / c.expected) * 100 : 0;
          // Determine if divergence is "bad"
          // If invert is true (e.g. temp), actual > expected is bad.
          // If invert is false (e.g. power), actual < expected is bad.
          const isWarning = c.invert ? diff > (c.expected * 0.1) : diff < -(c.expected * 0.1);
          
          return (
            <div key={c.label} className="space-y-2">
              <div className="flex justify-between font-mono text-xs text-[var(--text-secondary)]">
                <span>{c.label}</span>
                <span className={clsx(isWarning ? 'text-fault-400' : 'text-energy-400')}>
                  {diff > 0 ? '+' : ''}{diff.toFixed(2)}{c.unit} ({diffPct.toFixed(1)}%)
                </span>
              </div>
              
              <div className="relative h-12 flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] overflow-hidden">
                {/* Expected Side */}
                <div className="flex-1 flex flex-col justify-center px-3 border-r border-[var(--border-subtle)] bg-void-500/10 relative">
                  <span className="font-mono text-[10px] text-[var(--text-muted)] absolute top-1">EXPECTED</span>
                  <span className="font-mono text-sm text-[var(--text-primary)] mt-3">{c.expected.toFixed(2)}</span>
                </div>
                {/* Actual Side */}
                <div className={clsx(
                  'flex-1 flex flex-col justify-center px-3 relative',
                  isWarning ? 'bg-fault-500/10' : 'bg-energy-500/10'
                )}>
                  <span className="font-mono text-[10px] text-[var(--text-muted)] absolute top-1">LIVE TWIN</span>
                  <span className={clsx('font-mono text-sm font-bold', isWarning ? 'text-fault-400' : 'text-energy-400', 'mt-3')}>
                    {c.actual.toFixed(c.label === 'Perf Ratio' ? 3 : 1)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
