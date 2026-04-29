'use client';

/**
 * hooks/usePanelData.ts
 * ─────────────────────────────────────────────────────────────
 * Manages the full SolarPanel entity list and per-panel detail,
 * including alerts. Does NOT poll — panels change infrequently.
 * Uses a local TTL cache to avoid redundant fetches within the
 * same session.
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { SolarPanel, PanelAlert, PanelStatus, FaultType } from '@/types/panel';
import {
  fetchPanels,
  fetchPanel,
  fetchAlerts,
  acknowledgeAlert,
  resolveAlert,
  ApiError,
  type PanelListQuery,
  type AlertListQuery,
} from '@/lib/api/fetchPanels';

/* ══════════════════════════════════════════════════════════════
   LOCAL TTL CACHE (module-level — survives component remounts)
   ══════════════════════════════════════════════════════════════ */

const CACHE_TTL = 30_000; // 30 seconds

interface CacheEntry<T> {
  data:      T;
  fetchedAt: number;
}

const panelCache     = new Map<string, CacheEntry<SolarPanel>>();
const panelListCache = new Map<string, CacheEntry<SolarPanel[]>>();
const alertCache     = new Map<string, CacheEntry<PanelAlert[]>>();

function cacheGet<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CACHE_TTL) { map.delete(key); return null; }
  return entry.data;
}

function cacheSet<T>(map: Map<string, CacheEntry<T>>, key: string, data: T): void {
  map.set(key, { data, fetchedAt: Date.now() });
}

/* ══════════════════════════════════════════════════════════════
   HOOK: usePanelList
   Full list of solar panels, with optional filter.
   ══════════════════════════════════════════════════════════════ */

export interface UsePanelListReturn {
  panels:        SolarPanel[];
  isLoading:     boolean;
  error:         ApiError | null;
  /** Panels keyed by id for O(1) lookup */
  panelsById:    Map<string, SolarPanel>;
  /** Filter by status */
  filterStatus:  (status: PanelStatus | null) => SolarPanel[];
  /** Filter by fault type */
  filterFault:   (fault: FaultType | null) => SolarPanel[];
  refresh:       () => void;
}

export function usePanelList(query: PanelListQuery = {}): UsePanelListReturn {
  const cacheKey = JSON.stringify(query);
  const [panels,    setPanels]    = useState<SolarPanel[]>(() => cacheGet(panelListCache, cacheKey) ?? []);
  const [isLoading, setIsLoading] = useState(panels.length === 0);
  const [error,     setError]     = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    const cached = cacheGet(panelListCache, cacheKey);
    if (cached) { setPanels(cached); setIsLoading(false); return; }
    try {
      setIsLoading(true);
      const data = await fetchPanels(query);
      setPanels(data);
      cacheSet(panelListCache, cacheKey, data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/panels', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [cacheKey]);

  useEffect(() => { load(); }, [load]);

  // PERF: memoize derived values to avoid re-allocating on every render
  const panelsById = useMemo(() => new Map(panels.map((p) => [p.id, p])), [panels]);
  const filterStatus = useCallback((s: PanelStatus | null) =>
    s ? panels.filter((p) => p.status === s) : panels, [panels]);
  const filterFault = useCallback((f: FaultType | null) =>
    f ? panels.filter((p) => p.faultType === f) : panels, [panels]);

  return { panels, isLoading, error, panelsById, filterStatus, filterFault, refresh: load };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: usePanelDetail
   Single panel entity with TTL cache.
   ══════════════════════════════════════════════════════════════ */

export interface UsePanelDetailReturn {
  panel:     SolarPanel | null;
  isLoading: boolean;
  error:     ApiError | null;
  refresh:   () => void;
}

export function usePanelDetail(panelId: string): UsePanelDetailReturn {
  const [panel,     setPanel]     = useState<SolarPanel | null>(() => cacheGet(panelCache, panelId));
  const [isLoading, setIsLoading] = useState(panel === null);
  const [error,     setError]     = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    if (!panelId) return;
    const cached = cacheGet(panelCache, panelId);
    if (cached) { setPanel(cached); setIsLoading(false); return; }
    try {
      setIsLoading(true);
      const data = await fetchPanel(panelId);
      setPanel(data);
      cacheSet(panelCache, panelId, data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, `/api/panels/${panelId}`, String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [panelId]);

  useEffect(() => { load(); }, [load]);

  return { panel, isLoading, error, refresh: load };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useAlerts
   Alert list with acknowledge / resolve mutations.
   ══════════════════════════════════════════════════════════════ */

export interface UseAlertsReturn {
  alerts:      PanelAlert[];
  isLoading:   boolean;
  error:       ApiError | null;
  isMutating:  boolean;
  acknowledge: (alertId: string, actionBy?: string) => Promise<void>;
  resolve:     (alertId: string, actionBy?: string) => Promise<void>;
  refresh:     () => void;
}

export function useAlerts(query: AlertListQuery = {}): UseAlertsReturn {
  const cacheKey    = `alerts:${JSON.stringify(query)}`;
  const [alerts,     setAlerts]     = useState<PanelAlert[]>(() => cacheGet(alertCache, cacheKey) ?? []);
  const [isLoading,  setIsLoading]  = useState(alerts.length === 0);
  const [isMutating, setIsMutating] = useState(false);
  const [error,      setError]      = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await fetchAlerts(query);
      setAlerts(data);
      cacheSet(alertCache, cacheKey, data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, '/api/alerts', String(err)));
    } finally {
      setIsLoading(false);
    }
  }, [cacheKey]);

  useEffect(() => { load(); }, [load]);

  const acknowledge = useCallback(async (alertId: string, actionBy = 'operator') => {
    setIsMutating(true);
    try {
      const updated = await acknowledgeAlert(alertId, actionBy);
      setAlerts((prev) => prev.map((a) => a.id === alertId ? updated : a));
      alertCache.delete(cacheKey);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, `/api/alerts/${alertId}`, String(err)));
    } finally {
      setIsMutating(false);
    }
  }, [cacheKey]);

  const resolve = useCallback(async (alertId: string, actionBy = 'operator') => {
    setIsMutating(true);
    try {
      const updated = await resolveAlert(alertId, actionBy);
      setAlerts((prev) => prev.map((a) => a.id === alertId ? updated : a));
      alertCache.delete(cacheKey);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, `/api/alerts/${alertId}`, String(err)));
    } finally {
      setIsMutating(false);
    }
  }, [cacheKey]);

  return { alerts, isLoading, error, isMutating, acknowledge, resolve, refresh: load };
}
