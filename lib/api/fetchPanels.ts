/**
 * lib/api/fetchPanels.ts
 * ─────────────────────────────────────────────────────────────
 * Typed fetch wrappers for the /api/panels and /api/alerts
 * endpoints.
 * ─────────────────────────────────────────────────────────────
 */

import type { SolarPanel, PanelAlert, PanelStatus, FaultType } from '@/types/panel';
import type { PanelTwin } from '@/types/twin';
import { API_ROUTES } from '@/lib/utils/constants';
import { ApiError, type ApiResponse, type PollingHandle, startPolling } from './fetchSensors';

/* ══════════════════════════════════════════════════════════════
   INTERNAL FETCH HELPER (re-uses same pattern as fetchSensors)
   ══════════════════════════════════════════════════════════════ */

async function apiFetch<T>(route: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(route, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    let message = res.statusText;
    try { const b = await res.json(); message = b?.error ?? b?.message ?? message; } catch {}
    throw new ApiError(res.status, route, message);
  }
  return res.json() as Promise<T>;
}

/* ══════════════════════════════════════════════════════════════
   QUERY PARAMS FOR LIST ENDPOINTS
   ══════════════════════════════════════════════════════════════ */

export interface PanelListQuery {
  status?:    PanelStatus;
  faultType?: FaultType;
  inverterId?: string;
  page?:      number;
  pageSize?:  number;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const pairs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return pairs.length ? `?${pairs.join('&')}` : '';
}

/* ══════════════════════════════════════════════════════════════
   PANEL FETCHERS
   ══════════════════════════════════════════════════════════════ */

/**
 * Fetch all solar panels (optionally filtered).
 * GET /api/panels
 */
export async function fetchPanels(query: PanelListQuery = {}): Promise<SolarPanel[]> {
  const qs  = buildQuery(query as Record<string, string | number | undefined>);
  const res = await apiFetch<ApiResponse<SolarPanel[]>>(`${API_ROUTES.panels}${qs}`);
  return res.data;
}

/**
 * Fetch a single panel by ID.
 * GET /api/panels/:id
 */
export async function fetchPanel(panelId: string): Promise<SolarPanel> {
  const res = await apiFetch<ApiResponse<SolarPanel>>(API_ROUTES.panelById(panelId));
  return res.data;
}

/**
 * Fetch the digital twin state for a single panel.
 * GET /api/twin/panels/:id
 */
export async function fetchPanelTwin(panelId: string): Promise<PanelTwin> {
  const res = await apiFetch<ApiResponse<PanelTwin>>(API_ROUTES.panelTwin(panelId));
  return res.data;
}

/* ══════════════════════════════════════════════════════════════
   ALERT FETCHERS
   ══════════════════════════════════════════════════════════════ */

export interface AlertListQuery {
  panelId?:  string;
  status?:   string;
  severity?: string;
  page?:     number;
  pageSize?: number;
}

/**
 * Fetch all alerts (optionally filtered).
 * GET /api/alerts
 */
export async function fetchAlerts(query: AlertListQuery = {}): Promise<PanelAlert[]> {
  const qs  = buildQuery(query as Record<string, string | number | undefined>);
  const res = await apiFetch<ApiResponse<PanelAlert[]>>(`${API_ROUTES.alerts}${qs}`);
  return res.data;
}

/**
 * Fetch one alert by ID.
 * GET /api/alerts/:id
 */
export async function fetchAlert(alertId: string): Promise<PanelAlert> {
  const res = await apiFetch<ApiResponse<PanelAlert>>(API_ROUTES.alertById(alertId));
  return res.data;
}

/**
 * Acknowledge an alert.
 * PATCH /api/alerts/:id  { status: 'acknowledged' }
 */
export async function acknowledgeAlert(
  alertId: string,
  actionBy: string,
): Promise<PanelAlert> {
  const res = await apiFetch<ApiResponse<PanelAlert>>(
    API_ROUTES.alertById(alertId),
    {
      method:  'PATCH',
      body:    JSON.stringify({ status: 'acknowledged', actionBy }),
    },
  );
  return res.data;
}

/**
 * Resolve an alert.
 * PATCH /api/alerts/:id  { status: 'resolved' }
 */
export async function resolveAlert(
  alertId: string,
  actionBy: string,
): Promise<PanelAlert> {
  const res = await apiFetch<ApiResponse<PanelAlert>>(
    API_ROUTES.alertById(alertId),
    {
      method: 'PATCH',
      body:   JSON.stringify({ status: 'resolved', actionBy }),
    },
  );
  return res.data;
}

export { ApiError, startPolling };
export type { ApiResponse, PollingHandle };
