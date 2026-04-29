/**
 * types/sensor.ts
 * ─────────────────────────────────────────────────────────────
 * Live telemetry snapshot types — what arrives from the MQTT /
 * REST polling layer every 2 seconds, and the historical time-
 * series row format that gets serialised into CSV for AI model
 * training.
 * ─────────────────────────────────────────────────────────────
 */

import type { PanelStatus, FaultType } from './panel';

/* ══════════════════════════════════════════════════════════════
   LIVE SENSOR SNAPSHOT
   One reading captured in a single poll cycle per panel.
   ══════════════════════════════════════════════════════════════ */

/** Electrical measurements captured by the monitoring unit */
export interface ElectricalSnapshot {
  /** DC voltage at panel terminals (V) */
  voltageDcV: number;
  /** DC current at panel terminals (A) */
  currentDcA: number;
  /** Computed DC power output (W) = voltage × current */
  powerDcW: number;
  /** Open-circuit voltage at current conditions (V) */
  vocV: number;
  /** Short-circuit current at current conditions (A) */
  iscA: number;
  /** Fill Factor (dimensionless, 0–1) */
  fillFactor: number;
  /** Insulation resistance between panel and frame (MΩ) — PID indicator */
  insulationResistanceMOhm: number;
}

/** Thermal measurements */
export interface ThermalSnapshot {
  /** Cell/junction temperature (°C) */
  cellTempC: number;
  /** Ambient air temperature (°C) */
  ambientTempC: number;
  /** Back-sheet surface temperature (°C) */
  backsheetTempC: number;
  /** Max local hot-spot temperature (°C), null if no thermal camera */
  hotspotTempC: number | null;
}

/** Irradiance and weather conditions at time of snapshot */
export interface IrradianceSnapshot {
  /** Global horizontal irradiance (W/m²) */
  ghiWm2: number;
  /** Plane of array irradiance — actual light hitting tilted panel (W/m²) */
  poaWm2: number;
  /** Diffuse horizontal irradiance (W/m²) */
  dhiWm2: number;
  /** Wind speed at sensor height (m/s) */
  windSpeedMs: number;
  /** Wind direction (degrees from north) */
  windDirectionDeg: number;
  /** Relative humidity (%) */
  humidityPct: number;
  /** Cloud cover index (0 = clear, 1 = fully overcast) */
  cloudCoverIndex: number;
}

/** Derived performance metrics computed from raw measurements */
export interface PerformanceMetrics {
  /** Actual power / rated power under STC, adjusted for irradiance (0–1) */
  performanceRatio: number;
  /** Actual output / theoretical max under current irradiance (0–1) */
  efficiencyActual: number;
  /** Degradation from rated STC efficiency (positive = loss, negative = unexpected gain) */
  degradationPct: number;
  /** Specific yield for this snapshot window (Wh/Wp) */
  specificYieldWhWp: number;
  /** Energy produced in this snapshot interval (Wh) */
  energyIntervalWh: number;
}

/**
 * SensorSnapshot
 * Full telemetry object for one panel at one point in time.
 * Matches the payload returned by /api/sensors/[panelId].
 */
export interface SensorSnapshot {
  /** Unique snapshot ID (UUID) */
  id: string;
  /** Panel this snapshot belongs to */
  panelId: string;
  /** ISO 8601 UTC timestamp */
  timestamp: string;
  /** Unix epoch milliseconds — for fast numeric sorting / charting */
  timestampMs: number;
  /** Milliseconds since last successful snapshot (null for first) */
  pollIntervalMs: number | null;
  electrical: ElectricalSnapshot;
  thermal: ThermalSnapshot;
  irradiance: IrradianceSnapshot;
  performance: PerformanceMetrics;
  /** Status at the moment of this snapshot */
  status: PanelStatus;
  /** Active fault at the moment of this snapshot */
  faultType: FaultType;
  /** Raw data quality flag — false if any sensor read failed */
  dataQualityOk: boolean;
  /** Bitmask of which sensors reported errors (for diagnostics) */
  sensorErrorMask: number;
}

/* ══════════════════════════════════════════════════════════════
   HISTORICAL TRAINING ROW
   Flat, CSV-serialisable representation of a sensor snapshot
   plus its ground-truth label. This is the exact schema that
   the AI model training pipeline ingests.
   ══════════════════════════════════════════════════════════════ */

/**
 * CsvTrainingRow
 *
 * Every field must be a primitive (string | number | boolean) so
 * it can be written directly to CSV without nested serialisation.
 *
 * Naming convention: snake_case to match typical Python ML tooling.
 *
 * CSV header order:
 *   panel_id, timestamp, ... electrical ..., ... thermal ...,
 *   ... irradiance ..., ... performance ...,
 *   status, fault_type, label_fault_type, label_is_fault,
 *   label_fault_class_index, data_quality_ok
 */
export interface CsvTrainingRow {
  /* ── Identifiers ─────────────────────────── */
  panel_id: string;
  timestamp: string;          // ISO 8601
  timestamp_ms: number;

  /* ── Electrical features ─────────────────── */
  voltage_dc_v: number;
  current_dc_a: number;
  power_dc_w: number;
  voc_v: number;
  isc_a: number;
  fill_factor: number;
  insulation_resistance_mohm: number;

  /* ── Thermal features ────────────────────── */
  cell_temp_c: number;
  ambient_temp_c: number;
  backsheet_temp_c: number;
  hotspot_temp_c: number;    // -1 when null (not measured)

  /* ── Irradiance / weather features ──────── */
  ghi_wm2: number;
  poa_wm2: number;
  dhi_wm2: number;
  wind_speed_ms: number;
  wind_direction_deg: number;
  humidity_pct: number;
  cloud_cover_index: number;

  /* ── Derived performance features ────────── */
  performance_ratio: number;
  efficiency_actual: number;
  degradation_pct: number;
  specific_yield_wh_wp: number;
  energy_interval_wh: number;

  /* ── Panel-level contextual features ─────── */
  /** Rated power at STC (W) — needed to normalise outputs */
  rated_power_w: number;
  /** Panel tilt angle */
  tilt_deg: number;
  /** Panel age in days since installation */
  age_days: number;
  /** Inverter string number */
  string_number: number;
  /** Position in string */
  position_in_string: number;

  /* ── Ground-truth labels ─────────────────── */
  /** Enum string value of operational status */
  status: string;
  /** Enum string value of current fault (if any) */
  fault_type: string;
  /**
   * Ground-truth fault type for this row.
   * Same as fault_type at collection time; this column survives
   * any retrospective re-labelling by human operators.
   */
  label_fault_type: string;
  /** Binary label: 1 = has a fault, 0 = healthy */
  label_is_fault: 0 | 1;
  /**
   * Integer class index for multi-class classification.
   * Maps from the FaultType enum ordinal (see constants.ts).
   */
  label_fault_class_index: number;
  /** Drop rows with false during training */
  data_quality_ok: boolean;
}

/* ══════════════════════════════════════════════════════════════
   AGGREGATED SENSOR STATISTICS (for charts / analytics pages)
   ══════════════════════════════════════════════════════════════ */

/** Time-bucket aggregation of snapshot data (hourly/daily) */
export interface SensorAggregate {
  panelId: string;
  /** ISO 8601 start of this bucket */
  bucketStart: string;
  /** ISO 8601 end of this bucket */
  bucketEnd: string;
  /** Duration label for display e.g. "1h", "1d" */
  bucketLabel: string;
  /** Number of snapshots in this bucket */
  snapshotCount: number;

  /** Power stats (W) */
  powerDcW: { min: number; max: number; avg: number; p95: number };
  /** Efficiency stats */
  efficiency: { min: number; max: number; avg: number };
  /** Temperature stats (°C) */
  cellTempC: { min: number; max: number; avg: number };
  /** Irradiance stats (W/m²) */
  poaWm2: { min: number; max: number; avg: number };
  /** Total energy produced in bucket (Wh) */
  totalEnergyWh: number;
  /** Performance ratio stats */
  performanceRatio: { min: number; max: number; avg: number };

  /** Fraction of snapshots with data_quality_ok = false */
  dataQualityFailRate: number;
  /** Fault type that appeared most often in this bucket */
  dominantFaultType: FaultType;
}

/* ══════════════════════════════════════════════════════════════
   INVERTER TELEMETRY (sibling entity to panel snapshots)
   ══════════════════════════════════════════════════════════════ */

export interface InverterSnapshot {
  id: string;
  inverterId: string;
  timestamp: string;
  timestampMs: number;
  /** AC output power (kW) */
  acPowerKw: number;
  /** AC voltage (V) */
  acVoltageV: number;
  /** AC frequency (Hz) */
  acFrequencyHz: number;
  /** DC input power from all strings (kW) */
  dcInputPowerKw: number;
  /** Conversion efficiency (0–1) */
  conversionEfficiency: number;
  /** Inverter internal temperature (°C) */
  internalTempC: number;
  /** Cumulative daily AC energy (kWh) */
  dailyEnergyKwh: number;
  /** Cumulative lifetime AC energy (MWh) */
  lifetimeEnergyMwh: number;
  /** Number of connected strings reporting */
  activeStringCount: number;
  /** Total strings expected */
  totalStringCount: number;
  status: PanelStatus;
  errorCode: string | null;
}
