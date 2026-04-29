'use client';

/**
 * components/dashboard/WeatherOverlay.tsx
 * Small weather widget summarizing farm irradiance and temperature.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
import type { FarmTwinMetrics } from '@/types/twin';

export interface WeatherOverlayProps {
  metrics: FarmTwinMetrics | null;
  className?: string;
}

export function WeatherOverlay({ metrics, className }: WeatherOverlayProps) {
  const ghi = metrics?.peakIrradianceWm2 ?? 0;
  const temp = 25; // Default ambient for now, ideally fetched from farm metrics

  return (
    <Card variant="glass" className={clsx('flex items-center justify-between p-4', className)}>
      <div className="flex items-center gap-4">
        {/* Weather Icon (Sun) */}
        <div className="relative w-12 h-12 flex items-center justify-center bg-solar-500/10 rounded-full border border-solar-500/30">
          <div className="absolute inset-0 bg-solar-500/20 blur-md rounded-full" />
          <svg className="w-6 h-6 text-solar-400 relative z-10 animate-[spin_10s_linear_infinite]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        </div>
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Current Conditions</h3>
          <p className="font-mono text-xs text-solar-400">Clear Skies</p>
        </div>
      </div>

      <div className="flex gap-6">
        <div className="text-right">
          <p className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">Irradiance</p>
          <p className="font-display text-lg font-bold text-energy-400 tabular-nums">
            {ghi.toFixed(0)} <span className="text-xs text-[var(--text-muted)]">W/m²</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">Ambient</p>
          <p className="font-display text-lg font-bold text-[var(--text-primary)] tabular-nums">
            {temp.toFixed(1)} <span className="text-xs text-[var(--text-muted)]">°C</span>
          </p>
        </div>
      </div>
    </Card>
  );
}
