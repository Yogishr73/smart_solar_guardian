'use client';

/**
 * components/dashboard/LiveStatusBar.tsx
 * Top status bar showing connection status and last update time.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Badge } from '@/components/ui/Badge';

export interface LiveStatusBarProps {
  lastUpdatedAt: string | null;
  error: Error | null;
  isPolling: boolean;
}

export function LiveStatusBar({ lastUpdatedAt, error, isPolling }: LiveStatusBarProps) {
  const timeString = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--:--';

  return (
    <div className="flex items-center justify-between bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 mb-6 shadow-sm">
      <div className="flex items-center gap-3">
        <Badge
          variant={error ? 'fault' : (isPolling ? 'online' : 'warning')}
          dot
          className="uppercase tracking-widest"
        >
          {error ? 'Connection Error' : (isPolling ? 'Live Engine Active' : 'Paused')}
        </Badge>
        {error && (
          <span className="text-xs text-fault-400 font-mono truncate max-w-xs">
            {error.message}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
        <span>Last Update:</span>
        <span className="text-[var(--text-primary)] font-medium">{timeString}</span>
      </div>
    </div>
  );
}
