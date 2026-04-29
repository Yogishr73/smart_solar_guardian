/**
 * lib/utils/constants.ts
 * ─────────────────────────────────────────────────────────────
 * Application-wide constants: thresholds, limits, class maps,
 * domain enumerations as arrays, CSV training schema, and
 * environment-variable bindings.
 *
 * Import from here instead of duplicating magic numbers across
 * components and API routes.
 * ─────────────────────────────────────────────────────────────
 */

import { FaultType, PanelStatus, AlertSeverity } from '@/types/panel';
import { ModelAlgorithm, ModelTaskType } from '@/types/ai';

/* ══════════════════════════════════════════════════════════════
   APP CONFIGURATION
   ══════════════════════════════════════════════════════════════ */

export const APP_NAME    = process.env.NEXT_PUBLIC_APP_NAME    ?? 'Smart Solar Guardian';
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0';
export const PANEL_COUNT = Number(process.env.NEXT_PUBLIC_PANEL_COUNT ?? 20);

/** Sensor poll interval in ms */
export const POLL_INTERVAL_MS = Number(
  process.env.NEXT_PUBLIC_POLL_INTERVAL_MS ?? 2000,
);

/** Interval after which a twin is considered stale (3× poll) */
export const TWIN_STALE_THRESHOLD_MS = POLL_INTERVAL_MS * 3;

/** Interval after which a twin is considered lost contact (10× poll) */
export const TWIN_LOST_CONTACT_THRESHOLD_MS = POLL_INTERVAL_MS * 10;

/** Maximum number of recent snapshots held in memory per twin */
export const TWIN_SNAPSHOT_BUFFER_SIZE = 60;

/** Grid CO₂ emission factor — kg CO₂ per kWh (India grid average 2024) */
export const CO2_EMISSION_FACTOR_KG_PER_KWH = 0.716;

/* ══════════════════════════════════════════════════════════════
   PANEL & SENSOR THRESHOLDS
   Threshold values used for rule-based alerting and model
   feature engineering. All match the CSS design token colours
   (solar → amber, energy → green, fault → red).
   ══════════════════════════════════════════════════════════════ */

export const THRESHOLDS = {
  /** Performance ratio below this triggers a warning */
  performanceRatio: {
    warning:  0.80,
    critical: 0.65,
  },
  /** Output below this fraction of rated power triggers an alert */
  outputFraction: {
    warning:  0.75,
    critical: 0.40,
  },
  /** Cell temperature limits */
  cellTempC: {
    warning:  55,
    critical: 65,
    absolute: 85,   // hard limit — shut down
  },
  /** Hot-spot delta above mean cell temp */
  hotspotDeltaC: {
    warning:  10,
    critical: 20,
  },
  /** Insulation resistance — PID indicator */
  insulationResistanceMOhm: {
    warning:  5,
    critical: 2,
  },
  /** Fill Factor below this suggests a series resistance issue */
  fillFactor: {
    warning:  0.72,
    critical: 0.60,
  },
  /** Anomaly score above this raises an anomaly alert */
  anomalyScore: {
    warning:  0.65,
    critical: 0.85,
  },
  /** AI confidence above this is considered a high-confidence prediction */
  aiConfidence: {
    low:  0.50,
    mid:  0.75,
    high: 0.90,
  },
  /** Soiling loss above this triggers a cleaning recommendation */
  soilingLossPct: {
    recommendation: 10,   // %
    warning:        20,
  },
  /** Maximum allowed poll gap before marking twin as stale */
  maxPollGapMs: POLL_INTERVAL_MS * 3,
} as const;

/* ══════════════════════════════════════════════════════════════
   FAULT TYPE → CLASS INDEX MAP
   Canonical mapping used in CSV training rows.
   Python side must mirror this exactly.
   ══════════════════════════════════════════════════════════════ */

export const FAULT_CLASS_INDEX: Record<FaultType, number> = {
  [FaultType.None]:          0,
  [FaultType.Soiling]:       1,
  [FaultType.Shading]:       2,
  [FaultType.MicroCrack]:    3,
  [FaultType.HotSpot]:       4,
  [FaultType.PIDEffect]:     5,
  [FaultType.BypassDiode]:   6,
  [FaultType.StringOpen]:    7,
  [FaultType.StringShort]:   8,
  [FaultType.Delamination]:  9,
  [FaultType.SnailTrail]:    10,
  [FaultType.InverterFault]: 11,
  [FaultType.WeatherEvent]:  12,
  [FaultType.Unknown]:       13,
} as const;

/** Reverse map: class index → FaultType */
export const INDEX_TO_FAULT_CLASS: Record<number, FaultType> = Object.fromEntries(
  Object.entries(FAULT_CLASS_INDEX).map(([fault, idx]) => [idx, fault as FaultType]),
);

/** Total number of fault classes (including 'none') */
export const FAULT_CLASS_COUNT = Object.keys(FAULT_CLASS_INDEX).length;

/* ══════════════════════════════════════════════════════════════
   ALL ENUM VALUES AS ARRAYS
   Useful for Zod enums, <select> options, and filter lists.
   ══════════════════════════════════════════════════════════════ */

export const ALL_PANEL_STATUSES = Object.values(PanelStatus) as PanelStatus[];
export const ALL_FAULT_TYPES    = Object.values(FaultType)   as FaultType[];
export const ALL_SEVERITIES     = Object.values(AlertSeverity) as AlertSeverity[];
export const ALL_ALGORITHMS     = Object.values(ModelAlgorithm) as ModelAlgorithm[];
export const ALL_TASK_TYPES     = Object.values(ModelTaskType)  as ModelTaskType[];

/* ══════════════════════════════════════════════════════════════
   CSV TRAINING SCHEMA
   Ordered list of column names exactly matching CsvTrainingRow
   field order. Used to write CSV headers and validate uploads.
   ══════════════════════════════════════════════════════════════ */

export const CSV_TRAINING_COLUMNS: string[] = [
  /* Identifiers */
  'panel_id',
  'timestamp',
  'timestamp_ms',
  /* Electrical */
  'voltage_dc_v',
  'current_dc_a',
  'power_dc_w',
  'voc_v',
  'isc_a',
  'fill_factor',
  'insulation_resistance_mohm',
  /* Thermal */
  'cell_temp_c',
  'ambient_temp_c',
  'backsheet_temp_c',
  'hotspot_temp_c',
  /* Irradiance / weather */
  'ghi_wm2',
  'poa_wm2',
  'dhi_wm2',
  'wind_speed_ms',
  'wind_direction_deg',
  'humidity_pct',
  'cloud_cover_index',
  /* Performance */
  'performance_ratio',
  'efficiency_actual',
  'degradation_pct',
  'specific_yield_wh_wp',
  'energy_interval_wh',
  /* Panel context */
  'rated_power_w',
  'tilt_deg',
  'age_days',
  'string_number',
  'position_in_string',
  /* Labels */
  'status',
  'fault_type',
  'label_fault_type',
  'label_is_fault',
  'label_fault_class_index',
  'data_quality_ok',
] as const;

export type CsvColumnName = (typeof CSV_TRAINING_COLUMNS)[number];

/** Feature columns only (no label columns) — used during inference */
export const CSV_FEATURE_COLUMNS: string[] = CSV_TRAINING_COLUMNS.filter(
  (c) => !['label_fault_type', 'label_is_fault', 'label_fault_class_index'].includes(c),
);

/* ══════════════════════════════════════════════════════════════
   CHART / UI COLOUR TOKENS
   Map domain status/fault to the design-token colour families
   used in Tailwind classes and Recharts stroke colours.
   ══════════════════════════════════════════════════════════════ */

export const STATUS_COLOR_CLASS: Record<PanelStatus, string> = {
  [PanelStatus.Online]:      'text-energy-400',
  [PanelStatus.Degraded]:    'text-warn-400',
  [PanelStatus.Fault]:       'text-fault-400',
  [PanelStatus.Offline]:     'text-slate-400',
  [PanelStatus.Maintenance]: 'text-void-400',
  [PanelStatus.Unknown]:     'text-[var(--text-muted)]',
};

export const STATUS_BG_CLASS: Record<PanelStatus, string> = {
  [PanelStatus.Online]:      'bg-energy-500/20 border-energy-500/40',
  [PanelStatus.Degraded]:    'bg-warn-500/20 border-warn-500/40',
  [PanelStatus.Fault]:       'bg-fault-500/20 border-fault-500/50',
  [PanelStatus.Offline]:     'bg-[var(--surface-3)] border-[var(--border-subtle)] opacity-40',
  [PanelStatus.Maintenance]: 'bg-void-500/10 border-void-400/30',
  [PanelStatus.Unknown]:     'bg-[var(--surface-3)] border-[var(--border-subtle)]',
};

export const SEVERITY_COLOR_CLASS: Record<AlertSeverity, string> = {
  [AlertSeverity.Critical]: 'text-fault-400',
  [AlertSeverity.Warning]:  'text-warn-400',
  [AlertSeverity.Info]:     'text-solar-400',
};

/** Recharts hex stroke colours (not Tailwind classes) */
export const CHART_COLORS = {
  solar:   '#f59e0b',
  energy:  '#10b981',
  fault:   '#f43f5e',
  warn:    '#f97316',
  void:    '#5c7cfa',
  muted:   '#475569',
  primary: '#f1f5f9',
} as const;

/* ══════════════════════════════════════════════════════════════
   DATE RANGES
   Preset options for analytics range pickers.
   ══════════════════════════════════════════════════════════════ */

export type DateRangePreset = '1h' | '6h' | '24h' | '7d' | '30d' | '90d' | '1y' | 'custom';

export const DATE_RANGE_LABELS: Record<DateRangePreset, string> = {
  '1h':     'Last hour',
  '6h':     'Last 6 hours',
  '24h':    'Last 24 hours',
  '7d':     'Last 7 days',
  '30d':    'Last 30 days',
  '90d':    'Last 90 days',
  '1y':     'Last year',
  'custom': 'Custom range',
};

/** Range in milliseconds for each preset */
export const DATE_RANGE_MS: Record<Exclude<DateRangePreset, 'custom'>, number> = {
  '1h':  1 * 60 * 60 * 1000,
  '6h':  6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d':  7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  '90d': 90 * 24 * 60 * 60 * 1000,
  '1y':  365 * 24 * 60 * 60 * 1000,
};

/* ══════════════════════════════════════════════════════════════
   API ROUTE PATHS (keep in sync with Next.js app/api/* routes)
   ══════════════════════════════════════════════════════════════ */

export const API_ROUTES = {
  sensors:       '/api/sensors',
  sensorById:    (id: string) => `/api/sensors/${id}`,
  panels:        '/api/panels',
  panelById:     (id: string) => `/api/panels/${id}`,
  alerts:        '/api/alerts',
  alertById:     (id: string) => `/api/alerts/${id}`,
  predict:       '/api/ai/predict',
  predictBatch:  '/api/ai/predict/batch',
  models:        '/api/ai/models',
  modelById:     (id: string) => `/api/ai/models/${id}`,
  datasets:      '/api/ai/datasets',
  datasetById:   (id: string) => `/api/ai/datasets/${id}`,
  farmTwin:      '/api/twin/farm',
  panelTwin:     (id: string) => `/api/twin/panels/${id}`,
  exportCsv:     '/api/export/csv',
  simConfig:     '/api/simulation/config',
} as const;

/* ══════════════════════════════════════════════════════════════
   PAGINATION DEFAULTS
   ══════════════════════════════════════════════════════════════ */

export const DEFAULT_PAGE_SIZE   = 20;
export const MAX_PAGE_SIZE       = 200;
export const DEFAULT_CHART_POINTS = 120; // data points per sparkline
