'use client';

/**
 * hooks/usePrediction.ts
 * ─────────────────────────────────────────────────────────────
 * React hook for requesting AI fault predictions for one or
 * multiple panels. Integrates with useLiveSensors to
 * automatically re-predict whenever a new snapshot arrives.
 *
 * Three modes:
 *  1. usePanelPrediction(panelId) — auto-predicts every time
 *     a new snapshot is received for a single panel.
 *  2. useFleetPredictions() — batch prediction for all panels
 *     on every fleet snapshot update.
 *  3. usePredictionHistory(panelId) — loads past predictions.
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { SensorSnapshot }    from '@/types/sensor';
import type { PredictionResult }  from '@/types/ai';
import {
  fetchPrediction,
  fetchBatchPredictions,
  fetchPanelPredictionHistory,
  ApiError,
  type PredictResponse,
} from '@/lib/api/fetchPredictions';
import { POLL_INTERVAL_MS } from '@/lib/utils/constants';

/* ══════════════════════════════════════════════════════════════
   HOOK: usePanelPrediction
   ══════════════════════════════════════════════════════════════ */

export interface UsePanelPredictionReturn {
  prediction:  PredictionResult | null;
  path:        PredictResponse['path'] | null;
  isLoading:   boolean;
  error:       ApiError | null;
  /** Manually trigger a prediction on the provided snapshot */
  predict:     (snapshot: SensorSnapshot, forceDeep?: boolean) => Promise<void>;
}

/**
 * Auto-predict whenever `snapshot` changes (i.e. every poll).
 * Deduplicates: if snapshotId hasn't changed, skips the call.
 */
export function usePanelPrediction(
  snapshot:  SensorSnapshot | null,
  enabled    = true,
): UsePanelPredictionReturn {
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [path,       setPath]       = useState<PredictResponse['path'] | null>(null);
  const [isLoading,  setIsLoading]  = useState(false);
  const [error,      setError]      = useState<ApiError | null>(null);

  const lastSnapshotId = useRef<string | null>(null);

  const predict = useCallback(async (snap: SensorSnapshot, forceDeep = false) => {
    setIsLoading(true);
    try {
      const res = await fetchPrediction({ panelId: snap.panelId, snapshot: snap, forceDeep });
      setPrediction(res.prediction);
      setPath(res.path);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/ai/predict', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || !snapshot) return;
    if (snapshot.id === lastSnapshotId.current) return;   // deduplicate
    lastSnapshotId.current = snapshot.id;
    predict(snapshot);
  }, [snapshot, enabled, predict]);

  return { prediction, path, isLoading, error, predict };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useFleetPredictions
   ══════════════════════════════════════════════════════════════ */

export interface UseFleetPredictionsReturn {
  predictions:    Map<string, PredictionResult>;
  isLoading:      boolean;
  error:          ApiError | null;
  lastUpdatedAt:  string | null;
  /** Manually re-run batch prediction on the given snapshots */
  predictAll:     (snapshots: SensorSnapshot[], forceDeep?: boolean) => Promise<void>;
}

/**
 * Batch-predict for a fleet of snapshots.
 * Auto-runs whenever `snapshots` array reference changes (i.e. each poll).
 * Uses snapshot IDs to detect actual changes and avoid redundant calls.
 */
export function useFleetPredictions(
  snapshots:  SensorSnapshot[],
  enabled     = true,
): UseFleetPredictionsReturn {
  const [predictions,    setPredictions]    = useState<Map<string, PredictionResult>>(new Map());
  const [isLoading,      setIsLoading]      = useState(false);
  const [error,          setError]          = useState<ApiError | null>(null);
  const [lastUpdatedAt,  setLastUpdatedAt]  = useState<string | null>(null);

  const lastIdsRef = useRef<string>('');

  const predictAll = useCallback(async (
    snaps: SensorSnapshot[],
    forceDeep = false,
  ) => {
    if (snaps.length === 0) return;
    setIsLoading(true);
    try {
      const res = await fetchBatchPredictions({ snapshots: snaps, forceDeep });
      const map = new Map<string, PredictionResult>();
      for (const r of res.results) {
        map.set(r.panelId, r.prediction);
      }
      setPredictions(map);
      setLastUpdatedAt(new Date().toISOString());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/ai/predict/batch', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || snapshots.length === 0) return;
    // Only re-run if snapshot IDs have changed
    const ids = snapshots.map((s) => s.id).sort().join(',');
    if (ids === lastIdsRef.current) return;
    lastIdsRef.current = ids;
    predictAll(snapshots);
  }, [snapshots, enabled, predictAll]);

  return { predictions, isLoading, error, lastUpdatedAt, predictAll };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: usePredictionHistory
   ══════════════════════════════════════════════════════════════ */

export interface UsePredictionHistoryReturn {
  history:   PredictionResult[];
  isLoading: boolean;
  error:     ApiError | null;
  refresh:   () => void;
}

/**
 * Load recent prediction history for one panel.
 * Fetches once on mount; call refresh() to re-fetch.
 */
export function usePredictionHistory(
  panelId: string,
  limit    = 30,
): UsePredictionHistoryReturn {
  const [history,   setHistory]   = useState<PredictionResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error,     setError]     = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    if (!panelId) return;
    setIsLoading(true);
    try {
      const data = await fetchPanelPredictionHistory(panelId, limit);
      setHistory(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/ai/predict', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [panelId, limit]);

  useEffect(() => { load(); }, [load]);

  return { history, isLoading, error, refresh: load };
}
