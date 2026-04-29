/**
 * app/api/ai/predict/batch/route.ts
 * POST /api/ai/predict/batch
 *
 * Body: { snapshots: SensorSnapshot[], forceDeep?: boolean }
 * Runs predictBatch() over every snapshot and returns results
 * for all panels in one response. Used by useFleetPredictions().
 */

import { type NextRequest }  from 'next/server';
import type { SensorSnapshot } from '@/types/sensor';
import {
  engine,
  twinEngine,
  getModel,
  storePrediction,
  ok,
  err,
} from '@/lib/server/bootstrap';
import { predictBatch }     from '@/lib/ai/faultPredictor';
import type { PredictionResult } from '@/types/ai';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<Response> {
  let body: { snapshots?: SensorSnapshot[]; forceDeep?: boolean };
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  let snapshots = body?.snapshots ?? [];
  const forceDeep = body?.forceDeep ?? false;

  // If no snapshots provided, run one engine tick to get live fleet data
  if (snapshots.length === 0) {
    snapshots = engine.tick();
  }

  if (snapshots.length === 0) return err(503, 'Simulator has no active panels');

  try {
    const model    = getModel();
    const t0       = Date.now();
    const results  = predictBatch(snapshots, model, { forceDeep });

    // Build prediction map for twin update
    const predMap  = new Map<string, PredictionResult>();
    for (const r of results) {
      storePrediction(r.panelId, r.context.prediction);
      predMap.set(r.panelId, r.context.prediction);
    }

    // Batch-update twin engine
    twinEngine.updateFleet(snapshots, predMap);

    return ok({
      results: results.map((r) => ({
        panelId:    r.panelId,
        prediction: r.context.prediction,
        path:       r.context.path,
      })),
      totalMs: Date.now() - t0,
    }, { panelCount: results.length });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Batch prediction failed');
  }
}
