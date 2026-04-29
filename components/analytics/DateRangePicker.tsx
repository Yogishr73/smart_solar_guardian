'use client';

/**
 * components/analytics/DateRangePicker.tsx
 * A stylized date range selector.
 */

import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';

export interface DateRangePickerProps {
  className?: string;
  onChange?: (range: { start: Date; end: Date; label: string }) => void;
}

const PRESETS = [
  { label: 'Today', days: 0 },
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: 'YTD', days: 365 },
];

export function DateRangePicker({ className, onChange }: DateRangePickerProps) {
  const [active, setActive] = useState('7D');

  const handleSelect = (preset: typeof PRESETS[0]) => {
    setActive(preset.label);
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - preset.days);
    if (onChange) onChange({ start, end, label: preset.label });
  };

  return (
    <div className={clsx('flex items-center gap-1 bg-[var(--surface-3)] p-1 rounded-lg border border-[var(--border-subtle)]', className)}>
      {PRESETS.map((preset) => (
        <button
          key={preset.label}
          onClick={() => handleSelect(preset)}
          className={clsx(
            'px-3 py-1 font-mono text-xs rounded-md transition-colors',
            active === preset.label 
              ? 'bg-[var(--surface-4)] text-[var(--text-primary)] shadow-sm' 
              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          )}
        >
          {preset.label}
        </button>
      ))}
      <div className="w-px h-4 bg-[var(--border-subtle)] mx-1" />
      <button className="px-3 py-1 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] flex items-center gap-1">
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        Custom
      </button>
    </div>
  );
}
