/**
 * app/api/sensors/[id]/route.ts
 * GET /api/sensors/:id               — latest snapshot for one panel
 * GET /api/sensors/:id?history=N     — last N snapshots (ring buffer)
 */

import { type NextRequest } from 'next/server';
import { engine, twinEngine, ok, err } from '@/lib/server/bootstrap';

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

  if (!panelId) return err(400, 'panelId is required');

  const historyParam = req.nextUrl.searchParams.get('history');
  const isHistory    = historyParam !== null;

  try {
    if (isHistory) {
      const points = Math.min(Math.max(parseInt(historyParam ?? '60', 10), 1), 300);
      const history = engine.getHistory(panelId, points);
      if (history.length === 0) return err(404, `No history for panel ${panelId}`);
      return ok(history, { panelCount: 1 });
    }

    // Single latest snapshot — run one tick to stay fresh
    engine.tick();
    const snapshot = engine.getSnapshot(panelId);
    if (!snapshot) return err(404, `Panel ${panelId} not found`);

    // Keep twin in sync
    twinEngine.update(snapshot, null);

    return ok(snapshot, { panelCount: 1 });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
