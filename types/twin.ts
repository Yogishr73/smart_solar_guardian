/**
 * types/twin.ts
 * ─────────────────────────────────────────────────────────────
 * Digital twin types — the live virtual representation of each
 * physical solar panel, the full farm state, and simulation
 * configuration objects used by the backend simulator.
 *
 * A "digital twin" here means:
 *  - A real-time mirror of a panel's state updated every poll
 *  - A predictive overlay (from AI inference)
 *  - A configurable simulation profile for dev/testing
 *  - Aggregate farm-level twin metrics for the dashboard KPIs
 * ─────────────────────────────────────────────────────────────
 */

import type { FaultType, PanelStatus, PanelPosition, PanelSpec } from './panel';
import type { SensorSnapshot } from './sensor';
import type { PredictionResult, AnomalyEvent } from './ai';

/* ══════════════════════════════════════════════════════════════
   ENUMS
   ══════════════════════════════════════════════════════════════ */

/** How closely the twin tracks physical reality */
export enum TwinSyncState {
  /** Receiving live data — twin is current */
  Synced      = 'synced',
  /** Last sync was stale (> 2× poll interval) */
  Stale       = 'stale',
  /** Twin created but never received data */
  Initialising = 'initialising',
  /** Sync explicitly paused by operator */
  Paused      = 'paused',
  /** Communication lost; twin running on last-known state */
  LostContact = 'lost_contact',
}

/** Operational mode of the simulation engine */
export enum SimulationMode {
  /** Real hardware — simulator is not involved */
  LiveHardware    = 'live_hardware',
  /** Replaying historical CSV data in real-time */
  HistoricalReplay = 'historical_replay',
  /** Generating synthetic sensor data */
  Synthetic       = 'synthetic',
  /** Mixed: live panels + synthetic fill for offline panels */
  Hybrid          = 'hybrid',
}

/** Degradation model used by the simulator */
export enum DegradationModel {
  /** Linear annual degradation (typical: 0.5 %/yr) */
  Linear       = 'linear',
  /** Accelerated initial degradation then levels off */
  Logarithmic  = 'logarithmic',
  /** Sudden step degradation on fault events */
  StepFunction = 'step_function',
  /** Climate-adjusted model (temperature + UV exposure) */
  ClimateAware = 'climate_aware',
}

/* ══════════════════════════════════════════════════════════════
   PANEL TWIN METRICS
   The computed, derived state of a panel at a given moment —
   combining latest sensor data with AI prediction overlay.
   ══════════════════════════════════════════════════════════════ */

/**
 * TwinMetrics
 *
 * Flat, display-ready metrics for one panel twin.
 * Updated every poll cycle. Consumed by:
 *  - Dashboard KPI cards
 *  - Panel heat-map grid
 *  - Alert generation logic
 *  - Recharts time-series charts
 */
export interface TwinMetrics {
  /** Snapshot timestamp this metric set was computed from */
  computedAt: string;       // ISO 8601
  computedAtMs: number;

  /* ── Live electrical ─────────────────────── */
  powerDcW: number;
  voltageDcV: number;
  currentDcA: number;

  /* ── Live thermal ────────────────────────── */
  cellTempC: number;
  ambientTempC: number;
  hotspotTempC: number | null;

  /* ── Environmental ───────────────────────── */
  poaWm2: number;
  ghiWm2: number;
  cloudCoverIndex: number;

  /* ── Performance ─────────────────────────── */
  /** 0–1 */
  performanceRatio: number;
  /** 0–1 */
  efficiencyActual: number;
  /** Positive = degraded below rated */
  degradationPct: number;
  /** kWh today */
  dailyEnergyKwh: number;
  /** kWh this month */
  monthlyEnergyKwh: number;
  /** kWh lifetime */
  lifetimeEnergyKwh: number;

  /* ── AI overlay ──────────────────────────── */
  /** From the latest PredictionResult */
  aiPredictedFaultType: FaultType;
  /** 0–1 */
  aiConfidence: number;
  /** 0–1, null if no anomaly model */
  aiAnomalyScore: number | null;
  /** True if AI is currently flagging a fault */
  aiIsFaultActive: boolean;

  /* ── Status ──────────────────────────────── */
  operationalStatus: PanelStatus;
  faultType: FaultType;
  syncState: TwinSyncState;
  /** ms since last successful sync */
  staleDurationMs: number;
}

/* ══════════════════════════════════════════════════════════════
   PANEL TWIN ENTITY
   Full twin object for one physical panel.
   ══════════════════════════════════════════════════════════════ */

export interface PanelTwin {
  /** Matches SolarPanel.id */
  panelId: string;
  /** Matches SolarPanel.label */
  panelLabel: string;
  inverterId: string;
  position: PanelPosition;
  spec: PanelSpec;

  syncState: TwinSyncState;
  /** ISO 8601 */
  lastSyncAt: string;
  /** ISO 8601 */
  createdAt: string;

  /** Latest sensor snapshot */
  latestSnapshot: SensorSnapshot | null;
  /** Rolling window of recent snapshots for sparklines (max 60) */
  recentSnapshots: SensorSnapshot[];

  /** Latest AI prediction overlay */
  latestPrediction: PredictionResult | null;
  /** Recent anomaly events */
  recentAnomalies: AnomalyEvent[];

  /** Computed display metrics */
  metrics: TwinMetrics;

  /** True if operator has pinned this twin in the dashboard */
  pinned: boolean;
  /** Operator notes for this twin */
  notes: string;
}

/* ══════════════════════════════════════════════════════════════
   FARM TWIN — AGGREGATE STATE OF ALL PANELS
   ══════════════════════════════════════════════════════════════ */

/** Per-status panel counts */
export interface FarmStatusBreakdown {
  online: number;
  degraded: number;
  fault: number;
  offline: number;
  maintenance: number;
  unknown: number;
  total: number;
}

/** Per-fault-type panel counts */
export interface FarmFaultBreakdown {
  faultType: FaultType;
  count: number;
  panelIds: string[];
}

/** Farm-level aggregated twin metrics — feeds the Navbar and Dashboard KPIs */
export interface FarmTwinMetrics {
  /** ISO 8601 */
  computedAt: string;
  computedAtMs: number;

  /* ── Power ───────────────────────────────── */
  /** Sum of all panel DC outputs (kW) */
  totalPowerDcKw: number;
  /** System AC output after inverter conversion (kW) */
  totalPowerAcKw: number;
  /** Rated nameplate capacity (kW) */
  nameplatePowerKw: number;
  /** Current export to grid (kW) */
  gridExportKw: number;

  /* ── Energy ──────────────────────────────── */
  dailyEnergyKwh: number;
  monthlyEnergyKwh: number;
  yearlyEnergyKwh: number;
  lifetimeEnergyMwh: number;
  /** kg CO₂ avoided (based on grid emission factor) */
  co2AvoidedKg: number;

  /* ── Performance ─────────────────────────── */
  /** Average performance ratio across healthy panels */
  avgPerformanceRatio: number;
  /** Average efficiency across healthy panels */
  avgEfficiency: number;
  /** Irradiance at the best-facing panel (W/m²) */
  peakIrradianceWm2: number;

  /* ── Availability / reliability ─────────── */
  /** Fraction of panels currently online (0–1) */
  availability: number;
  /** System uptime over trailing 30 days (0–1) */
  uptimePct30d: number;

  /* ── Status breakdowns ───────────────────── */
  statusBreakdown: FarmStatusBreakdown;
  faultBreakdown: FarmFaultBreakdown[];

  /* ── AI summary ──────────────────────────── */
  /** Number of panels the AI currently flags as faulted */
  aiFaultedPanelCount: number;
  /** Average AI confidence across all active fault predictions */
  avgAiConfidence: number;
}

/* ══════════════════════════════════════════════════════════════
   SIMULATION CONFIGURATION
   Controls how the backend simulator generates synthetic data.
   Persisted as JSON; validated by Zod schema in validators.ts.
   ══════════════════════════════════════════════════════════════ */

/** Noise profile injected on top of baseline values */
export interface NoiseProfile {
  /** Gaussian noise σ for voltage readings (V) */
  voltageSigmaV: number;
  /** Gaussian noise σ for current readings (A) */
  currentSigmaA: number;
  /** Gaussian noise σ for temperature readings (°C) */
  tempSigmaC: number;
  /** Gaussian noise σ for irradiance readings (W/m²) */
  irradianceSigmaWm2: number;
  /** Fraction of snapshots with a random dropout/missing-read */
  dropoutRate: number;
}

/** Configuration for injecting a fault scenario into a specific panel */
export interface FaultScenario {
  panelId: string;
  faultType: FaultType;
  /** ISO 8601 — when the fault begins */
  startAt: string;
  /** ISO 8601 — when the fault auto-resolves; null = permanent until manual clear */
  endAt: string | null;
  /** Severity multiplier 0–1 (1 = fully expressed fault) */
  severity: number;
  /** Whether to also fire an alert when the fault starts */
  triggerAlert: boolean;
}

/** Weather scenario override for a time window */
export interface WeatherScenario {
  /** ISO 8601 */
  startAt: string;
  endAt: string;
  /** Type of event */
  eventType: 'cloud_cover' | 'rain' | 'hail' | 'sandstorm' | 'snow' | 'clear';
  /** Cloud cover override (0–1) during the window */
  cloudCoverOverride: number;
  /** Irradiance reduction factor (0–1, 1 = no reduction) */
  irradianceScaleFactor: number;
  /** Ambient temperature delta (°C, signed) */
  ambientTempDeltaC: number;
}

/** Full simulation run configuration */
export interface SimulationConfig {
  id: string;
  name: string;
  description: string;
  mode: SimulationMode;
  degradationModel: DegradationModel;

  /** Annual linear degradation rate as a fraction (e.g. 0.005 = 0.5 %/yr) */
  annualDegradationRate: number;

  /** Poll interval in ms (matches NEXT_PUBLIC_POLL_INTERVAL_MS) */
  pollIntervalMs: number;

  /** Noise parameters */
  noise: NoiseProfile;

  /** Pre-programmed fault scenarios */
  faultScenarios: FaultScenario[];

  /** Pre-programmed weather scenarios */
  weatherScenarios: WeatherScenario[];

  /** For HistoricalReplay mode: path to source CSV */
  replaySourcePath: string | null;
  /** Replay speed multiplier (1 = real-time, 10 = 10× speed) */
  replaySpeedMultiplier: number;

  /** ISO 8601 */
  createdAt: string;
  createdBy: string;
  isActive: boolean;
}

/* ══════════════════════════════════════════════════════════════
   TWIN HISTORY POINT
   Lightweight time-series entry for charts.
   ══════════════════════════════════════════════════════════════ */

export interface TwinHistoryPoint {
  panelId: string;
  timestampMs: number;
  powerDcW: number;
  performanceRatio: number;
  cellTempC: number;
  poaWm2: number;
  aiAnomalyScore: number | null;
  status: PanelStatus;
  faultType: FaultType;
}
