'use client';

/**
 * components/panel/FaultBadge.tsx
 * Custom badge specifically for displaying FaultType with icon and mapped colors.
 */

import React from 'react';
import { clsx } from 'clsx';
import { Badge } from '@/components/ui/Badge';
import { FaultType } from '@/types/panel';

export interface FaultBadgeProps {
  faultType: FaultType;
  confidence?: number;
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}

export function FaultBadge({ faultType, confidence, className, size = 'sm' }: FaultBadgeProps) {
  const getBadgeVariant = () => {
    switch (faultType) {
      case FaultType.None:
        return 'online';
      case FaultType.Soiling:
      case FaultType.Delamination:
      case FaultType.SnailTrail:
        return 'solar';
      case FaultType.PIDEffect:
      case FaultType.BypassDiode:
        return 'warning';
      case FaultType.MicroCrack:
      case FaultType.HotSpot:
      case FaultType.StringOpen:
      case FaultType.StringShort:
      case FaultType.InverterFault:
        return 'fault';
      case FaultType.Shading:
      case FaultType.WeatherEvent:
        return 'info';
      default:
        return 'offline';
    }
  };

  const formattedLabel = faultType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className={clsx('flex items-center gap-2', className)}>
      <Badge variant={getBadgeVariant()} size={size} dot>
        {formattedLabel}
      </Badge>
      {confidence !== undefined && faultType !== FaultType.None && (
        <span className="font-mono text-2xs text-[var(--text-muted)] bg-[var(--surface-3)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]">
          {(confidence * 100).toFixed(1)}% Conf
        </span>
      )}
    </div>
  );
}
