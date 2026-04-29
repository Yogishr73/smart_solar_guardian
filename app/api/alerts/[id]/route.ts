/**
 * app/api/alerts/[id]/route.ts
 * GET   /api/alerts/:id   — single alert
 * PATCH /api/alerts/:id   — acknowledge or resolve
 *   body: { status: 'acknowledged' | 'resolved', actionBy?: string }
 */

import { type NextRequest }          from 'next/server';
import { AlertStatus }               from '@/types/panel';
import { getAlertById, patchAlert, ok, err } from '@/lib/server/bootstrap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: { id: string };
}

export async function GET(
  _req: NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const alert = getAlertById(ctx.params.id);
  if (!alert) return err(404, `Alert ${ctx.params.id} not found`);
  return ok(alert);
}

export async function PATCH(
  req:  NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const alert = getAlertById(ctx.params.id);
  if (!alert) return err(404, `Alert ${ctx.params.id} not found`);

  let body: { status?: string; actionBy?: string };
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  const now      = new Date().toISOString();
  const actionBy = body.actionBy ?? 'operator';
  let   patch: Partial<typeof alert> = {};

  if (body.status === 'acknowledged') {
    if (alert.status === AlertStatus.Resolved) {
      return err(409, 'Alert is already resolved');
    }
    patch = {
      status:         AlertStatus.Acknowledged,
      acknowledgedAt: now,
      actionBy,
    };
  } else if (body.status === 'resolved') {
    patch = {
      status:         AlertStatus.Resolved,
      resolvedAt:     now,
      acknowledgedAt: alert.acknowledgedAt ?? now,
      actionBy,
    };
  } else {
    return err(400, 'status must be "acknowledged" or "resolved"');
  }

  const updated = patchAlert(ctx.params.id, patch);
  if (!updated) return err(500, 'Failed to update alert');
  return ok(updated);
}
