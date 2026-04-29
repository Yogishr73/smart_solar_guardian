/**
 * app/api/sensors/history/route.ts
 * GET /api/sensors/history?panelId=X&points=N
 * Returns the last N snapshots for a panel from the ring buffer.
 * Alternative to /api/sensors/:id?history=N — useful when panelId
 * is passed as a query param from chart widgets.
 */

import { type NextRequest } from 'next/server';
import { engine, ok, err } from '@/lib/server/bootstrap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<Response> {
  const panelId = req.nextUrl.searchParams.get('panelId');
  const points  = Math.min(
    Math.max(parseInt(req.nextUrl.searchParams.get('points') ?? '60', 10), 1),
    300,
  );

  if (!panelId) return err(400, 'panelId query param is required');

  try {
    const history = engine.getHistory(panelId, points);
    if (history.length === 0) {
      // If no history yet, tick once and retry
      engine.tick();
      const fresh = engine.getHistory(panelId, points);
      return ok(fresh, { panelCount: 1, fromCache: false });
    }
    return ok(history, { panelCount: 1, fromCache: true });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
