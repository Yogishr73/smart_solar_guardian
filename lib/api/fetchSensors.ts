/**
 * lib/api/fetchSensors.ts
 * ─────────────────────────────────────────────────────────────
 * Typed fetch wrappers for the /api/sensors endpoints.
 *
 * All functions are async, return typed data, and throw a
 * typed ApiError on HTTP failures. Safe to call from both
 * server components (with absolute URL) and client hooks.
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot }   from '@/types/sensor';
import type { FarmTwinMetrics }  from '@/types/twin';
import { API_ROUTES, POLL_INTERVAL_MS } from '@/lib/utils/constants';

/* ══════════════════════════════════════════════════════════════
   SHARED ERROR TYPE
   ══════════════════════════════════════════════════════════════ */

export class ApiError extends Error {
  constructor(
    public readonly status:  number,
    public readonly route:   string,
    message:                 string,
  ) {
    super(`[${status}] ${route} — ${message}`);
    this.name = 'ApiError';
  }
}

/* ══════════════════════════════════════════════════════════════
   RESPONSE ENVELOPE
   All API responses are wrapped in { data, meta }.
   ══════════════════════════════════════════════════════════════ */

export interface ApiResponse<T> {
  data:       T;
  meta?: {
    computedAt:     string;
    pollIntervalMs: number;
    panelCount?:    number;
    fromCache?:     boolean;
  };
}

/* ══════════════════════════════════════════════════════════════
   FETCH HELPER
   ══════════════════════════════════════════════════════════════ */

async function apiFetch<T>(
  route:   string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(route, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body?.error ?? body?.message ?? message;
    } catch { /* not JSON */ }
    throw new ApiError(res.status, route, message);
  }

  return res.json() as Promise<T>;
}

/* ══════════════════════════════════════════════════════════════
   SENSOR FETCHERS
   ══════════════════════════════════════════════════════════════ */

/**
 * Fetch the latest SensorSnapshot for every panel in the fleet.
 * Corresponds to GET /api/sensors
 */
export async function fetchFleetSnapshots(): Promise<SensorSnapshot[]> {
  const res = await apiFetch<ApiResponse<SensorSnapshot[]>>(API_ROUTES.sensors);
  return res.data;
}

/**
 * Fetch the latest SensorSnapshot for a single panel.
 * Corresponds to GET /api/sensors/:id
 */
export async function fetchPanelSnapshot(panelId: string): Promise<SensorSnapshot> {
  const route = API_ROUTES.sensorById(panelId);
  const res   = await apiFetch<ApiResponse<SensorSnapshot>>(route);
  return res.data;
}

/**
 * Fetch the last N snapshots for a panel (historical series).
 * Corresponds to GET /api/sensors/:id?history=N
 */
export async function fetchPanelHistory(
  panelId: string,
  points   = 60,
): Promise<SensorSnapshot[]> {
  const route = `${API_ROUTES.sensorById(panelId)}?history=${points}`;
  const res   = await apiFetch<ApiResponse<SensorSnapshot[]>>(route);
  return res.data;
}

/**
 * Fetch the farm-level twin metrics aggregate.
 * Corresponds to GET /api/twin/farm
 */
export async function fetchFarmMetrics(): Promise<FarmTwinMetrics> {
  const res = await apiFetch<ApiResponse<FarmTwinMetrics>>(API_ROUTES.farmTwin);
  return res.data;
}

/* ══════════════════════════════════════════════════════════════
   POLLING UTILITY
   Returns a handle that calls `callback` every `intervalMs`.
   Designed for use inside useEffect cleanup patterns.
   ══════════════════════════════════════════════════════════════ */

export interface PollingHandle {
  stop: () => void;
}

export function startPolling(
  callback:    () => void | Promise<void>,
  intervalMs   = POLL_INTERVAL_MS,
): PollingHandle {
  let timer: ReturnType<typeof setInterval> | null = null;

  const run = () => {
    const result = callback();
    if (result instanceof Promise) result.catch(console.error);
  };

  run(); // immediate first call
  timer = setInterval(run, intervalMs);

  return {
    stop: () => { if (timer !== null) clearInterval(timer); },
  };
}
