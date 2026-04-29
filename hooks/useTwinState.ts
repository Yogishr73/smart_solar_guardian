'use client';

/**
 * hooks/useTwinState.ts
 * ─────────────────────────────────────────────────────────────
 * React hook providing the full digital twin state for a panel
 * or for the entire farm.
 *
 * PERF FIXES applied:
 *  1. Batched subscriber notifications — storeTwinUpdate now collects
 *     all 20 panel updates and fires a single requestAnimationFrame
 *     batch notification instead of 20 × N-subscriber notifications.
 *  2. Panel-specific subscribers — useTwinState(panelId) only re-renders
 *     when data for that specific panelId changes (not on every fleet tick).
 *  3. Fleet subscriber throttled — useFleetTwinState batches with rAF.
 *  4. snapshotList stability — useMemo prevents re-allocating on renders.
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { SensorSnapshot }   from '@/types/sensor';
import type { PredictionResult } from '@/types/ai';
import type {
  PanelTwin,
  FarmTwinMetrics,
  TwinHistoryPoint,
} from '@/types/twin';
import { TwinSyncState }        from '@/types/twin';
import { POLL_INTERVAL_MS }     from '@/lib/utils/constants';
import { ApiError }             from '@/lib/api/fetchSensors';

/* ══════════════════════════════════════════════════════════════
   CLIENT-SIDE TWIN STORE
   ══════════════════════════════════════════════════════════════ */

interface TwinStoreEntry {
  twin:            PanelTwin;
  historyBuffer:   TwinHistoryPoint[];
  dailyEnergyKwh:  number;
  lastResetDate:   string;
}

const HISTORY_BUFFER_SIZE = 120;
const _store = new Map<string, TwinStoreEntry>();

/* ── Per-panel subscriber sets — only notify relevant panels ── */
const _panelSubscribers = new Map<string, Set<() => void>>();
/* ── Fleet-level subscribers ─────────────────────────────────── */
const _fleetSubscribers = new Set<() => void>();

/* ── Batch pending flags ─────────────────────────────────────── */
let _panelNotifyScheduled = new Set<string>();
let _fleetNotifyScheduled = false;
let _rafHandle: number | null = null;

/**
 * PERF: Batch all notifications into a single rAF flush.
 * This collapses 20 storeTwinUpdate() calls per poll cycle into
 * one browser animation frame callback, preventing 20 × N cascades.
 */
function scheduleBatchFlush(panelId: string) {
  _panelNotifyScheduled.add(panelId);
  _fleetNotifyScheduled = true;

  if (_rafHandle !== null) return; // already scheduled

  _rafHandle = requestAnimationFrame(() => {
    _rafHandle = null;
    const panelsToNotify = _panelNotifyScheduled;
    _panelNotifyScheduled = new Set();
    _fleetNotifyScheduled = false;

    // Notify panel-specific subscribers
    for (const pid of panelsToNotify) {
      const subs = _panelSubscribers.get(pid);
      if (subs) subs.forEach((fn) => fn());
    }

    // Notify fleet subscribers once
    _fleetSubscribers.forEach((fn) => fn());
  });
}

function buildTwinMetricsFromSnapshot(
  snapshot:   SensorSnapshot,
  prediction: PredictionResult | null,
  entry:      TwinStoreEntry,
  nowMs:      number,
): void {
  const today  = new Date(nowMs).toISOString().slice(0, 10);
  if (today !== entry.lastResetDate) {
    entry.dailyEnergyKwh = 0;
    entry.lastResetDate  = today;
  }
  entry.dailyEnergyKwh += snapshot.performance.energyIntervalWh / 1000;

  const twin = entry.twin;

  const histPoint: TwinHistoryPoint = {
    panelId:          snapshot.panelId,
    timestampMs:      snapshot.timestampMs,
    powerDcW:         snapshot.electrical.powerDcW,
    performanceRatio: snapshot.performance.performanceRatio,
    cellTempC:        snapshot.thermal.cellTempC,
    poaWm2:           snapshot.irradiance.poaWm2,
    aiAnomalyScore:   prediction?.anomalyScore ?? null,
    status:           snapshot.status,
    faultType:        snapshot.faultType,
  };

  entry.historyBuffer.push(histPoint);
  if (entry.historyBuffer.length > HISTORY_BUFFER_SIZE) {
    entry.historyBuffer.shift();
  }

  twin.latestSnapshot   = snapshot;
  twin.recentSnapshots  = [snapshot];
  twin.latestPrediction = prediction;
  twin.syncState        = TwinSyncState.Synced;
  twin.lastSyncAt       = snapshot.timestamp;

  const m = twin.metrics;
  m.computedAt          = snapshot.timestamp;
  m.computedAtMs        = snapshot.timestampMs;
  m.powerDcW            = snapshot.electrical.powerDcW;
  m.voltageDcV          = snapshot.electrical.voltageDcV;
  m.currentDcA          = snapshot.electrical.currentDcA;
  m.cellTempC           = snapshot.thermal.cellTempC;
  m.ambientTempC        = snapshot.thermal.ambientTempC;
  m.hotspotTempC        = snapshot.thermal.hotspotTempC;
  m.poaWm2              = snapshot.irradiance.poaWm2;
  m.ghiWm2              = snapshot.irradiance.ghiWm2;
  m.cloudCoverIndex     = snapshot.irradiance.cloudCoverIndex;
  m.performanceRatio    = snapshot.performance.performanceRatio;
  m.efficiencyActual    = snapshot.performance.efficiencyActual;
  m.degradationPct      = snapshot.performance.degradationPct;
  m.dailyEnergyKwh      = entry.dailyEnergyKwh;
  m.operationalStatus   = snapshot.status;
  m.faultType           = snapshot.faultType;
  m.syncState           = TwinSyncState.Synced;
  m.staleDurationMs     = 0;

  if (prediction) {
    m.aiPredictedFaultType = prediction.predictedFaultType;
    m.aiConfidence         = prediction.binaryConfidence;
    m.aiAnomalyScore       = prediction.anomalyScore;
    m.aiIsFaultActive      = prediction.isFaultPredicted;
  }
}

/** Upsert a snapshot + prediction into the store */
export function storeTwinUpdate(
  snapshot:   SensorSnapshot,
  prediction: PredictionResult | null,
): void {
  const nowMs   = snapshot.timestampMs;
  let   entry   = _store.get(snapshot.panelId);

  if (!entry) {
    const today = new Date(nowMs).toISOString().slice(0, 10);
    entry = {
      historyBuffer:  [],
      dailyEnergyKwh: 0,
      lastResetDate:  today,
      twin: {
        panelId:          snapshot.panelId,
        panelLabel:       snapshot.panelId,
        inverterId:       '',
        position:         { row: 0, col: 0, tiltDeg: 22, orientation: 'south' as any, lat: 0, lon: 0 },
        spec:             {} as any,
        syncState:        TwinSyncState.Initialising,
        lastSyncAt:       snapshot.timestamp,
        createdAt:        snapshot.timestamp,
        latestSnapshot:   null,
        recentSnapshots:  [],
        latestPrediction: null,
        recentAnomalies:  [],
        metrics: {
          computedAt: snapshot.timestamp, computedAtMs: nowMs,
          powerDcW: 0, voltageDcV: 0, currentDcA: 0,
          cellTempC: 25, ambientTempC: 25, hotspotTempC: null,
          poaWm2: 0, ghiWm2: 0, cloudCoverIndex: 0,
          performanceRatio: 0, efficiencyActual: 0, degradationPct: 0,
          dailyEnergyKwh: 0, monthlyEnergyKwh: 0, lifetimeEnergyKwh: 0,
          aiPredictedFaultType: 'none' as any, aiConfidence: 0,
          aiAnomalyScore: null, aiIsFaultActive: false,
          operationalStatus: snapshot.status, faultType: snapshot.faultType,
          syncState: TwinSyncState.Initialising, staleDurationMs: 0,
        },
        pinned: false,
        notes:  '',
      },
    };
    _store.set(snapshot.panelId, entry);
  }

  buildTwinMetricsFromSnapshot(snapshot, prediction, entry, nowMs);

  // PERF: batched rAF notification instead of synchronous cascade
  scheduleBatchFlush(snapshot.panelId);
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useTwinState — single panel
   PERF: subscribes only to its own panelId's changes
   ══════════════════════════════════════════════════════════════ */

export interface UseTwinStateReturn {
  twin:        PanelTwin | null;
  history:     TwinHistoryPoint[];
  isLoading:   boolean;
  error:       ApiError | null;
}

export function useTwinState(panelId: string): UseTwinStateReturn {
  const [entry, setEntry] = useState<TwinStoreEntry | null>(() => _store.get(panelId) ?? null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!panelId) return;

    // PERF: subscribe only to this specific panel's notifications
    if (!_panelSubscribers.has(panelId)) {
      _panelSubscribers.set(panelId, new Set());
    }
    const subs = _panelSubscribers.get(panelId)!;

    const sync = () => {
      const e = _store.get(panelId) ?? null;
      setEntry(e ? { ...e } : null);
    };

    subs.add(sync);
    sync(); // initial sync

    // Cold-start: fetch if store is empty for this panel
    if (!_store.has(panelId)) {
      fetch(`/api/twin/panels/${panelId}`)
        .then(r => {
          if (!r.ok) throw new Error('Twin fetch failed');
          return r.json();
        })
        .then(res => {
          if (res.data) {
            _store.set(panelId, {
              twin: res.data,
              historyBuffer: [],
              dailyEnergyKwh: res.data.metrics.dailyEnergyKwh,
              lastResetDate: new Date().toISOString().slice(0, 10),
            });
            sync();
          }
        })
        .catch(err => setError(new ApiError(0, '/api/twin', err.message)));
    }

    return () => {
      subs.delete(sync);
      // Clean up empty subscriber sets to prevent memory accumulation
      if (subs.size === 0) _panelSubscribers.delete(panelId);
    };
  }, [panelId]);

  return {
    twin:      entry?.twin      ?? null,
    history:   entry?.historyBuffer ?? [],
    isLoading: entry === null,
    error,
  };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useFleetTwinState — all panels
   PERF: subscribes to fleet-level notifications (batched rAF)
   ══════════════════════════════════════════════════════════════ */

export interface UseFleetTwinStateReturn {
  twins:       PanelTwin[];
  twinsById:   Map<string, PanelTwin>;
  isLoading:   boolean;
}

export function useFleetTwinState(): UseFleetTwinStateReturn {
  const [twinsSnapshot, setTwinsSnapshot] = useState<PanelTwin[]>([]);

  useEffect(() => {
    const sync = () => {
      setTwinsSnapshot([..._store.values()].map((e) => e.twin));
    };
    _fleetSubscribers.add(sync);
    sync();
    return () => { _fleetSubscribers.delete(sync); };
  }, []);

  const twinsById = useMemo(
    () => new Map(twinsSnapshot.map((t) => [t.panelId, t])),
    [twinsSnapshot],
  );

  return {
    twins:     twinsSnapshot,
    twinsById,
    isLoading: twinsSnapshot.length === 0,
  };
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useTwinHistory — numeric series for Recharts
   ══════════════════════════════════════════════════════════════ */

export interface UseTwinHistoryReturn {
  points:    TwinHistoryPoint[];
  series:    (field: keyof TwinHistoryPoint) => Array<{ timestampMs: number; value: number }>;
}

export function useTwinHistory(panelId: string, limit = 60): UseTwinHistoryReturn {
  const [points, setPoints] = useState<TwinHistoryPoint[]>([]);

  useEffect(() => {
    if (!panelId) return;

    if (!_panelSubscribers.has(panelId)) {
      _panelSubscribers.set(panelId, new Set());
    }
    const subs = _panelSubscribers.get(panelId)!;

    const sync = () => {
      const e = _store.get(panelId);
      setPoints(e ? [...e.historyBuffer].slice(-limit) : []);
    };
    subs.add(sync);
    sync();
    return () => {
      subs.delete(sync);
      if (subs.size === 0) _panelSubscribers.delete(panelId);
    };
  }, [panelId, limit]);

  const series = useCallback((field: keyof TwinHistoryPoint) =>
    points.map((p) => ({
      timestampMs: p.timestampMs,
      value:       (typeof p[field] === 'number' ? p[field] : 0) as number,
    })),
  [points]);

  return { points, series };
}
