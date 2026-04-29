'use client';

/**
 * components/analytics/AnalyticsFilterBar.tsx
 * Top bar for the analytics dashboard containing date range and export controls.
 */

import React from 'react';
import { clsx } from 'clsx';
import { DateRangePicker } from './DateRangePicker';
import { ExportButton } from './ExportButton';

export interface AnalyticsFilterBarProps {
  className?: string;
  onRangeChange?: (range: { start: Date; end: Date; label: string }) => void;
}

export function AnalyticsFilterBar({ className, onRangeChange }: AnalyticsFilterBarProps) {
  return (
    <div className={clsx('flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-xl shadow-sm', className)}>
      <div className="flex items-center gap-4">
        <h2 className="font-display font-semibold text-sm text-[var(--text-primary)]">Intelligence Center</h2>
        <div className="h-4 w-px bg-[var(--border-subtle)]" />
        <DateRangePicker onChange={onRangeChange} />
      </div>
      
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-2xs text-[var(--text-muted)] uppercase tracking-widest">Grouping:</span>
          <select className="bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-xs rounded-md px-2 py-1 outline-none">
            <option>Daily</option>
            <option>Weekly</option>
            <option>Monthly</option>
          </select>
        </div>
        <ExportButton />
      </div>
    </div>
  );
}
