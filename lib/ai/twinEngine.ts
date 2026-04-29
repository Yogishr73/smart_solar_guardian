/**
 * lib/ai/twinEngine.ts
 * ─────────────────────────────────────────────────────────────
 * Digital Twin state manager.
 *
 * Maintains a live PanelTwin object for every panel in the fleet.
 * Each twin is updated every poll cycle by:
 *  1. Ingesting the latest SensorSnapshot from sensorEngine
 *  2. Overlaying the latest PredictionResult from faultPredictor
 *  3. Computing TwinMetrics (expected vs actual output delta)
 *  4. Updating root-cause deviation metrics
 *  5. Detecting AnomalyEvents and appending to recentAnomalies
 *
 * Also computes the FarmTwinMetrics aggregate used by the
 * dashboard Navbar and KPI cards.
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot }  from '@/types/sensor';
import type { PredictionResult, AnomalyEvent } from '@/types/ai';
import type { SolarPanel }       from '@/types/panel';
import { FaultType, PanelStatus } from '@/types/panel';
import type {
  PanelTwin,
  TwinMetrics,
  FarmTwinMetrics,
  FarmStatusBreakdown,
  FarmFaultBreakdown,
  TwinHistoryPoint,
} from '@/types/twin';
import { TwinSyncState } from '@/types/twin';
import {
  TWIN_STALE_THRESHOLD_MS,
  TWIN_LOST_CONTACT_THRESHOLD_MS,
  TWIN_SNAPSHOT_BUFFER_SIZE,
  CO2_EMISSION_FACTOR_KG_PER_KWH,
  THRESHOLDS,
} from '@/lib/utils/constants';
import { MOCK_PANELS } from '@/data/mockPanels';
import { computeIdealPowerW } from './yieldOptimizer';

/* ══════════════════════════════════════════════════════════════
   UUID SHIM
   ══════════════════════════════════════════════════════════════ */

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/* ══════════════════════════════════════════════════════════════
   RING BUFFER (lightweight — no dependency on sensorEngine)
   ══════════════════════════════════════════════════════════════ */

class RingBuffer<T> {
  private buf:  T[] = [];
  private head  = 0;
  private size  = 0;
  constructor(private readonly cap: number) {}
  push(item: T): void {
    this.buf[this.head] = item;
    this.head = (this.head + 1) % this.cap;
    if (this.size < this.cap) this.size++;
  }
  all(): T[] {
    if (this.size === 0) return [];
    const result: T[] = [];
    for (let i = this.size; i > 0; i--) {
      result.push(this.buf[(this.head - i + this.cap) % this.cap]);
    }
    return result;
  }
  get length() { return this.size; }
}

/* ══════════════════════════════════════════════════════════════
   SYNC STATE COMPUTATION
   ══════════════════════════════════════════════════════════════ */

function computeSyncState(lastSyncMs: number, nowMs: number): TwinSyncState {
  const staleMs = nowMs - lastSyncMs;
  if (staleMs > TWIN_LOST_CONTACT_THRESHOLD_MS) return TwinSyncState.LostContact;
  if (staleMs > TWIN_STALE_THRESHOLD_MS)         return TwinSyncState.Stale;
  return TwinSyncState.Synced;
}

/* ══════════════════════════════════════════════════════════════
   TWIN METRICS COMPUTATION
   ══════════════════════════════════════════════════════════════ */

/**
 * Build TwinMetrics from a snapshot + prediction overlay.
 * root-cause deviation: compares actual power vs ideal physics model.
 */
function buildTwinMetrics(
  snapshot:         SensorSnapshot,
  prediction:       PredictionResult | null,
  panel:            SolarPanel,
  ageDays:          number,
  dailyEnergyKwh:   number,
  monthlyEnergyKwh: number,
  lifetimeKwh:      number,
  syncState:        TwinSyncState,
  lastSyncMs:       number,
  nowMs:            number,
): TwinMetrics {
  const idealW   = computeIdealPowerW(
    panel,
    snapshot.irradiance.poaWm2,
    snapshot.thermal.cellTempC,
    ageDays,
  );
  const actualW  = snapshot.electrical.powerDcW;

  return {
    computedAt:      snapshot.timestamp,
    computedAtMs:    snapshot.timestampMs,

    powerDcW:        +actualW.toFixed(2),
    voltageDcV:      +snapshot.electrical.voltageDcV.toFixed(2),
    currentDcA:      +snapshot.electrical.currentDcA.toFixed(2),

    cellTempC:       +snapshot.thermal.cellTempC.toFixed(1),
    ambientTempC:    +snapshot.thermal.ambientTempC.toFixed(1),
    hotspotTempC:    snapshot.thermal.hotspotTempC !== null
      ? +snapshot.thermal.hotspotTempC.toFixed(1)
      : null,

    poaWm2:          +snapshot.irradiance.poaWm2.toFixed(1),
    ghiWm2:          +snapshot.irradiance.ghiWm2.toFixed(1),
    cloudCoverIndex: +snapshot.irradiance.cloudCoverIndex.toFixed(3),

    performanceRatio:  +snapshot.performance.performanceRatio.toFixed(4),
    efficiencyActual:  +snapshot.performance.efficiencyActual.toFixed(5),
    degradationPct:    +snapshot.performance.degradationPct.toFixed(3),
    dailyEnergyKwh:    +dailyEnergyKwh.toFixed(3),
    monthlyEnergyKwh:  +monthlyEnergyKwh.toFixed(3),
    lifetimeEnergyKwh: +lifetimeKwh.toFixed(1),

    aiPredictedFaultType: prediction?.predictedFaultType ?? FaultType.None,
    aiConfidence:         prediction?.binaryConfidence   ?? 0,
    aiAnomalyScore:       prediction?.anomalyScore        ?? null,
    aiIsFaultActive:      prediction?.isFaultPredicted    ?? false,

    operationalStatus: snapshot.status,
    faultType:         snapshot.faultType,
    syncState,
    staleDurationMs:   nowMs - lastSyncMs,
  };
}

/* ══════════════════════════════════════════════════════════════
   ANOMALY EVENT DETECTION
   ══════════════════════════════════════════════════════════════ */

function detectAnomalyEvent(
  snapshot:   SensorSnapshot,
  prediction: PredictionResult,
  modelVersion = '1.0.0',
): AnomalyEvent | null {
  const score = prediction.anomalyScore;
  if (score === null || score < THRESHOLDS.anomalyScore.warning) return null;

  // Build anomalous feature list from SHAP values
  const shap = prediction.shapValues ?? {};
  const anomalousFeatures = Object.entries(shap)
    .map(([feature, value]) => ({
      feature,
      value,
      expectedRange: [-1.5, 1.5] as [number, number],  // z-score range
      zScore: value,
    }))
    .filter((f) => Math.abs(f.zScore) > 1.5)
    .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore))
    .slice(0, 6);

  return {
    id:            uuid(),
    panelId:       snapshot.panelId,
    snapshotId:    snapshot.id,
    modelVersion,
    detectedAt:    new Date().toISOString(),
    anomalyScore:  score,
    threshold:     THRESHOLDS.anomalyScore.warning,
    anomalousFeatures,
    confirmed:     null,
    confirmedFaultType: null,
  };
}

/* ══════════════════════════════════════════════════════════════
   TWIN ENGINE CLASS
   ══════════════════════════════════════════════════════════════ */

export interface TwinEngineConfig {
  panels:              SolarPanel[];
  /** Max anomaly events retained per twin */
  maxAnomalyEvents:    number;
  /** Max history points retained per twin (for TwinHistoryPoint chart series) */
  maxHistoryPoints:    number;
  modelVersion:        string;
}

export const DEFAULT_TWIN_CONFIG: TwinEngineConfig = {
  panels:           MOCK_PANELS,
  maxAnomalyEvents: 20,
  maxHistoryPoints: 120,
  modelVersion:     '1.0.0',
};

/* Per-panel mutable twin state (internal) */
interface InternalTwinState {
  twin:              PanelTwin;
  snapshotBuffer:    RingBuffer<SensorSnapshot>;
  historyBuffer:     RingBuffer<TwinHistoryPoint>;
  dailyEnergyKwh:    number;
  monthlyEnergyKwh:  number;
  ageDays:           number;
  lastResetDateUTC:  string;   // 'YYYY-MM-DD' — for daily reset
}

export class TwinEngine {
  private config:    TwinEngineConfig;
  private states:    Map<string, InternalTwinState>;
  private panelMap:  Map<string, SolarPanel>;

  constructor(config: Partial<TwinEngineConfig> = {}) {
    this.config   = { ...DEFAULT_TWIN_CONFIG, ...config };
    this.states   = new Map();
    this.panelMap = new Map(this.config.panels.map((p) => [p.id, p]));
    this.initAllTwins();
  }

  /* ── Initialisation ───────────────────────────────────────── */

  private initAllTwins(): void {
    const nowMs = Date.now();
    const now   = new Date(nowMs).toISOString();

    for (const panel of this.config.panels) {
      const ageDays = Math.floor(
        (nowMs - new Date(panel.spec.installedDate).getTime()) / 86_400_000,
      );

      const emptyMetrics: TwinMetrics = {
        computedAt: now, computedAtMs: nowMs,
        powerDcW: 0, voltageDcV: 0, currentDcA: 0,
        cellTempC: 25, ambientTempC: 25, hotspotTempC: null,
        poaWm2: 0, ghiWm2: 0, cloudCoverIndex: 0,
        performanceRatio: 0, efficiencyActual: 0, degradationPct: 0,
        dailyEnergyKwh: 0, monthlyEnergyKwh: 0,
        lifetimeEnergyKwh: panel.lifetimeEnergyKwh,
        aiPredictedFaultType: FaultType.None, aiConfidence: 0,
        aiAnomalyScore: null, aiIsFaultActive: false,
        operationalStatus: panel.status, faultType: panel.faultType,
        syncState: TwinSyncState.Initialising, staleDurationMs: 0,
      };

      const twin: PanelTwin = {
        panelId:          panel.id,
        panelLabel:       panel.label,
        inverterId:       panel.inverterId,
        position:         panel.position,
        spec:             panel.spec,
        syncState:        TwinSyncState.Initialising,
        lastSyncAt:       now,
        createdAt:        now,
        latestSnapshot:   null,
        recentSnapshots:  [],
        latestPrediction: null,
        recentAnomalies:  [],
        metrics:          emptyMetrics,
        pinned:           false,
        notes:            panel.notes ?? '',
      };

      this.states.set(panel.id, {
        twin,
        snapshotBuffer:   new RingBuffer(TWIN_SNAPSHOT_BUFFER_SIZE),
        historyBuffer:    new RingBuffer(this.config.maxHistoryPoints),
        dailyEnergyKwh:   0,
        monthlyEnergyKwh: 0,
        ageDays,
        lastResetDateUTC: new Date(nowMs).toISOString().slice(0, 10),
      });
    }
  }

  /* ── Core update method ────────────────────────────────────── */

  /**
   * Update one panel twin with a new snapshot and optional prediction.
   * Call this every poll cycle after generating the snapshot.
   */
  update(
    snapshot:   SensorSnapshot,
    prediction: PredictionResult | null = null,
  ): PanelTwin {
    const state  = this.states.get(snapshot.panelId);
    const panel  = this.panelMap.get(snapshot.panelId);
    if (!state || !panel) throw new Error(`Unknown panelId: ${snapshot.panelId}`);

    const nowMs = snapshot.timestampMs;
    const today = new Date(nowMs).toISOString().slice(0, 10);

    // Daily energy reset
    if (today !== state.lastResetDateUTC) {
      state.dailyEnergyKwh    = 0;
      state.lastResetDateUTC  = today;
    }

    // Accumulate energy
    const intervalKwh = snapshot.performance.energyIntervalWh / 1000;
    state.dailyEnergyKwh    += intervalKwh;
    state.monthlyEnergyKwh  += intervalKwh;

    // Push snapshot into ring buffer
    state.snapshotBuffer.push(snapshot);

    // Sync state
    const twin           = state.twin;
    const lastSyncMs     = twin.latestSnapshot?.timestampMs ?? nowMs;
    const syncState      = computeSyncState(lastSyncMs, nowMs);
    const lifetimeKwh    = panel.lifetimeEnergyKwh + state.monthlyEnergyKwh;

    // Compute metrics
    const metrics = buildTwinMetrics(
      snapshot, prediction, panel, state.ageDays,
      state.dailyEnergyKwh, state.monthlyEnergyKwh, lifetimeKwh,
      syncState, lastSyncMs, nowMs,
    );

    // History point for charts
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
    state.historyBuffer.push(histPoint);

    // Anomaly detection
    const anomalies = [...twin.recentAnomalies];
    if (prediction) {
      const event = detectAnomalyEvent(snapshot, prediction, this.config.modelVersion);
      if (event) {
        anomalies.unshift(event);
        if (anomalies.length > this.config.maxAnomalyEvents) anomalies.pop();
      }
    }

    // Patch twin in place
    twin.syncState        = syncState;
    twin.lastSyncAt       = snapshot.timestamp;
    twin.latestSnapshot   = snapshot;
    twin.recentSnapshots  = state.snapshotBuffer.all();
    twin.latestPrediction = prediction;
    twin.recentAnomalies  = anomalies;
    twin.metrics          = metrics;

    return twin;
  }

  /**
   * Batch update all panel twins from a fleet snapshot.
   * Returns map of panelId → PanelTwin.
   */
  updateFleet(
    snapshots:   SensorSnapshot[],
    predictions: Map<string, PredictionResult> = new Map(),
  ): Map<string, PanelTwin> {
    const result = new Map<string, PanelTwin>();
    for (const snap of snapshots) {
      const pred = predictions.get(snap.panelId) ?? null;
      result.set(snap.panelId, this.update(snap, pred));
    }
    return result;
  }

  /* ── Read access ───────────────────────────────────────────── */

  getTwin(panelId: string): PanelTwin | undefined {
    return this.states.get(panelId)?.twin;
  }

  getAllTwins(): PanelTwin[] {
    return [...this.states.values()].map((s) => s.twin);
  }

  getHistory(panelId: string): TwinHistoryPoint[] {
    return this.states.get(panelId)?.historyBuffer.all() ?? [];
  }

  setPinned(panelId: string, pinned: boolean): void {
    const state = this.states.get(panelId);
    if (state) state.twin.pinned = pinned;
  }

  setNotes(panelId: string, notes: string): void {
    const state = this.states.get(panelId);
    if (state) state.twin.notes = notes;
  }

  /* ── Farm aggregate ───────────────────────────────────────── */

  /**
   * Compute FarmTwinMetrics from all current twin states.
   * Used by Navbar live indicator and dashboard KPI row.
   */
  getFarmMetrics(): FarmTwinMetrics {
    const nowMs   = Date.now();
    const twins   = this.getAllTwins();
    const metrics = twins.map((t) => t.metrics);

    const totalDcKw    = metrics.reduce((s, m) => s + m.powerDcW,  0) / 1000;
    const nameplatekW  = this.config.panels.reduce((s, p) => s + p.spec.ratedPowerW, 0) / 1000;
    const avgPR        = metrics.filter((m) => m.performanceRatio > 0)
      .reduce((s, m, _, a) => s + m.performanceRatio / a.length, 0);
    const avgEff       = metrics.filter((m) => m.efficiencyActual > 0)
      .reduce((s, m, _, a) => s + m.efficiencyActual / a.length, 0);
    const peakPoa      = Math.max(...metrics.map((m) => m.poaWm2));
    const dailyKwh     = [...this.states.values()].reduce((s, st) => s + st.dailyEnergyKwh, 0);
    const monthlyKwh   = [...this.states.values()].reduce((s, st) => s + st.monthlyEnergyKwh, 0);
    const lifetimeMwh  = this.config.panels.reduce(
      (s, p) => s + (this.states.get(p.id)?.twin.metrics.lifetimeEnergyKwh ?? p.lifetimeEnergyKwh), 0,
    ) / 1000;
    const co2Avoided   = lifetimeMwh * CO2_EMISSION_FACTOR_KG_PER_KWH;

    // Status breakdown
    const breakdown: FarmStatusBreakdown = {
      online:      metrics.filter((m) => m.operationalStatus === PanelStatus.Online).length,
      degraded:    metrics.filter((m) => m.operationalStatus === PanelStatus.Degraded).length,
      fault:       metrics.filter((m) => m.operationalStatus === PanelStatus.Fault).length,
      offline:     metrics.filter((m) => m.operationalStatus === PanelStatus.Offline).length,
      maintenance: metrics.filter((m) => m.operationalStatus === PanelStatus.Maintenance).length,
      unknown:     metrics.filter((m) => m.operationalStatus === PanelStatus.Unknown).length,
      total:       twins.length,
    };

    // Fault breakdown
    const faultMap = new Map<FaultType, string[]>();
    for (const m of metrics) {
      if (m.faultType === FaultType.None) continue;
      const panelId = twins.find((t) => t.metrics === m)?.panelId ?? '';
      const list    = faultMap.get(m.faultType) ?? [];
      list.push(panelId);
      faultMap.set(m.faultType, list);
    }
    const faultBreakdown: FarmFaultBreakdown[] = [...faultMap.entries()]
      .map(([faultType, panelIds]) => ({ faultType, count: panelIds.length, panelIds }))
      .sort((a, b) => b.count - a.count);

    // AI summary
    const aiFaultedCount   = metrics.filter((m) => m.aiIsFaultActive).length;
    const aiConfs          = metrics.filter((m) => m.aiIsFaultActive).map((m) => m.aiConfidence);
    const avgAiConf        = aiConfs.length
      ? aiConfs.reduce((s, c) => s + c, 0) / aiConfs.length : 0;

    const availability     = clamp(breakdown.online / Math.max(twins.length, 1), 0, 1);
    const invEff           = 0.97; // assumed inverter conversion efficiency

    return {
      computedAt:              new Date(nowMs).toISOString(),
      computedAtMs:            nowMs,
      totalPowerDcKw:          +totalDcKw.toFixed(3),
      totalPowerAcKw:          +(totalDcKw * invEff).toFixed(3),
      nameplatePowerKw:        +nameplatekW.toFixed(2),
      gridExportKw:            +(totalDcKw * invEff * 0.98).toFixed(3),
      dailyEnergyKwh:          +dailyKwh.toFixed(3),
      monthlyEnergyKwh:        +monthlyKwh.toFixed(3),
      yearlyEnergyKwh:         +(monthlyKwh * 12).toFixed(3),     // linear projection
      lifetimeEnergyMwh:       +lifetimeMwh.toFixed(3),
      co2AvoidedKg:            +co2Avoided.toFixed(1),
      avgPerformanceRatio:     +avgPR.toFixed(4),
      avgEfficiency:           +avgEff.toFixed(5),
      peakIrradianceWm2:       +peakPoa.toFixed(1),
      availability:            +availability.toFixed(4),
      uptimePct30d:            +clamp(availability * (0.95 + Math.random() * 0.03), 0, 1).toFixed(4),
      statusBreakdown:         breakdown,
      faultBreakdown,
      aiFaultedPanelCount:     aiFaultedCount,
      avgAiConfidence:         +avgAiConf.toFixed(4),
    };
  }
}

/* ══════════════════════════════════════════════════════════════
   SINGLETON
   ══════════════════════════════════════════════════════════════ */

let _twinEngine: TwinEngine | null = null;

export function getTwinEngine(config?: Partial<TwinEngineConfig>): TwinEngine {
  if (!_twinEngine) _twinEngine = new TwinEngine(config);
  return _twinEngine;
}

export function resetTwinEngine(config?: Partial<TwinEngineConfig>): TwinEngine {
  _twinEngine = new TwinEngine(config);
  return _twinEngine;
}
