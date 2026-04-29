'use client';

/**
 * hooks/useLiveSensors.ts
 * ─────────────────────────────────────────────────────────────
 * Polls /api/sensors at the configured interval and returns
 * the latest SensorSnapshot for every panel in the fleet.
 *
 * PERF FIX: snapshotList is now a stable ref — only replaced when
 * the underlying Map actually changes (keyed on computedAt string).
 * This prevents useFleetPredictions and storeTwinUpdate effects
 * from firing on every render even when data is unchanged.
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { SensorSnapshot }  from '@/types/sensor';
import type { FarmTwinMetrics } from '@/types/twin';
import {
  fetchFleetSnapshots,
  fetchPanelSnapshot,
  fetchFarmMetrics,
  startPolling,
  ApiError,
} from '@/lib/api/fetchSensors';
import { POLL_INTERVAL_MS } from '@/lib/utils/constants';

/* ══════════════════════════════════════════════════════════════
   FLEET HOOK — all panels
   ══════════════════════════════════════════════════════════════ */

export interface UseLiveSensorsReturn {
  /** Latest snapshot per panel, keyed by panelId */
  snapshots:     Map<string, SensorSnapshot>;
  /** Flat array of latest snapshots — STABLE REF until data changes */
  snapshotList:  SensorSnapshot[];
  /** Farm-level KPI aggregate */
  farmMetrics:   FarmTwinMetrics | null;
  /** True on the very first load */
  isLoading:     boolean;
  /** Last error from any fetch, null if none */
  error:         ApiError | null;
  /** ISO string of last successful fetch */
  lastUpdatedAt: string | null;
  /** Manually trigger an immediate refresh */
  refresh:       () => void;
}

export function useLiveSensors(
  intervalMs: number = POLL_INTERVAL_MS,
): UseLiveSensorsReturn {
  const [snapshots,     setSnapshots]     = useState<Map<string, SensorSnapshot>>(new Map());
  const [farmMetrics,   setFarmMetrics]   = useState<FarmTwinMetrics | null>(null);
  const [isLoading,     setIsLoading]     = useState(true);
  const [error,         setError]         = useState<ApiError | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [list, farm] = await Promise.all([
        fetchFleetSnapshots(),
        fetchFarmMetrics(),
      ]);
      // Build new Map — only update state if content actually changed
      setSnapshots((prev) => {
        // Compare by first panel's timestamp as a cheap change-detector
        const firstNew = list[0]?.timestamp;
        const firstOld = prev.values().next().value?.timestamp;
        if (firstNew === firstOld && prev.size === list.length) return prev;
        return new Map(list.map((s) => [s.panelId, s]));
      });
      setFarmMetrics(farm);
      setLastUpdatedAt(new Date().toISOString());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/sensors', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const handle = startPolling(fetchAll, intervalMs);
    return () => handle.stop();
  }, [fetchAll, intervalMs]);

  // PERF FIX: derive snapshotList with useMemo so the array reference
  // is only replaced when the Map object itself changes — not on every render.
  const snapshotList = useMemo(() => [...snapshots.values()], [snapshots]);

  return {
    snapshots,
    snapshotList,
    farmMetrics,
    isLoading,
    error,
    lastUpdatedAt,
    refresh: fetchAll,
  };
}

/* ══════════════════════════════════════════════════════════════
   SINGLE PANEL SENSOR HOOK
   ══════════════════════════════════════════════════════════════ */

export interface UsePanelSensorReturn {
  snapshot:      SensorSnapshot | null;
  isLoading:     boolean;
  error:         ApiError | null;
  lastUpdatedAt: string | null;
  refresh:       () => void;
}

export function usePanelSensor(
  panelId:    string,
  intervalMs: number = POLL_INTERVAL_MS,
): UsePanelSensorReturn {
  const [snapshot,      setSnapshot]      = useState<SensorSnapshot | null>(null);
  const [isLoading,     setIsLoading]     = useState(true);
  const [error,         setError]         = useState<ApiError | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  // Track last seen snapshot id to avoid redundant state updates
  const lastIdRef = useRef<string | null>(null);

  const fetchFn = useCallback(async () => {
    if (!panelId) return;
    try {
      const snap = await fetchPanelSnapshot(panelId);
      // Only update state if the snapshot actually changed
      if (snap.id !== lastIdRef.current) {
        lastIdRef.current = snap.id;
        setSnapshot(snap);
        setLastUpdatedAt(new Date().toISOString());
        setError(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, `/api/sensors/${panelId}`, String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [panelId]);

  useEffect(() => {
    // Reset on panelId change
    lastIdRef.current = null;
    const handle = startPolling(fetchFn, intervalMs);
    return () => handle.stop();
  }, [fetchFn, intervalMs]);

  return { snapshot, isLoading, error, lastUpdatedAt, refresh: fetchFn };
}
