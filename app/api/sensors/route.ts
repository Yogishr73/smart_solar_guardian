/**
 * app/api/sensors/route.ts
 * GET /api/sensors — latest snapshot for every panel in the fleet
 */

import { NextResponse } from 'next/server';
import { engine, twinEngine, ok, err } from '@/lib/server/bootstrap';

export const dynamic  = 'force-dynamic';
export const runtime  = 'nodejs';

export async function GET(): Promise<Response> {
  try {
    // Advance simulator by one tick and return all live snapshots
    const snapshots = engine.tick();

    // Update twin engine with latest snapshots (no prediction on this path)
    twinEngine.updateFleet(snapshots);

    return ok(snapshots, { panelCount: snapshots.length });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
