/**
 * app/api/admin/commands/route.ts
 * POST /api/admin/commands
 *
 * Operator control plane — inject faults, trigger cleanings,
 * reset panels, change simulation parameters at runtime.
 *
 * Command schema:
 *  { command: CommandType, panelId?: string, payload?: object }
 *
 * Supported commands:
 *  inject_fault        — force a fault on a panel (panelId, faultType, severity?)
 *  clear_fault         — remove injected fault override (panelId)
 *  set_maintenance     — toggle maintenance mode (panelId, active: boolean)
 *  inject_cloud        — force cloud cover level (level: 0–1)
 *  inject_storm        — trigger storm event (durationTicks?: number)
 *  reset_engine        — reset simulator and twin engine to initial state
 *  reload_model        — re-run CSV training pipeline (csvContent string in payload)
 *  get_fleet_summary   — read-only fleet status dump (no mutation)
 */

import { type NextRequest }      from 'next/server';
import { FaultType }             from '@/types/panel';
import {
  engine,
  twinEngine,
  getModel,
  setModel,
  ok,
  err,
}                                from '@/lib/server/bootstrap';
import { trainModel }            from '@/lib/ai/csvTrainer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/* ══════════════════════════════════════════════════════════════
   COMMAND TYPES
   ══════════════════════════════════════════════════════════════ */

type CommandType =
  | 'inject_fault'
  | 'clear_fault'
  | 'set_maintenance'
  | 'inject_cloud'
  | 'inject_storm'
  | 'reset_engine'
  | 'reload_model'
  | 'get_fleet_summary';

interface CommandRequest {
  command:   CommandType;
  panelId?:  string;
  payload?:  Record<string, unknown>;
}

/* ══════════════════════════════════════════════════════════════
   HANDLER
   ══════════════════════════════════════════════════════════════ */

export async function POST(req: NextRequest): Promise<Response> {
  let body: CommandRequest;
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  const { command, panelId, payload = {} } = body;

  if (!command) return err(400, '"command" field is required');

  try {
    switch (command) {

      /* ── inject_fault ────────────────────────────────── */
      case 'inject_fault': {
        if (!panelId) return err(400, 'panelId is required for inject_fault');
        const faultType = payload.faultType as FaultType;
        if (!faultType || !Object.values(FaultType).includes(faultType)) {
          return err(400, `Invalid faultType: ${payload.faultType}`);
        }
        const severity = typeof payload.severity === 'number'
          ? Math.min(1, Math.max(0, payload.severity))
          : 0.8;
        engine.injectFault(panelId, faultType, severity);
        return ok({
          success:   true,
          panelId,
          faultType,
          severity,
          message:   `Fault "${faultType}" injected on ${panelId} at severity ${severity}`,
        });
      }

      /* ── clear_fault ─────────────────────────────────── */
      case 'clear_fault': {
        if (!panelId) return err(400, 'panelId is required for clear_fault');
        engine.clearFault(panelId);
        return ok({
          success: true,
          panelId,
          message: `Fault override cleared on ${panelId}. Panel resuming natural simulation.`,
        });
      }

      /* ── set_maintenance ─────────────────────────────── */
      case 'set_maintenance': {
        if (!panelId) return err(400, 'panelId is required for set_maintenance');
        const active = payload.active !== false;
        engine.setMaintenance(panelId, active);
        twinEngine.getTwin(panelId);
        return ok({
          success: true,
          panelId,
          active,
          message: `Panel ${panelId} maintenance mode: ${active ? 'ON' : 'OFF'}`,
        });
      }

      /* ── inject_cloud ────────────────────────────────── */
      case 'inject_cloud': {
        const level = typeof payload.level === 'number'
          ? Math.min(1, Math.max(0, payload.level))
          : 0.8;
        engine.injectCloud(level);
        return ok({
          success: true,
          level,
          message: `Cloud cover forced to ${(level * 100).toFixed(0)}%`,
        });
      }

      /* ── inject_storm ────────────────────────────────── */
      case 'inject_storm': {
        const durationTicks = typeof payload.durationTicks === 'number'
          ? Math.max(1, payload.durationTicks)
          : 900; // ~30 min at 2-sec tick
        engine.injectStorm(durationTicks);
        return ok({
          success:        true,
          durationTicks,
          durationMinutes: Math.round(durationTicks * 2 / 60),
          message:        `Storm event triggered for ~${Math.round(durationTicks * 2 / 60)} minutes`,
        });
      }

      /* ── reset_engine ────────────────────────────────── */
      case 'reset_engine': {
        engine.reset();
        return ok({
          success: true,
          message: 'Sensor engine and weather simulator reset to initial state.',
        });
      }

      /* ── reload_model ────────────────────────────────── */
      case 'reload_model': {
        const csvContent = payload.csvContent;
        if (typeof csvContent !== 'string' || csvContent.length < 100) {
          return err(400, 'payload.csvContent must be a non-empty CSV string');
        }
        const t0 = Date.now();
        const result = trainModel(csvContent);
        setModel(result.model);
        return ok({
          success:      true,
          rows:         result.parseResult.rows.length,
          dropped:      result.parseResult.droppedCount,
          accuracy:     +(result.evaluation.accuracy * 100).toFixed(1),
          macroF1:      +(result.evaluation.macroF1  * 100).toFixed(1),
          durationMs:   Date.now() - t0,
          modelVersion: result.model.version,
          message:      `Model retrained on ${result.parseResult.rows.length} rows. Accuracy: ${(result.evaluation.accuracy * 100).toFixed(1)}%`,
        });
      }

      /* ── get_fleet_summary ───────────────────────────── */
      case 'get_fleet_summary': {
        const summary     = engine.fleetSummary;
        const farmMetrics = twinEngine.getFarmMetrics();
        return ok({ fleetSummary: summary, farmMetrics });
      }

      default:
        return err(400, `Unknown command: ${command}`);
    }
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Command execution failed');
  }
}

/* ══════════════════════════════════════════════════════════════
   GET — list available commands (self-documenting)
   ══════════════════════════════════════════════════════════════ */

export async function GET(): Promise<Response> {
  return ok({
    commands: [
      { command: 'inject_fault',      params: ['panelId', 'payload.faultType', 'payload.severity?'], description: 'Force a fault on a panel' },
      { command: 'clear_fault',       params: ['panelId'],                                           description: 'Remove injected fault override' },
      { command: 'set_maintenance',   params: ['panelId', 'payload.active'],                         description: 'Toggle maintenance mode' },
      { command: 'inject_cloud',      params: ['payload.level'],                                     description: 'Force cloud cover level (0–1)' },
      { command: 'inject_storm',      params: ['payload.durationTicks?'],                            description: 'Trigger a storm event' },
      { command: 'reset_engine',      params: [],                                                    description: 'Reset simulator to initial state' },
      { command: 'reload_model',      params: ['payload.csvContent'],                                description: 'Retrain AI model from CSV string' },
      { command: 'get_fleet_summary', params: [],                                                    description: 'Read-only fleet status dump' },
    ],
  });
}
