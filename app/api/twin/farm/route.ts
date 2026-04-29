/**
 * app/api/twin/farm/route.ts
 * GET /api/twin/farm — FarmTwinMetrics aggregate for all panels.
 *
 * Called by useLiveSensors() in tandem with /api/sensors.
 * Advances the engine one tick so farm metrics reflect the
 * current simulated instant.
 */

import { engine, twinEngine, ok, err } from '@/lib/server/bootstrap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(): Promise<Response> {
  try {
    // Tick the simulator to get fresh snapshots
    const snapshots = engine.tick();

    // Sync twin engine (no predictions on this fast path)
    twinEngine.updateFleet(snapshots);

    // Compute and return farm-level aggregate
    const farmMetrics = twinEngine.getFarmMetrics();

    return ok(farmMetrics, {
      panelCount: snapshots.length,
      fromCache:  false,
    });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
