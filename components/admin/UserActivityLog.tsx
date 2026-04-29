'use client';

/**
 * components/admin/UserActivityLog.tsx
 * Live audit log showing recent alert state changes, polled from /api/alerts.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { PanelAlert } from '@/types/panel';
import { AlertStatus } from '@/types/panel';

export function UserActivityLog({ className }: { className?: string }) {
  const [alerts, setAlerts] = useState<PanelAlert[]>([]);

  const fetchAll = useCallback(async () => {
    try {
      const res  = await fetch('/api/alerts?pageSize=20');
      if (!res.ok) return;
      const json = await res.json();
      setAlerts(json?.data ?? []);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchAll();
    const i = setInterval(fetchAll, 8_000);
    return () => clearInterval(i);
  }, [fetchAll]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case AlertStatus.Active:       return <Badge variant="fault"    size="xs">active</Badge>;
      case AlertStatus.Acknowledged: return <Badge variant="warning"  size="xs">ack'd</Badge>;
      case AlertStatus.Resolved:     return <Badge variant="online"   size="xs">resolved</Badge>;
      default:                       return <Badge size="xs">{status}</Badge>;
    }
  };

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="Audit Log" description="Live alert lifecycle activity" />
      <div className="flex-1 p-4 overflow-auto custom-scrollbar">
        {alerts.length === 0 ? (
          <p className="text-center font-mono text-xs text-[var(--text-muted)] animate-pulse">Loading activity…</p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono text-2xs uppercase tracking-widest">
                <th className="pb-2 font-normal">Panel</th>
                <th className="pb-2 font-normal">Event</th>
                <th className="pb-2 font-normal">Status</th>
                <th className="pb-2 font-normal text-right">Time</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {alerts.map((alert) => (
                <tr
                  key={alert.id}
                  className="border-b border-[var(--border-subtle)]/50 hover:bg-[var(--surface-3)] transition-colors"
                >
                  <td className="py-2 text-energy-400 font-mono">{alert.panelId}</td>
                  <td className="py-2 text-[var(--text-primary)] max-w-[160px] truncate" title={alert.title}>{alert.title}</td>
                  <td className="py-2">{getStatusBadge(alert.status)}</td>
                  <td className="py-2 text-[var(--text-muted)] font-mono text-right whitespace-nowrap">
                    {new Date(alert.triggeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
