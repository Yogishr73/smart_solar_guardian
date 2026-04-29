'use client';

/**
 * components/analytics/ExportButton.tsx
 * Exports live fleet sensor snapshot data as a downloadable CSV.
 * Fetches /api/sensors (fleet snapshot) and converts to CSV client-side.
 */

import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';

export interface ExportButtonProps {
  className?: string;
}

function snapshotsToCSV(snapshots: Record<string, unknown>[]): string {
  if (snapshots.length === 0) return '';
  // Flatten nested snapshot structure into a flat row
  const flatRow = (s: Record<string, unknown>) => {
    const el  = (s.electrical  as Record<string, unknown>) ?? {};
    const th  = (s.thermal     as Record<string, unknown>) ?? {};
    const ir  = (s.irradiance  as Record<string, unknown>) ?? {};
    const pf  = (s.performance as Record<string, unknown>) ?? {};
    return {
      panelId:                s.panelId,
      timestamp:              s.timestamp,
      status:                 s.status,
      faultType:              s.faultType,
      voltageDcV:             el.voltageDcV,
      currentDcA:             el.currentDcA,
      powerDcW:               el.powerDcW,
      fillFactor:             el.fillFactor,
      insulationResistanceMOhm: el.insulationResistanceMOhm,
      cellTempC:              th.cellTempC,
      ambientTempC:           th.ambientTempC,
      backsheetTempC:         th.backsheetTempC,
      hotspotTempC:           th.hotspotTempC,
      ghiWm2:                 ir.ghiWm2,
      poaWm2:                 ir.poaWm2,
      cloudCoverIndex:        ir.cloudCoverIndex,
      humidityPct:            ir.humidityPct,
      performanceRatio:       pf.performanceRatio,
      efficiencyActual:       pf.efficiencyActual,
      degradationPct:         pf.degradationPct,
      specificYieldWhWp:      pf.specificYieldWhWp,
      energyIntervalWh:       pf.energyIntervalWh,
    };
  };

  const rows = snapshots.map(flatRow);
  const headers = Object.keys(rows[0]).join(',');
  const body    = rows.map((r) =>
    Object.values(r).map((v) => (v === null || v === undefined ? '' : String(v))).join(','),
  ).join('\n');
  return `${headers}\n${body}`;
}

export function ExportButton({ className }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [error,       setError]       = useState<string | null>(null);

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const res = await fetch('/api/sensors');
      if (!res.ok) throw new Error(`Sensor fetch failed (HTTP ${res.status})`);
      const json = await res.json();
      const snapshots: Record<string, unknown>[] = json?.data ?? [];

      if (snapshots.length === 0) throw new Error('No snapshot data available yet.');

      const csv      = snapshotsToCSV(snapshots);
      const blob     = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url      = URL.createObjectURL(blob);
      const filename = `solar_fleet_${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.csv`;

      const a    = document.createElement('a');
      a.href     = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
      setTimeout(() => setError(null), 4000);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={clsx('flex flex-col items-end gap-1', className)}>
      <Button
        id="export-csv-btn"
        variant="outline"
        size="sm"
        onClick={handleExport}
        disabled={isExporting}
        className="gap-2 font-mono text-xs"
      >
        {isExporting ? (
          <div className="w-3.5 h-3.5 rounded-full border-2 border-[var(--text-primary)] border-t-transparent animate-spin" />
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
        )}
        {isExporting ? 'Exporting…' : 'Export CSV'}
      </Button>
      {error && (
        <span className="font-mono text-2xs text-fault-400">{error}</span>
      )}
    </div>
  );
}
