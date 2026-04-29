/**
 * lib/simulator/sensorEngine.ts
 * ─────────────────────────────────────────────────────────────
 * Top-level simulation orchestrator.
 *
 * Wires together:
 *   WeatherSimulator  → atmospheric irradiance + conditions
 *   PanelFleet        → per-panel fault/status state
 *   noiseModel        → clean baseline + fault perturbation
 *
 * Public API:
 *   tick()                  — advance simulation by one poll interval
 *   getSnapshot(panelId)    — SensorSnapshot for one panel
 *   getFleetSnapshot()      — SensorSnapshot[] for all panels
 *   getHistory(panelId, n)  — last N SensorSnapshots for a panel
 *   getSeries(panelId, field, n) — numeric rolling series for charts
 *
 * The SensorSnapshot objects produced exactly match types/sensor.ts
 * and are compatible with patternMatcher.matchPattern().
 * ─────────────────────────────────────────────────────────────
 */

import type {
  SensorSnapshot,
  ElectricalSnapshot,
  ThermalSnapshot,
  IrradianceSnapshot,
  PerformanceMetrics,
} from '@/types/sensor';
import { FaultType, PanelStatus } from '@/types/panel';
import { POLL_INTERVAL_MS, TWIN_SNAPSHOT_BUFFER_SIZE } from '@/lib/utils/constants';

import {
  WeatherSimulator,
  SITE_CONFIG,
  type WeatherState,
  type SiteConfig,
} from './weatherSimulator';

import {
  computeCleanBaseline,
  applyFaultAndNoise,
  FAULT_PROFILES,
  DEFAULT_NOISE,
  type NoiseConfig,
} from './noiseModel';

import {
  PanelFleet,
  DEFAULT_MUTATION_CONFIG,
  type FleetMutationConfig,
} from './panelFleet';

/* ══════════════════════════════════════════════════════════════
   UUID SHIM — crypto.randomUUID() available in Node 15+ / modern browsers
   ══════════════════════════════════════════════════════════════ */

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/* ══════════════════════════════════════════════════════════════
   ENGINE CONFIGURATION
   ══════════════════════════════════════════════════════════════ */

export interface SensorEngineConfig {
  pollIntervalMs:    number;
  snapshotBufferSize: number;
  site:              SiteConfig;
  noise:             NoiseConfig;
  mutation:          FleetMutationConfig;
  /** If true, simulate time progressing at real-wall-clock speed */
  realTime:          boolean;
  /** Speed multiplier when realTime = false (e.g. 60 = 1 min per second) */
  speedMultiplier:   number;
  weatherSeed:       number;
}

export const DEFAULT_ENGINE_CONFIG: SensorEngineConfig = {
  pollIntervalMs:     POLL_INTERVAL_MS,
  snapshotBufferSize: TWIN_SNAPSHOT_BUFFER_SIZE,
  site:               SITE_CONFIG,
  noise:              DEFAULT_NOISE,
  mutation:           DEFAULT_MUTATION_CONFIG,
  realTime:           true,
  speedMultiplier:    1,
  weatherSeed:        42,
};

/* ══════════════════════════════════════════════════════════════
   PER-PANEL HISTORY RING BUFFER
   ══════════════════════════════════════════════════════════════ */

class RingBuffer<T> {
  private buf:  T[];
  private head: number = 0;
  private size: number = 0;

  constructor(private readonly capacity: number) {
    this.buf = new Array(capacity);
  }

  push(item: T): void {
    this.buf[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.size < this.capacity) this.size++;
  }

  /** Return last N items in insertion order (oldest first) */
  last(n: number): T[] {
    const count  = Math.min(n, this.size);
    const result: T[] = [];
    for (let i = count; i > 0; i--) {
      const idx = (this.head - i + this.capacity) % this.capacity;
      result.push(this.buf[idx]);
    }
    return result;
  }

  get length(): number { return this.size; }
}

/* ══════════════════════════════════════════════════════════════
   SENSOR ENGINE
   ══════════════════════════════════════════════════════════════ */

export class SensorEngine {
  private config:   SensorEngineConfig;
  private weather:  WeatherSimulator;
  private fleet:    PanelFleet;
  /** Last generated snapshot per panel */
  private latest:   Map<string, SensorSnapshot>;
  /** Ring-buffer history per panel */
  private history:  Map<string, RingBuffer<SensorSnapshot>>;
  /** Simulated time cursor in milliseconds */
  private simTimeMs: number;
  /** Last weather state produced */
  private lastWeather: WeatherState | null = null;
  /** Tick counter */
  private tickCount: number = 0;

  constructor(config: Partial<SensorEngineConfig> = {}) {
    this.config    = { ...DEFAULT_ENGINE_CONFIG, ...config };
    this.weather   = new WeatherSimulator(this.config.site, this.config.weatherSeed);
    this.fleet     = new PanelFleet(undefined, this.config.mutation);
    this.simTimeMs = Date.now();
    this.latest    = new Map();
    this.history   = new Map();

    // Pre-allocate history buffers for every panel
    for (const panel of this.fleet.panels) {
      this.history.set(panel.id, new RingBuffer(this.config.snapshotBufferSize));
    }
  }

  /* ── Core tick ─────────────────────────────────────────────── */

  /**
   * Advance simulation by one poll interval.
   * Generates a SensorSnapshot for every non-maintenance panel.
   *
   * @returns Array of all generated snapshots this tick.
   */
  tick(): SensorSnapshot[] {
    this.tickCount++;
    const nowMs = this.config.realTime
      ? Date.now()
      : this.simTimeMs + this.config.pollIntervalMs * this.config.speedMultiplier;
    this.simTimeMs = nowMs;

    // 1. Advance weather
    const wx = this.weather.tick(nowMs);
    this.lastWeather = wx;

    // 2. Advance fleet fault/soiling states
    this.fleet.tick(nowMs, wx.precipitationActive);

    // 3. Generate snapshots for all active panels
    const snapshots: SensorSnapshot[] = [];

    for (const panel of this.fleet.panels) {
      const rs = this.fleet.getRuntimeState(panel.id);
      if (!rs) continue;

      // Maintenance panels generate no snapshots
      if (rs.status === PanelStatus.Maintenance) continue;

      const snap = this.buildSnapshot(panel.id, nowMs, wx);
      this.latest.set(panel.id, snap);
      this.history.get(panel.id)!.push(snap);

      // Accumulate lifetime energy
      const intervalKwh = snap.performance.energyIntervalWh / 1000;
      this.fleet.addEnergy(panel.id, intervalKwh);

      snapshots.push(snap);
    }

    return snapshots;
  }

  /* ── Snapshot builder ──────────────────────────────────────── */

  private buildSnapshot(
    panelId:  string,
    nowMs:    number,
    wx:       WeatherState,
  ): SensorSnapshot {
    const panel  = this.fleet.getPanelSpec(panelId)!;
    const rs     = this.fleet.getRuntimeState(panelId)!;
    const spec   = panel.spec;

    // Offline panels produce zero-value snapshots
    if (rs.status === PanelStatus.Offline) {
      return this.buildOfflineSnapshot(panel.id, nowMs, wx, rs.ageDays);
    }

    // Compute clean physics baseline
    const base = computeCleanBaseline(
      spec.ratedPowerW,
      spec.vocV,
      spec.iscA,
      spec.vmpV,
      spec.impA,
      spec.efficiencyRating,
      spec.tempCoefficientPct,
      rs.ageDays,
      wx.poaWm2,
      wx.ambientTempC,
      spec.noctDegC,
      this.config.pollIntervalMs,
    );

    // Apply fault profile + sensor noise
    const profile = FAULT_PROFILES[rs.fault.faultType];
    const reading = applyFaultAndNoise(
      base, profile, rs.fault.severity, this.config.noise,
    );

    const electrical: ElectricalSnapshot = {
      voltageDcV:               reading.voltageDcV,
      currentDcA:               reading.currentDcA,
      powerDcW:                 reading.powerDcW,
      vocV:                     reading.vocV,
      iscA:                     reading.iscA,
      fillFactor:               reading.fillFactor,
      insulationResistanceMOhm: reading.insulationResistanceMOhm,
    };

    const thermal: ThermalSnapshot = {
      cellTempC:      reading.cellTempC,
      ambientTempC:   wx.ambientTempC,
      backsheetTempC: reading.backsheetTempC,
      hotspotTempC:   reading.hotspotTempC,
    };

    const irradiance: IrradianceSnapshot = {
      ghiWm2:           wx.ghiActual,
      poaWm2:           wx.poaWm2,
      dhiWm2:           wx.dhiWm2,
      windSpeedMs:      wx.windSpeedMs,
      windDirectionDeg: wx.windDirectionDeg,
      humidityPct:      wx.humidityPct,
      cloudCoverIndex:  wx.cloudCoverIndex,
    };

    const performance: PerformanceMetrics = {
      performanceRatio:  reading.performanceRatio,
      efficiencyActual:  reading.efficiencyActual,
      degradationPct:    reading.degradationPct,
      specificYieldWhWp: reading.specificYieldWhWp,
      energyIntervalWh:  reading.energyIntervalWh,
    };

    const prev = this.latest.get(panelId);
    const pollIntervalMs = prev
      ? nowMs - prev.timestampMs
      : this.config.pollIntervalMs;

    return {
      id:              uuid(),
      panelId,
      timestamp:       new Date(nowMs).toISOString(),
      timestampMs:     nowMs,
      pollIntervalMs,
      electrical,
      thermal,
      irradiance,
      performance,
      status:          rs.status,
      faultType:       rs.fault.faultType,
      dataQualityOk:   reading.dataQualityOk,
      sensorErrorMask: reading.sensorErrorMask,
    };
  }

  /** Zero-value snapshot for panels that are offline / unreachable */
  private buildOfflineSnapshot(
    panelId:  string,
    nowMs:    number,
    wx:       WeatherState,
    ageDays:  number,
  ): SensorSnapshot {
    return {
      id:          uuid(),
      panelId,
      timestamp:   new Date(nowMs).toISOString(),
      timestampMs: nowMs,
      pollIntervalMs: this.config.pollIntervalMs,
      electrical:  {
        voltageDcV: 0, currentDcA: 0, powerDcW: 0,
        vocV: 0, iscA: 0, fillFactor: 0, insulationResistanceMOhm: 0,
      },
      thermal: {
        cellTempC: wx.ambientTempC, ambientTempC: wx.ambientTempC,
        backsheetTempC: wx.ambientTempC, hotspotTempC: null,
      },
      irradiance: {
        ghiWm2: wx.ghiActual, poaWm2: wx.poaWm2, dhiWm2: wx.dhiWm2,
        windSpeedMs: wx.windSpeedMs, windDirectionDeg: wx.windDirectionDeg,
        humidityPct: wx.humidityPct, cloudCoverIndex: wx.cloudCoverIndex,
      },
      performance: {
        performanceRatio: 0, efficiencyActual: 0,
        degradationPct: 0, specificYieldWhWp: 0, energyIntervalWh: 0,
      },
      status:          PanelStatus.Offline,
      faultType:       FaultType.StringOpen,
      dataQualityOk:   false,
      sensorErrorMask: 0xFF,
    };
  }

  /* ── Public snapshot accessors ─────────────────────────────── */

  /**
   * Get the most recent snapshot for a single panel.
   * Triggers a tick if no snapshot has been generated yet.
   */
  getSnapshot(panelId: string): SensorSnapshot | null {
    if (!this.latest.has(panelId)) this.tick();
    return this.latest.get(panelId) ?? null;
  }

  /**
   * Get the latest snapshot for every panel in the fleet.
   * Triggers a tick if this is the first call.
   */
  getFleetSnapshot(): SensorSnapshot[] {
    if (this.latest.size === 0) this.tick();
    return [...this.latest.values()];
  }

  /**
   * Return the last N historical snapshots for a panel (oldest first).
   * @param n  Number of snapshots (capped at buffer size, default = all)
   */
  getHistory(
    panelId: string,
    n: number = this.config.snapshotBufferSize,
  ): SensorSnapshot[] {
    return this.history.get(panelId)?.last(n) ?? [];
  }

  /**
   * Return a numeric time-series array for one field of a panel's history.
   * Useful for feeding directly into Recharts sparklines.
   *
   * @param panelId  Panel to query
   * @param field    Field path — supports dot notation e.g. 'electrical.powerDcW'
   * @param n        Number of data points to return
   */
  getSeries(
    panelId: string,
    field:   string,
    n       = 30,
  ): Array<{ timestampMs: number; value: number }> {
    const snaps = this.getHistory(panelId, n);
    return snaps.map((s) => ({
      timestampMs: s.timestampMs,
      value:       resolveField(s, field),
    }));
  }

  /**
   * Return a multi-panel series — useful for fleet-level sparklines.
   * Returns sum of a field across all online panels per tick.
   *
   * @param field  Field path (e.g. 'electrical.powerDcW')
   * @param n      Number of time points
   */
  getFleetSeries(
    field: string,
    n     = 30,
  ): Array<{ timestampMs: number; value: number }> {
    // Build a time-bucketed aggregate across all panels
    const byTime = new Map<number, number>();

    for (const panel of this.fleet.panels) {
      const snaps = this.getHistory(panel.id, n);
      for (const s of snaps) {
        const cur = byTime.get(s.timestampMs) ?? 0;
        byTime.set(s.timestampMs, cur + resolveField(s, field));
      }
    }

    return [...byTime.entries()]
      .sort(([a], [b]) => a - b)
      .map(([timestampMs, value]) => ({ timestampMs, value }));
  }

  /* ── Fleet access delegation ───────────────────────────────── */

  get fleetSummary() {
    return this.fleet.getFleetSummary();
  }

  get lastWeatherState(): WeatherState | null {
    return this.lastWeather;
  }

  get currentSimTimeMs(): number {
    return this.simTimeMs;
  }

  get totalTicks(): number {
    return this.tickCount;
  }

  /** Inject a fault on a specific panel */
  injectFault(panelId: string, faultType: FaultType, severity = 0.8): void {
    this.fleet.injectFault(panelId, faultType, severity);
  }

  /** Remove injected fault override */
  clearFault(panelId: string): void {
    this.fleet.clearFaultOverride(panelId);
  }

  /** Set a panel to maintenance mode */
  setMaintenance(panelId: string, active: boolean): void {
    this.fleet.setMaintenance(panelId, active);
  }

  /** Force a cloud cover level on the weather simulator */
  injectCloud(level: number): void {
    this.weather.injectCloud(level);
  }

  /** Force a storm event */
  injectStorm(durationTicks = 600): void {
    this.weather.injectStorm(durationTicks);
  }

  /** Reset simulation to clean initial state */
  reset(): void {
    this.weather.reset();
    this.latest.clear();
    this.history.clear();
    for (const panel of this.fleet.panels) {
      this.history.set(panel.id, new RingBuffer(this.config.snapshotBufferSize));
    }
    this.tickCount = 0;
    this.simTimeMs = Date.now();
  }
}

/* ══════════════════════════════════════════════════════════════
   FIELD RESOLVER
   Supports dot-notation access into nested SensorSnapshot.
   e.g. 'electrical.powerDcW', 'thermal.cellTempC', 'performance.performanceRatio'
   ══════════════════════════════════════════════════════════════ */

function resolveField(snap: SensorSnapshot, field: string): number {
  const parts = field.split('.');
  let node: unknown = snap;
  for (const part of parts) {
    if (typeof node !== 'object' || node === null) return 0;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'number' ? node : 0;
}

/* ══════════════════════════════════════════════════════════════
   SINGLETON ENGINE
   Shared instance for use across API routes and React hooks.
   Create once at module scope; reset if needed.
   ══════════════════════════════════════════════════════════════ */

let _engine: SensorEngine | null = null;

export function getEngine(config?: Partial<SensorEngineConfig>): SensorEngine {
  if (!_engine) _engine = new SensorEngine(config);
  return _engine;
}

export function resetEngine(config?: Partial<SensorEngineConfig>): SensorEngine {
  _engine = new SensorEngine(config);
  return _engine;
}
