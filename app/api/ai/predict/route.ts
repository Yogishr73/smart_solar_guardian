/**
 * app/api/ai/predict/route.ts
 * POST /api/ai/predict
 * GET  /api/ai/predict?panelId=X&limit=N  — prediction history
 *
 * POST body: { panelId, snapshot, forceDeep? }
 * Returns PredictResponse wrapped in ApiResponse envelope.
 */

import { type NextRequest }  from 'next/server';
import type { SensorSnapshot } from '@/types/sensor';
import {
  engine,
  getModel,
  storePrediction,
  getPredictionHistory,
  ok,
  err,
} from '@/lib/server/bootstrap';
import { predict }          from '@/lib/ai/faultPredictor';
import { twinEngine }       from '@/lib/server/bootstrap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/* ── GET: prediction history ──────────────────────────────── */

export async function GET(req: NextRequest): Promise<Response> {
  const panelId = req.nextUrl.searchParams.get('panelId');
  const limit   = Math.min(
    Math.max(parseInt(req.nextUrl.searchParams.get('limit') ?? '30', 10), 1),
    200,
  );

  if (!panelId) return err(400, 'panelId query param is required');

  const history = getPredictionHistory(panelId, limit);
  return ok(history, { panelCount: 1, fromCache: true });
}

/* ── POST: single panel prediction ───────────────────────── */

export async function POST(req: NextRequest): Promise<Response> {
  let body: { panelId?: string; snapshot?: SensorSnapshot; forceDeep?: boolean };
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  const { panelId, snapshot: bodySnap, forceDeep = false } = body;

  if (!panelId) return err(400, 'panelId is required');

  // Use provided snapshot or get latest from engine
  let snapshot: SensorSnapshot | null = bodySnap ?? null;
  if (!snapshot) {
    engine.tick();
    snapshot = engine.getSnapshot(panelId);
  }
  if (!snapshot) return err(404, `Panel ${panelId} not found`);

  try {
    const model   = getModel();
    const context = predict(snapshot, model, { forceDeep });

    // Persist for history endpoint
    storePrediction(panelId, context.prediction);

    // Update twin with prediction overlay
    twinEngine.update(snapshot, context.prediction);

    return ok({
      prediction: context.prediction,
      path:       context.path,
      computeMs:  context.totalMs,
      fromCache:  false,
    });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Prediction failed');
  }
}
