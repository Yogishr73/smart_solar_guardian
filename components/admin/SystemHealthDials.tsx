'use client';

/**
 * components/admin/SystemHealthDials.tsx
 * Fetches real fleet summary from /api/admin/commands (GET) and displays
 * key vitals as gauge dials.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { GaugeChart } from '@/components/charts/GaugeChart';

interface FleetSummary {
  onlineCount:  number;
  totalCount:   number;
  faultCount:   number;
  avgPerfRatio: number;
}

export function SystemHealthDials({ className }: { className?: string }) {
  const [latency,  setLatency]  = useState(45);
  const [fleet,    setFleet]    = useState<FleetSummary | null>(null);

  // Fetch real fleet summary; latency derived from real round-trip time
  // PERF: removed separate 2s jitter setInterval — was causing constant GaugeChart re-renders
  const fetchFleet = useCallback(async () => {
    try {
      const t0  = Date.now();
      const res = await fetch('/api/admin/commands', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ command: 'get_fleet_summary', payload: {} }),
      });
      const elapsed = Date.now() - t0;
      setLatency(elapsed);
      if (!res.ok) return;
      const json = await res.json();
      const s    = json?.data?.fleetSummary;
      if (s) {
        setFleet({
          onlineCount:  s.online      ?? 0,
          totalCount:   s.total       ?? 1,
          faultCount:   s.fault       ?? 0,
          avgPerfRatio: (s.healthScore ?? 87) / 100,
        });
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchFleet();
    const i = setInterval(fetchFleet, 10_000);
    return () => clearInterval(i);
  }, [fetchFleet]);

  const uptime       = fleet ? fleet.onlineCount / Math.max(1, fleet.totalCount) : 0.999;
  const avgPerfRatio = fleet ? fleet.avgPerfRatio : 0.87;

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="System Vitals" description="Live fleet health from backend" />
      <div className="flex-1 flex flex-wrap items-center justify-around p-4 gap-4">
        <GaugeChart
          value={latency}
          maxValue={500}
          label="API Latency"
          unit="ms"
          warnAt={0.4}
          critAt={0.8}
          size={140}
          sublabel="Gateway"
        />
        <GaugeChart
          value={uptime}
          label="Fleet Online"
          unit="%"
          variant="energy"
          size={140}
          sublabel={fleet ? `${fleet.onlineCount}/${fleet.totalCount}` : '…'}
        />
        <GaugeChart
          value={avgPerfRatio}
          label="Avg Perf Ratio"
          unit="%"
          variant="solar"
          size={140}
          sublabel="Fleet Average"
        />
      </div>
    </Card>
  );
}
