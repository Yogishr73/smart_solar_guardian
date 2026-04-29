'use client';

/**
 * components/twin/TwinControlBar.tsx
 * Simulation controls for the digital twin (fault injection, clear).
 */

import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export interface TwinControlBarProps {
  panelId: string;
  className?: string;
}

interface ToastMsg { text: string; ok: boolean; }

export function TwinControlBar({ panelId, className }: TwinControlBarProps) {
  const [isInjecting, setIsInjecting] = useState(false);
  const [activeFault, setActiveFault] = useState<string>('none');
  const [toast, setToast]             = useState<ToastMsg | null>(null);

  const showToast = (text: string, ok: boolean) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 3000);
  };

  /** POST to /api/admin/commands with the correct body shape.
   *  Backend reads: body.command, body.panelId, body.payload */
  const sendCmd = async (command: string, extraPayload: Record<string, unknown> = {}) => {
    setIsInjecting(true);
    try {
      const res = await fetch('/api/admin/commands', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ command, panelId, payload: extraPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
      return data;
    } catch (e) {
      throw e;
    } finally {
      setIsInjecting(false);
    }
  };

  const injectFault = async (faultType: string) => {
    try {
      await sendCmd('inject_fault', { faultType, severity: 1.0 });
      setActiveFault(faultType);
      showToast(`Fault "${faultType}" injected on ${panelId}`, true);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Injection failed', false);
    }
  };

  const clearFault = async () => {
    try {
      await sendCmd('clear_fault');
      setActiveFault('none');
      showToast(`Fault cleared on ${panelId}`, true);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Clear failed', false);
    }
  };

  return (
    <div className={clsx('space-y-2', className)}>
      <Card className="flex flex-col sm:flex-row items-center justify-between p-4 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] flex items-center justify-center">
            <svg className="w-5 h-5 text-solar-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">Simulation Controls</h3>
            <p className="font-mono text-xs text-[var(--text-muted)]">Inject synthetic faults via backend engine</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeFault === 'none' ? 'primary' : 'outline'}
            size="sm"
            onClick={clearFault}
            disabled={isInjecting || activeFault === 'none'}
            id="twin-ctrl-normal"
          >
            {isInjecting && activeFault !== 'none' ? '…' : 'Normal'}
          </Button>
          <Button
            variant={activeFault === 'soiling' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => injectFault('soiling')}
            disabled={isInjecting}
            className="border-solar-500/30 text-solar-400 hover:bg-solar-500/10"
            id="twin-ctrl-soiling"
          >
            Soiling
          </Button>
          <Button
            variant={activeFault === 'hot_spot' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => injectFault('hot_spot')}
            disabled={isInjecting}
            className="border-fault-500/30 text-fault-400 hover:bg-fault-500/10"
            id="twin-ctrl-hotspot"
          >
            Hot Spot
          </Button>
          <Button
            variant={activeFault === 'shading' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => injectFault('shading')}
            disabled={isInjecting}
            className="border-void-400/30 text-void-300 hover:bg-void-500/10"
            id="twin-ctrl-shading"
          >
            Shading
          </Button>
        </div>
      </Card>

      {/* Toast feedback */}
      {toast && (
        <div className={clsx(
          'text-center font-mono text-xs px-4 py-2 rounded-lg border transition-all',
          toast.ok
            ? 'border-energy-500/40 bg-energy-500/10 text-energy-400'
            : 'border-fault-500/40 bg-fault-500/10 text-fault-400',
        )}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
