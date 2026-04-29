/**
 * app/api/twin/panels/[id]/route.ts
 * GET   /api/twin/panels/:id         — full PanelTwin state
 * PATCH /api/twin/panels/:id         — set pinned / notes
 */

import { type NextRequest } from 'next/server';
import { engine, twinEngine, getModel, storePrediction, ok, err } from '@/lib/server/bootstrap';
import { predict }          from '@/lib/ai/faultPredictor';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: { id: string };
}

export async function GET(
  req:  NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const panelId = ctx.params.id;

  try {
    // Tick to get fresh snapshot
    engine.tick();
    const snapshot = engine.getSnapshot(panelId);
    if (!snapshot) return err(404, `Panel ${panelId} not found`);

    // Run prediction for this panel
    const model   = getModel();
    const context = predict(snapshot, model);
    storePrediction(panelId, context.prediction);

    // Update twin with latest snapshot + prediction
    const twin = twinEngine.update(snapshot, context.prediction);

    return ok(twin, { panelCount: 1 });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}

export async function PATCH(
  req:  NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const panelId = ctx.params.id;
  let body: { pinned?: boolean; notes?: string };
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  try {
    if (typeof body.pinned === 'boolean') {
      twinEngine.setPinned(panelId, body.pinned);
    }
    if (typeof body.notes === 'string') {
      twinEngine.setNotes(panelId, body.notes);
    }

    const twin = twinEngine.getTwin(panelId);
    if (!twin) return err(404, `Twin for panel ${panelId} not found`);
    return ok(twin);
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
