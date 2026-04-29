'use client';

/**
 * components/panel/MaintenanceLog.tsx
 * Display of the panel's alert and maintenance history.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { PanelAlert } from '@/types/panel';

export interface MaintenanceLogProps {
  alerts: PanelAlert[];
  isLoading: boolean;
  className?: string;
}

export function MaintenanceLog({ alerts, isLoading, className }: MaintenanceLogProps) {
  // Sort by triggeredAt descending
  const sortedAlerts = [...alerts].sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime());

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader title="Maintenance & Alerts" />
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex gap-4">
                <div className="w-2 h-16 bg-[var(--surface-3)] rounded" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-4 bg-[var(--surface-3)] rounded w-1/3" />
                  <div className="h-3 bg-[var(--surface-3)] rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : sortedAlerts.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[var(--text-muted)] font-mono text-sm">
            No history available.
          </div>
        ) : (
          <div className="relative border-l-2 border-[var(--border-subtle)] ml-3 space-y-6">
            {sortedAlerts.map((alert) => {
              const isResolved = alert.status === 'resolved';
              const dotColor = isResolved ? 'bg-energy-500' : 'bg-fault-500';

              return (
                <div key={alert.id} className="relative pl-6">
                  {/* Timeline dot */}
                  <div className={clsx('absolute -left-[5px] top-1.5 w-2 h-2 rounded-full ring-4 ring-[var(--surface-2)]', dotColor)} />
                  
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-mono text-xs text-[var(--text-primary)] font-semibold">{alert.title}</span>
                    <span className="font-mono text-2xs text-[var(--text-muted)]">
                      {new Date(alert.triggeredAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <div className="flex gap-2 mb-2">
                    <Badge variant={isResolved ? 'offline' : 'fault'} size="xs">{alert.status}</Badge>
                    <span className="font-mono text-2xs text-[var(--text-secondary)] py-0.5">
                      {alert.faultType.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {alert.detail && (
                    <p className="text-xs text-[var(--text-secondary)]">{alert.detail}</p>
                  )}
                  {alert.resolvedAt && (
                    <p className="text-2xs text-energy-400 font-mono mt-2">
                      Resolved {new Date(alert.resolvedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
