'use client';

/**
 * components/dashboard/AlertFeed.tsx
 * A scrolling list of active alerts with actionable buttons.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import type { PanelAlert } from '@/types/panel';
import { AlertSeverity } from '@/types/panel';

export interface AlertFeedProps {
  alerts: PanelAlert[];
  isLoading: boolean;
  onAcknowledge?: (alertId: string) => void;
  onResolve?: (alertId: string) => void;
  className?: string;
}

export function AlertFeed({ alerts, isLoading, onAcknowledge, onResolve, className }: AlertFeedProps) {
  const getSeverityBadge = (severity: AlertSeverity) => {
    switch (severity) {
      case AlertSeverity.Critical: return <Badge variant="fault" size="xs">CRITICAL</Badge>;
      case AlertSeverity.Warning:  return <Badge variant="warning" size="xs">WARNING</Badge>;
      case AlertSeverity.Info:     return <Badge variant="info" size="xs">INFO</Badge>;
      default:                     return <Badge size="xs">{severity}</Badge>;
    }
  };

  return (
    <Card className={clsx('flex flex-col h-full', className)}>
      <CardHeader title="Active Alerts" action={<Badge variant="fault" dot>{alerts.length} Active</Badge>} />
      <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
        {isLoading && alerts.length === 0 ? (
          <div className="flex justify-center p-4">
            <div className="h-6 w-6 rounded-full border-2 border-solar-500 border-t-transparent animate-spin" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-[var(--text-muted)]">
            <svg className="w-8 h-8 mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="font-mono text-sm">System Normal</p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div key={alert.id} className="p-3 rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] hover:border-solar-500/30 transition-colors">
              <div className="flex items-start justify-between mb-1">
                <div className="flex items-center gap-2">
                  {getSeverityBadge(alert.severity)}
                  <Link href={`/panel/${alert.panelId}`} className="font-mono text-xs text-[var(--text-primary)] font-semibold hover:text-solar-400 transition-colors">
                    {alert.panelId}
                  </Link>
                </div>
                <span className="font-mono text-2xs text-[var(--text-muted)]">
                  {new Date(alert.triggeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="text-sm text-[var(--text-primary)] leading-tight mb-1">{alert.title}</p>
              {alert.detail && (
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-3">{alert.detail}</p>
              )}
              <div className="flex items-center gap-2 mt-auto">
                {onAcknowledge && alert.status !== 'acknowledged' && alert.status !== 'resolved' && (
                  <Button variant="outline" size="sm" onClick={() => onAcknowledge(alert.id)} className="h-7 text-xs px-2 py-0">
                    Acknowledge
                  </Button>
                )}
                {onResolve && alert.status !== 'resolved' && (
                  <Button variant="primary" size="sm" onClick={() => onResolve(alert.id)} className="h-7 text-xs px-2 py-0">
                    Resolve
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
