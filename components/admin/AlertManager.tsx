'use client';

/**
 * components/admin/AlertManager.tsx
 * Admin-level alert queue allowing bulk resolution and triage.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAlerts } from '@/hooks/usePanelData';

export function AlertManager({ className }: { className?: string }) {
  const { alerts, isLoading, resolve } = useAlerts({ status: 'active' });

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader 
        title="Alert Triage Queue" 
        action={
          <Badge variant="fault" size="xs">{alerts.length} Open</Badge>
        }
      />
      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
        {isLoading ? (
          <div className="text-center text-sm font-mono text-[var(--text-muted)] animate-pulse">Loading queue...</div>
        ) : alerts.length === 0 ? (
          <div className="text-center text-sm font-mono text-[var(--text-muted)]">No active alerts. Queue clear.</div>
        ) : (
          alerts.map(alert => (
            <div key={alert.id} className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)]">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-fault-400">{alert.panelId}</span>
                  <span className="font-mono text-2xs text-[var(--text-muted)]">{new Date(alert.triggeredAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-[var(--text-primary)]">{alert.title}</p>
                <p className="text-xs text-[var(--text-secondary)] font-mono mt-1">{alert.faultType.replace(/_/g, ' ')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => resolve(alert.id, 'admin')} className="text-xs">
                Force Resolve
              </Button>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
