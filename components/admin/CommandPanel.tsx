'use client';

/**
 * components/admin/CommandPanel.tsx
 * Operator controls that map 1-to-1 with real /api/admin/commands backend commands.
 *
 * Valid commands (must match app/api/admin/commands/route.ts):
 *   reset_engine | inject_cloud | inject_storm | get_fleet_summary
 *   inject_fault | clear_fault | set_maintenance | reload_model
 */

import React, { useState, useCallback } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

interface LogEntry {
  id:        number;
  command:   string;
  status:    'ok' | 'err';
  message:   string;
  ts:        string;
}

export function CommandPanel({ className }: { className?: string }) {
  const [loading, setLoading]     = useState<string | null>(null);
  const [log,     setLog]         = useState<LogEntry[]>([]);
  let nextId = 0;

  const addLog = useCallback((command: string, status: 'ok' | 'err', message: string) => {
    setLog((prev) => [
      { id: ++nextId, command, status, message, ts: new Date().toLocaleTimeString() },
      ...prev.slice(0, 49), // keep last 50
    ]);
  }, []); // eslint-disable-line

  const sendCommand = async (
    command:  string,
    payload:  Record<string, unknown> = {},
    panelId?: string,
  ) => {
    setLoading(command);
    try {
      const res = await fetch('/api/admin/commands', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ command, ...(panelId ? { panelId } : {}), payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
      const msg = data?.data?.message ?? JSON.stringify(data?.data ?? data, null, 2);
      addLog(command, 'ok', typeof msg === 'string' ? msg : JSON.stringify(msg));
    } catch (e) {
      addLog(command, 'err', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(null);
    }
  };

  const busy = loading !== null;

  return (
    <Card className={clsx('flex flex-col', className)}>
      <CardHeader
        title="Engine Command Bus"
        description="All commands wire to real backend API routes"
      />
      <div className="p-4 flex flex-col gap-4">

        {/* Row 1: Engine state */}
        <div>
          <p className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)] mb-2">Engine</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Button
              id="cmd-reset-engine"
              variant="outline"
              disabled={busy}
              onClick={() => sendCommand('reset_engine')}
            >
              Reset Engine
            </Button>
            <Button
              id="cmd-fleet-summary"
              variant="outline"
              disabled={busy}
              onClick={() => sendCommand('get_fleet_summary')}
            >
              Fleet Summary
            </Button>
            <Button
              id="cmd-inject-cloud"
              variant="outline"
              disabled={busy}
              className="border-void-400/30 text-void-300 hover:bg-void-500/10"
              onClick={() => sendCommand('inject_cloud', { level: 0.85 })}
            >
              Force Clouds
            </Button>
            <Button
              id="cmd-inject-storm"
              variant="outline"
              disabled={busy}
              className="border-fault-500/30 text-fault-400 hover:bg-fault-500/10"
              onClick={() => sendCommand('inject_storm', { durationTicks: 300 })}
            >
              Trigger Storm
            </Button>
          </div>
        </div>

        {/* Row 2: Fault injection on PANEL-001 */}
        <div>
          <p className="font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)] mb-2">PANEL-001 Quick Fault</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Button
              id="cmd-inject-soiling"
              variant="outline"
              disabled={busy}
              className="border-solar-500/30 text-solar-400 hover:bg-solar-500/10"
              onClick={() => sendCommand('inject_fault', { faultType: 'soiling', severity: 0.8 }, 'PANEL-001')}
            >
              Soiling
            </Button>
            <Button
              id="cmd-inject-hotspot"
              variant="outline"
              disabled={busy}
              className="border-fault-400/30 text-fault-400 hover:bg-fault-400/10"
              onClick={() => sendCommand('inject_fault', { faultType: 'hot_spot', severity: 0.9 }, 'PANEL-001')}
            >
              Hot Spot
            </Button>
            <Button
              id="cmd-inject-shading"
              variant="outline"
              disabled={busy}
              className="border-warn-400/30 text-warn-400 hover:bg-warn-400/10"
              onClick={() => sendCommand('inject_fault', { faultType: 'shading', severity: 0.7 }, 'PANEL-001')}
            >
              Shading
            </Button>
            <Button
              id="cmd-clear-fault"
              variant="primary"
              disabled={busy}
              className="border-energy-500/30 text-energy-400 bg-energy-500/10 hover:bg-energy-500/20"
              onClick={() => sendCommand('clear_fault', {}, 'PANEL-001')}
            >
              Clear Fault
            </Button>
          </div>
        </div>

        {/* Command output log */}
        <div className="flex-1 bg-[var(--surface-0)] border border-[var(--border-subtle)] rounded-lg p-3 min-h-[120px] max-h-[240px] overflow-auto custom-scrollbar font-mono text-xs">
          {loading ? (
            <span className="animate-pulse text-solar-400">Executing {loading}…</span>
          ) : log.length === 0 ? (
            <span className="text-[var(--text-muted)]">Command Bus Idle. Awaiting instructions.</span>
          ) : (
            <div className="space-y-1">
              {log.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2">
                  <span className="text-[var(--text-muted)] shrink-0">{entry.ts}</span>
                  <span className={entry.status === 'ok' ? 'text-energy-400' : 'text-fault-400'}>
                    [{entry.command}]
                  </span>
                  <span className="text-[var(--text-secondary)] break-all">{entry.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </Card>
  );
}
