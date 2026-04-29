/**
 * app/api/alerts/route.ts
 * GET  /api/alerts — list all alerts
 *   ?panelId=X  ?status=active|acknowledged|resolved  ?severity=critical|warning|info
 *   ?page=1  ?pageSize=20
 * POST /api/alerts — create a new alert
 */

import { type NextRequest }       from 'next/server';
import { AlertStatus, AlertSeverity } from '@/types/panel';
import type { PanelAlert }        from '@/types/panel';
import { getAllAlerts, addAlert, ok, err } from '@/lib/server/bootstrap';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/lib/utils/constants';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/* ── GET ─────────────────────────────────────────────────── */

export async function GET(req: NextRequest): Promise<Response> {
  const sp       = req.nextUrl.searchParams;
  const panelId  = sp.get('panelId');
  const status   = sp.get('status')   as AlertStatus   | null;
  const severity = sp.get('severity') as AlertSeverity | null;
  const page     = Math.max(1, parseInt(sp.get('page')     ?? '1',  10));
  const pageSize = Math.min(
    Math.max(1, parseInt(sp.get('pageSize') ?? String(DEFAULT_PAGE_SIZE), 10)),
    MAX_PAGE_SIZE,
  );

  try {
    let alerts = getAllAlerts();

    if (panelId)  alerts = alerts.filter((a) => a.panelId  === panelId);
    if (status)   alerts = alerts.filter((a) => a.status   === status);
    if (severity) alerts = alerts.filter((a) => a.severity === severity);

    // Sort: active first, then by triggeredAt descending
    alerts.sort((a, b) => {
      if (a.status === AlertStatus.Active && b.status !== AlertStatus.Active) return -1;
      if (b.status === AlertStatus.Active && a.status !== AlertStatus.Active) return  1;
      return new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime();
    });

    const total  = alerts.length;
    const start  = (page - 1) * pageSize;
    const paged  = alerts.slice(start, start + pageSize);

    return ok(paged, { total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}

/* ── POST: create alert ─────────────────────────────────── */

export async function POST(req: NextRequest): Promise<Response> {
  let body: Partial<PanelAlert>;
  try {
    body = await req.json();
  } catch {
    return err(400, 'Invalid JSON body');
  }

  if (!body.panelId || !body.faultType || !body.title) {
    return err(400, 'panelId, faultType, and title are required');
  }

  const now   = new Date().toISOString();
  const alert: PanelAlert = {
    id:             `ALERT-${Date.now()}`,
    panelId:        body.panelId,
    inverterId:     body.inverterId ?? '',
    severity:       body.severity       ?? AlertSeverity.Warning,
    status:         AlertStatus.Active,
    faultType:      body.faultType,
    title:          body.title,
    detail:         body.detail          ?? '',
    recommendation: body.recommendation  ?? '',
    triggeredAt:    now,
    acknowledgedAt: null,
    resolvedAt:     null,
    actionBy:       null,
    aiConfidence:   body.aiConfidence    ?? null,
    modelVersion:   body.modelVersion    ?? null,
  };

  addAlert(alert);
  return Response.json({ data: alert, meta: { computedAt: now } }, { status: 201 });
}
