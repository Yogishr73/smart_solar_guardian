/**
 * lib/api/fetchPredictions.ts
 * ─────────────────────────────────────────────────────────────
 * Typed fetch wrappers for the /api/ai/* prediction endpoints.
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot }         from '@/types/sensor';
import type { PredictionResult }        from '@/types/ai';
import { API_ROUTES }                   from '@/lib/utils/constants';
import { ApiError, type ApiResponse }   from './fetchSensors';

/* ══════════════════════════════════════════════════════════════
   INTERNAL FETCH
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
   REQUEST / RESPONSE SHAPES
   ══════════════════════════════════════════════════════════════ */

export interface PredictRequest {
  panelId:    string;
  snapshot:   SensorSnapshot;
  /** If true, bypasses the fast-healthy Stage 1 shortcut */
  forceDeep?: boolean;
}

export interface BatchPredictRequest {
  snapshots:  SensorSnapshot[];
  forceDeep?: boolean;
}

export interface PredictResponse {
  prediction:      PredictionResult;
  /** Which inference path was taken */
  path:            'fast_healthy' | 'fast_fault' | 'deep_match';
  /** ms taken server-side */
  computeMs:       number;
  fromCache:       boolean;
}

export interface BatchPredictResponse {
  results:  Array<{ panelId: string; prediction: PredictionResult; path: string }>;
  totalMs:  number;
}

/* ══════════════════════════════════════════════════════════════
   PREDICTION FETCHERS
   ══════════════════════════════════════════════════════════════ */

/**
 * Request a fault prediction for one panel snapshot.
 * POST /api/ai/predict
 */
export async function fetchPrediction(
  req: PredictRequest,
): Promise<PredictResponse> {
  const res = await apiFetch<ApiResponse<PredictResponse>>(
    API_ROUTES.predict,
    { method: 'POST', body: JSON.stringify(req) },
  );
  return res.data;
}

/**
 * Request predictions for an entire fleet snapshot batch.
 * POST /api/ai/predict/batch
 */
export async function fetchBatchPredictions(
  req: BatchPredictRequest,
): Promise<BatchPredictResponse> {
  const res = await apiFetch<ApiResponse<BatchPredictResponse>>(
    API_ROUTES.predictBatch,
    { method: 'POST', body: JSON.stringify(req) },
  );
  return res.data;
}

/**
 * Fetch the N most recent PredictionResults for a panel.
 * GET /api/ai/predict?panelId=:id&limit=N
 */
export async function fetchPanelPredictionHistory(
  panelId: string,
  limit    = 30,
): Promise<PredictionResult[]> {
  const route = `${API_ROUTES.predict}?panelId=${encodeURIComponent(panelId)}&limit=${limit}`;
  const res   = await apiFetch<ApiResponse<PredictionResult[]>>(route);
  return res.data;
}

export { ApiError };
export type { ApiResponse };
