/**
 * lib/utils/validators.ts
 * ─────────────────────────────────────────────────────────────
 * Zod validation schemas for all domain objects.
 *
 * Import the schema (e.g. SolarPanelSchema) to:
 *  - Validate API request/response bodies
 *  - Parse CSV rows before inserting into training datasets
 *  - Type-check form inputs (React Hook Form integration)
 *  - Validate simulation config at runtime
 *
 * Pattern: each Zod schema has a corresponding inferred type
 * exported as `z.infer<typeof XxxSchema>`. Components should
 * import domain types from types/*.ts and use schemas only at
 * API/form boundaries.
 * ─────────────────────────────────────────────────────────────
 */

import { z } from 'zod';
import {
  PanelStatus,
  FaultType,
  AlertSeverity,
  AlertStatus,
  PanelOrientation,
  PanelTechnology,
  AdminCommandType,
} from '@/types/panel';
import {
  ModelStatus,
  ModelAlgorithm,
  ModelTaskType,
  LabelSource,
} from '@/types/ai';
import {
  TwinSyncState,
  SimulationMode,
  DegradationModel,
} from '@/types/twin';
import {
  CSV_TRAINING_COLUMNS,
  THRESHOLDS,
  FAULT_CLASS_COUNT,
  PANEL_COUNT,
  POLL_INTERVAL_MS,
} from './constants';

/* ══════════════════════════════════════════════════════════════
   PRIMITIVE HELPERS
   ══════════════════════════════════════════════════════════════ */

const IsoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z?$/, 'Must be ISO 8601')
  .describe('ISO 8601 datetime string');

const Ratio = z.number().min(0).max(1).describe('Ratio 0–1');

const NonNegative = z.number().min(0).describe('Non-negative number');

const PositiveInt = z.number().int().positive().describe('Positive integer');

const Uuid = z.string().uuid().describe('UUID v4');

const SemVer = z
  .string()
  .regex(/^\d+\.\d+\.\d+$/, 'Must be semver e.g. 1.2.3')
  .describe('Semantic version');

/* ══════════════════════════════════════════════════════════════
   ENUM SCHEMAS
   ══════════════════════════════════════════════════════════════ */

export const PanelStatusSchema       = z.nativeEnum(PanelStatus);
export const FaultTypeSchema         = z.nativeEnum(FaultType);
export const AlertSeveritySchema     = z.nativeEnum(AlertSeverity);
export const AlertStatusSchema       = z.nativeEnum(AlertStatus);
export const PanelOrientationSchema  = z.nativeEnum(PanelOrientation);
export const PanelTechnologySchema   = z.nativeEnum(PanelTechnology);
export const AdminCommandTypeSchema  = z.nativeEnum(AdminCommandType);
export const ModelStatusSchema       = z.nativeEnum(ModelStatus);
export const ModelAlgorithmSchema    = z.nativeEnum(ModelAlgorithm);
export const ModelTaskTypeSchema     = z.nativeEnum(ModelTaskType);
export const LabelSourceSchema       = z.nativeEnum(LabelSource);
export const TwinSyncStateSchema     = z.nativeEnum(TwinSyncState);
export const SimulationModeSchema    = z.nativeEnum(SimulationMode);
export const DegradationModelSchema  = z.nativeEnum(DegradationModel);

/* ══════════════════════════════════════════════════════════════
   PANEL POSITION
   ══════════════════════════════════════════════════════════════ */

export const PanelPositionSchema = z.object({
  row:         z.number().int().min(0).max(99),
  col:         z.number().int().min(0).max(99),
  tiltDeg:     z.number().min(0).max(90),
  orientation: PanelOrientationSchema,
  lat:         z.number().min(-90).max(90).optional(),
  lon:         z.number().min(-180).max(180).optional(),
});

/* ══════════════════════════════════════════════════════════════
   PANEL SPEC
   ══════════════════════════════════════════════════════════════ */

export const PanelSpecSchema = z.object({
  manufacturer:       z.string().min(1).max(100),
  model:              z.string().min(1).max(100),
  technology:         PanelTechnologySchema,
  ratedPowerW:        z.number().min(50).max(1000),
  vocV:               z.number().min(1).max(100),
  iscA:               z.number().min(0.1).max(30),
  vmpV:               z.number().min(1).max(100),
  impA:               z.number().min(0.1).max(30),
  efficiencyRating:   Ratio,
  tempCoefficientPct: z.number().min(-1).max(0),
  noctDegC:           z.number().min(20).max(60),
  dimensionsMm:       z.tuple([PositiveInt, PositiveInt, PositiveInt]),
  weightKg:           z.number().min(1).max(50),
  warrantyYears:      z.number().int().min(1).max(40),
  installedDate:      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
});

/* ══════════════════════════════════════════════════════════════
   SOLAR PANEL ENTITY
   ══════════════════════════════════════════════════════════════ */

export const SolarPanelSchema = z.object({
  id:               z.string().regex(/^PANEL-\d{3,}$/, 'Must be PANEL-NNN format'),
  label:            z.string().min(1).max(20),
  inverterId:       z.string().min(1),
  stringNumber:     PositiveInt,
  positionInString: PositiveInt,
  status:           PanelStatusSchema,
  faultType:        FaultTypeSchema,
  position:         PanelPositionSchema,
  spec:             PanelSpecSchema,
  lifetimeEnergyKwh: NonNegative,
  lastSeenAt:       IsoDateString,
  tags:             z.array(z.string()).default([]),
  notes:            z.string().max(1000).optional(),
});

export type ValidatedSolarPanel = z.infer<typeof SolarPanelSchema>;

/* ══════════════════════════════════════════════════════════════
   SENSOR SNAPSHOT SCHEMAS
   ══════════════════════════════════════════════════════════════ */

export const ElectricalSnapshotSchema = z.object({
  voltageDcV:               z.number().min(0).max(100),
  currentDcA:               z.number().min(0).max(30),
  powerDcW:                 z.number().min(0).max(1000),
  vocV:                     z.number().min(0).max(100),
  iscA:                     z.number().min(0).max(30),
  fillFactor:               Ratio,
  insulationResistanceMOhm: z.number().min(0).max(1000),
});

export const ThermalSnapshotSchema = z.object({
  cellTempC:       z.number().min(-40).max(120),
  ambientTempC:    z.number().min(-40).max(60),
  backsheetTempC:  z.number().min(-40).max(120),
  hotspotTempC:    z.number().min(-40).max(150).nullable(),
});

export const IrradianceSnapshotSchema = z.object({
  ghiWm2:           z.number().min(0).max(1500),
  poaWm2:           z.number().min(0).max(1500),
  dhiWm2:           z.number().min(0).max(800),
  windSpeedMs:      z.number().min(0).max(60),
  windDirectionDeg: z.number().min(0).max(360),
  humidityPct:      z.number().min(0).max(100),
  cloudCoverIndex:  Ratio,
});

export const PerformanceMetricsSchema = z.object({
  performanceRatio:   Ratio,
  efficiencyActual:   Ratio,
  degradationPct:     z.number().min(-5).max(100),
  specificYieldWhWp:  NonNegative,
  energyIntervalWh:   NonNegative,
});

export const SensorSnapshotSchema = z.object({
  id:             Uuid,
  panelId:        z.string().min(1),
  timestamp:      IsoDateString,
  timestampMs:    z.number().int().positive(),
  pollIntervalMs: z.number().int().positive().nullable(),
  electrical:     ElectricalSnapshotSchema,
  thermal:        ThermalSnapshotSchema,
  irradiance:     IrradianceSnapshotSchema,
  performance:    PerformanceMetricsSchema,
  status:         PanelStatusSchema,
  faultType:      FaultTypeSchema,
  dataQualityOk:  z.boolean(),
  sensorErrorMask: z.number().int().min(0),
});

export type ValidatedSensorSnapshot = z.infer<typeof SensorSnapshotSchema>;

/* ══════════════════════════════════════════════════════════════
   CSV TRAINING ROW SCHEMA
   Validates a single deserialised CSV row before adding to
   a training dataset. All fields are primitives.
   ══════════════════════════════════════════════════════════════ */

export const CsvTrainingRowSchema = z.object({
  /* Identifiers */
  panel_id:     z.string().min(1),
  timestamp:    IsoDateString,
  timestamp_ms: z.number().int().positive(),

  /* Electrical */
  voltage_dc_v:               z.number().min(0).max(100),
  current_dc_a:               z.number().min(0).max(30),
  power_dc_w:                 z.number().min(0).max(1000),
  voc_v:                      z.number().min(0).max(100),
  isc_a:                      z.number().min(0).max(30),
  fill_factor:                z.number().min(0).max(1),
  insulation_resistance_mohm: z.number().min(0),

  /* Thermal */
  cell_temp_c:       z.number().min(-40).max(120),
  ambient_temp_c:    z.number().min(-40).max(60),
  backsheet_temp_c:  z.number().min(-40).max(120),
  hotspot_temp_c:    z.number().min(-40).max(150), // -1 when null

  /* Irradiance / weather */
  ghi_wm2:            z.number().min(0).max(1500),
  poa_wm2:            z.number().min(0).max(1500),
  dhi_wm2:            z.number().min(0).max(800),
  wind_speed_ms:      z.number().min(0).max(60),
  wind_direction_deg: z.number().min(0).max(360),
  humidity_pct:       z.number().min(0).max(100),
  cloud_cover_index:  z.number().min(0).max(1),

  /* Performance */
  performance_ratio:      z.number().min(0).max(1.5),
  efficiency_actual:      z.number().min(0).max(1),
  degradation_pct:        z.number().min(-5).max(100),
  specific_yield_wh_wp:   z.number().min(0),
  energy_interval_wh:     z.number().min(0),

  /* Panel context */
  rated_power_w:       z.number().min(50).max(1000),
  tilt_deg:            z.number().min(0).max(90),
  age_days:            z.number().int().min(0),
  string_number:       z.number().int().min(1),
  position_in_string:  z.number().int().min(1),

  /* Labels */
  status:                  z.string(),
  fault_type:              z.string(),
  label_fault_type:        z.string(),
  label_is_fault:          z.union([z.literal(0), z.literal(1)]),
  label_fault_class_index: z.number().int().min(0).max(FAULT_CLASS_COUNT - 1),
  data_quality_ok:         z.boolean(),
}).strict();

export type ValidatedCsvTrainingRow = z.infer<typeof CsvTrainingRowSchema>;

/**
 * Validate and coerce a raw string-keyed CSV record into a
 * CsvTrainingRow. Call after parsing the CSV file.
 */
export function parseCsvRow(raw: Record<string, string>): ValidatedCsvTrainingRow {
  const coerced = {
    panel_id:                   raw.panel_id,
    timestamp:                  raw.timestamp,
    timestamp_ms:               Number(raw.timestamp_ms),
    voltage_dc_v:               Number(raw.voltage_dc_v),
    current_dc_a:               Number(raw.current_dc_a),
    power_dc_w:                 Number(raw.power_dc_w),
    voc_v:                      Number(raw.voc_v),
    isc_a:                      Number(raw.isc_a),
    fill_factor:                Number(raw.fill_factor),
    insulation_resistance_mohm: Number(raw.insulation_resistance_mohm),
    cell_temp_c:                Number(raw.cell_temp_c),
    ambient_temp_c:             Number(raw.ambient_temp_c),
    backsheet_temp_c:           Number(raw.backsheet_temp_c),
    hotspot_temp_c:             Number(raw.hotspot_temp_c),
    ghi_wm2:                    Number(raw.ghi_wm2),
    poa_wm2:                    Number(raw.poa_wm2),
    dhi_wm2:                    Number(raw.dhi_wm2),
    wind_speed_ms:              Number(raw.wind_speed_ms),
    wind_direction_deg:         Number(raw.wind_direction_deg),
    humidity_pct:               Number(raw.humidity_pct),
    cloud_cover_index:          Number(raw.cloud_cover_index),
    performance_ratio:          Number(raw.performance_ratio),
    efficiency_actual:          Number(raw.efficiency_actual),
    degradation_pct:            Number(raw.degradation_pct),
    specific_yield_wh_wp:       Number(raw.specific_yield_wh_wp),
    energy_interval_wh:         Number(raw.energy_interval_wh),
    rated_power_w:              Number(raw.rated_power_w),
    tilt_deg:                   Number(raw.tilt_deg),
    age_days:                   Number(raw.age_days),
    string_number:              Number(raw.string_number),
    position_in_string:         Number(raw.position_in_string),
    status:                     raw.status,
    fault_type:                 raw.fault_type,
    label_fault_type:           raw.label_fault_type,
    label_is_fault:             Number(raw.label_is_fault) as 0 | 1,
    label_fault_class_index:    Number(raw.label_fault_class_index),
    data_quality_ok:            raw.data_quality_ok === 'true',
  };
  return CsvTrainingRowSchema.parse(coerced);
}

/* ══════════════════════════════════════════════════════════════
   ALERT SCHEMA
   ══════════════════════════════════════════════════════════════ */

export const PanelAlertSchema = z.object({
  id:             z.string().min(1),
  panelId:        z.string().min(1),
  inverterId:     z.string().min(1).nullable(),
  severity:       AlertSeveritySchema,
  status:         AlertStatusSchema,
  faultType:      FaultTypeSchema,
  title:          z.string().min(1).max(200),
  detail:         z.string().max(2000),
  recommendation: z.string().max(2000),
  triggeredAt:    IsoDateString,
  acknowledgedAt: IsoDateString.nullable(),
  resolvedAt:     IsoDateString.nullable(),
  actionBy:       z.string().nullable(),
  aiConfidence:   Ratio.nullable(),
  modelVersion:   SemVer.nullable(),
});

export type ValidatedPanelAlert = z.infer<typeof PanelAlertSchema>;

/* ══════════════════════════════════════════════════════════════
   ADMIN COMMAND SCHEMA
   ══════════════════════════════════════════════════════════════ */

export const AdminCommandSchema = z.object({
  id:            Uuid,
  type:          AdminCommandTypeSchema,
  targetPanelId: z.string().nullable(),
  payload:       z.record(z.unknown()),
  issuedAt:      IsoDateString,
  issuedBy:      z.string().email(),
  executedAt:    IsoDateString.nullable(),
  success:       z.boolean().nullable(),
  errorMessage:  z.string().nullable(),
});

export type ValidatedAdminCommand = z.infer<typeof AdminCommandSchema>;

/* ══════════════════════════════════════════════════════════════
   SIMULATION CONFIG SCHEMA
   ══════════════════════════════════════════════════════════════ */

export const NoiseProfileSchema = z.object({
  voltageSigmaV:    z.number().min(0).max(5),
  currentSigmaA:    z.number().min(0).max(2),
  tempSigmaC:       z.number().min(0).max(5),
  irradianceSigmaWm2: z.number().min(0).max(50),
  dropoutRate:      Ratio,
});

export const FaultScenarioSchema = z.object({
  panelId:       z.string().min(1),
  faultType:     FaultTypeSchema,
  startAt:       IsoDateString,
  endAt:         IsoDateString.nullable(),
  severity:      Ratio,
  triggerAlert:  z.boolean(),
});

export const WeatherScenarioSchema = z.object({
  startAt:              IsoDateString,
  endAt:                IsoDateString,
  eventType:            z.enum(['cloud_cover', 'rain', 'hail', 'sandstorm', 'snow', 'clear']),
  cloudCoverOverride:   Ratio,
  irradianceScaleFactor: Ratio,
  ambientTempDeltaC:    z.number().min(-30).max(30),
});

export const SimulationConfigSchema = z.object({
  id:                     Uuid,
  name:                   z.string().min(1).max(100),
  description:            z.string().max(500),
  mode:                   SimulationModeSchema,
  degradationModel:       DegradationModelSchema,
  annualDegradationRate:  z.number().min(0).max(0.05),
  pollIntervalMs:         z.number().int().min(500).max(60_000).default(POLL_INTERVAL_MS),
  noise:                  NoiseProfileSchema,
  faultScenarios:         z.array(FaultScenarioSchema).max(PANEL_COUNT),
  weatherScenarios:       z.array(WeatherScenarioSchema).max(50),
  replaySourcePath:       z.string().nullable(),
  replaySpeedMultiplier:  z.number().min(0.1).max(100).default(1),
  createdAt:              IsoDateString,
  createdBy:              z.string().email(),
  isActive:               z.boolean(),
});

export type ValidatedSimulationConfig = z.infer<typeof SimulationConfigSchema>;

/* ══════════════════════════════════════════════════════════════
   AI / MODEL SCHEMAS
   ══════════════════════════════════════════════════════════════ */

export const FaultClassProbabilitySchema = z.object({
  faultType:   FaultTypeSchema,
  classIndex:  z.number().int().min(0).max(FAULT_CLASS_COUNT - 1),
  probability: Ratio,
});

export const PredictionResultSchema = z.object({
  id:                    Uuid,
  panelId:               z.string().min(1),
  snapshotId:            Uuid,
  modelVersion:          SemVer,
  modelId:               Uuid,
  predictedAt:           IsoDateString,
  isFaultPredicted:      z.boolean(),
  binaryConfidence:      Ratio,
  predictedFaultType:    FaultTypeSchema,
  topConfidence:         Ratio,
  classProbabilities:    z.array(FaultClassProbabilitySchema).length(FAULT_CLASS_COUNT),
  anomalyScore:          Ratio.nullable(),
  predictedPowerDcW:     z.number().min(0).nullable(),
  predictedPowerLower:   z.number().min(0).nullable(),
  predictedPowerUpper:   z.number().min(0).nullable(),
  shapValues:            z.record(z.number()).nullable(),
  topContributingFeatures: z.array(z.object({
    feature:      z.string(),
    contribution: z.number(),
    direction:    z.enum(['up', 'down']),
  })).nullable(),
  actualFaultType:  FaultTypeSchema.nullable(),
  actualStatus:     PanelStatusSchema.nullable(),
  wasCorrect:       z.boolean().nullable(),
});

export type ValidatedPredictionResult = z.infer<typeof PredictionResultSchema>;

/* ══════════════════════════════════════════════════════════════
   API REQUEST/RESPONSE SCHEMAS
   ══════════════════════════════════════════════════════════════ */

/** POST /api/ai/predict — single prediction request */
export const PredictRequestSchema = z.object({
  panelId:    z.string().min(1),
  snapshotId: Uuid.optional(),
  /** Use latest snapshot if not provided */
  snapshot:   SensorSnapshotSchema.optional(),
  modelId:    Uuid.optional(),
});

/** POST /api/ai/predict/batch */
export const PredictBatchRequestSchema = z.object({
  panelIds: z.array(z.string().min(1)).min(1).max(PANEL_COUNT),
  modelId:  Uuid.optional(),
});

/** GET /api/panels — list query params */
export const PanelListQuerySchema = z.object({
  status:    PanelStatusSchema.optional(),
  faultType: FaultTypeSchema.optional(),
  inverterId: z.string().optional(),
  tag:       z.string().optional(),
  page:      z.coerce.number().int().min(1).default(1),
  pageSize:  z.coerce.number().int().min(1).max(200).default(20),
});

/** GET /api/alerts — list query params */
export const AlertListQuerySchema = z.object({
  panelId:  z.string().optional(),
  severity: AlertSeveritySchema.optional(),
  status:   AlertStatusSchema.optional(),
  from:     IsoDateString.optional(),
  to:       IsoDateString.optional(),
  page:     z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
});

/** CSV upload metadata */
export const CsvUploadMetaSchema = z.object({
  name:        z.string().min(1).max(200),
  description: z.string().max(500).default(''),
  labelSource: LabelSourceSchema,
  panelIds:    z.array(z.string()).optional(),
});

/* ══════════════════════════════════════════════════════════════
   VALIDATION UTILITIES
   ══════════════════════════════════════════════════════════════ */

/**
 * Safely parse with Zod — returns { success, data, errors }.
 */
export function safeParse<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; errors: z.ZodError['errors'] } {
  const result = schema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, errors: result.error.errors };
}

/**
 * Assert that a CSV file has the correct column headers.
 * Returns an array of missing or unexpected columns.
 */
export function validateCsvHeaders(
  headers: string[],
): { missing: string[]; extra: string[]; valid: boolean } {
  const expected = new Set(CSV_TRAINING_COLUMNS);
  const actual   = new Set(headers);
  const missing  = CSV_TRAINING_COLUMNS.filter((c) => !actual.has(c));
  const extra    = headers.filter((c) => !expected.has(c));
  return { missing, extra, valid: missing.length === 0 };
}

/**
 * Validate that a sensor reading is within threshold bounds.
 * Returns an array of field-level violations.
 */
export function validateSensorThresholds(snapshot: {
  electrical: { fillFactor: number; insulationResistanceMOhm: number };
  thermal: { cellTempC: number; hotspotTempC: number | null };
  performance: { performanceRatio: number };
}): Array<{ field: string; value: number; threshold: number; severity: 'warning' | 'critical' }> {
  const violations: Array<{
    field: string; value: number; threshold: number; severity: 'warning' | 'critical';
  }> = [];

  const t = THRESHOLDS;

  const check = (
    field: string,
    value: number | null | undefined,
    warn: number,
    crit: number,
    direction: 'above' | 'below' = 'above',
  ) => {
    if (value == null) return;
    if (direction === 'above') {
      if (value >= crit) violations.push({ field, value, threshold: crit, severity: 'critical' });
      else if (value >= warn) violations.push({ field, value, threshold: warn, severity: 'warning' });
    } else {
      if (value <= crit) violations.push({ field, value, threshold: crit, severity: 'critical' });
      else if (value <= warn) violations.push({ field, value, threshold: warn, severity: 'warning' });
    }
  };

  check('cellTempC',               snapshot.thermal.cellTempC,    t.cellTempC.warning,         t.cellTempC.critical,         'above');
  check('hotspotTempC',            snapshot.thermal.hotspotTempC, t.cellTempC.warning + t.hotspotDeltaC.warning, t.cellTempC.critical + t.hotspotDeltaC.critical, 'above');
  check('performanceRatio',        snapshot.performance.performanceRatio, t.performanceRatio.warning, t.performanceRatio.critical, 'below');
  check('fillFactor',              snapshot.electrical.fillFactor, t.fillFactor.warning, t.fillFactor.critical, 'below');
  check('insulationResistanceMOhm', snapshot.electrical.insulationResistanceMOhm, t.insulationResistanceMOhm.warning, t.insulationResistanceMOhm.critical, 'below');

  return violations;
}
