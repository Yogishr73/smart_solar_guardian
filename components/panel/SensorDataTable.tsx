'use client';

/**
 * components/panel/SensorDataTable.tsx
 * Grid showing raw live telemetry and KPI values for the panel.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import type { TwinMetrics } from '@/types/twin';

export interface SensorDataTableProps {
  metrics?: TwinMetrics;
  className?: string;
}

export function SensorDataTable({ metrics, className }: SensorDataTableProps) {
  if (!metrics) {
    return (
      <Card className={className}>
        <CardHeader title="Live Telemetry" />
        <div className="p-6 text-center text-[var(--text-muted)] font-mono text-sm">
          Awaiting sensor data...
        </div>
      </Card>
    );
  }

  const sections = [
    {
      title: 'Electrical',
      items: [
        { label: 'Power DC', value: metrics.powerDcW.toFixed(1), unit: 'W', highlight: true },
        { label: 'Voltage', value: metrics.voltageDcV.toFixed(2), unit: 'V' },
        { label: 'Current', value: metrics.currentDcA.toFixed(2), unit: 'A' },
      ],
    },
    {
      title: 'Performance',
      items: [
        { label: 'Perf Ratio', value: (metrics.performanceRatio * 100).toFixed(1), unit: '%', highlight: true },
        { label: 'Efficiency', value: (metrics.efficiencyActual * 100).toFixed(1), unit: '%' },
        { label: 'Degradation', value: metrics.degradationPct.toFixed(2), unit: '%' },
        { label: 'Daily Energy', value: metrics.dailyEnergyKwh.toFixed(2), unit: 'kWh' },
      ],
    },
    {
      title: 'Thermal & Env',
      items: [
        { label: 'Cell Temp', value: metrics.cellTempC.toFixed(1), unit: '°C', highlight: metrics.cellTempC > 65 },
        { label: 'Ambient', value: metrics.ambientTempC.toFixed(1), unit: '°C' },
        { label: 'Irradiance (POA)', value: metrics.poaWm2.toFixed(0), unit: 'W/m²' },
      ],
    },
  ];

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader 
        title="Live Telemetry" 
        action={
          <span className="font-mono text-2xs text-[var(--text-muted)]">
            Updated: {new Date(metrics.computedAtMs).toLocaleTimeString()}
          </span>
        }
      />
      <div className="p-1 space-y-4">
        {sections.map((sec) => (
          <div key={sec.title} className="px-3">
            <h4 className="font-mono text-2xs uppercase tracking-widest text-[var(--text-secondary)] mb-2 border-b border-[var(--border-subtle)] pb-1">
              {sec.title}
            </h4>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4">
              {sec.items.map((item) => (
                <div key={item.label} className="flex justify-between items-end">
                  <span className="font-mono text-xs text-[var(--text-muted)]">{item.label}</span>
                  <div className="flex items-baseline gap-1">
                    <span className={clsx(
                      'font-mono text-sm font-semibold',
                      item.highlight ? (item.label === 'Cell Temp' ? 'text-fault-400' : 'text-energy-400') : 'text-[var(--text-primary)]'
                    )}>
                      {item.value}
                    </span>
                    <span className="font-mono text-3xs text-[var(--text-muted)]">{item.unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
