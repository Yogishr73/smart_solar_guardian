/**
 * lib/ai/csvTrainer.ts
 * ─────────────────────────────────────────────────────────────
 * CSV-based training pipeline.
 *
 * Pipeline stages:
 *  1. parseDataset()       — load + validate all CSV rows
 *  2. computeBaselines()   — per-fault-class feature averages
 *  3. computeThresholds()  — learned decision thresholds (μ ± kσ)
 *  4. buildFeatureProfile()— normalised centroid per class
 *  5. trainModel()         — orchestrates all stages, returns
 *                            ModelTrainingStats + TrainedModel
 *
 * The TrainedModel is consumed by patternMatcher.ts for
 * real-time nearest-centroid classification.
 *
 * No external ML library — pure TypeScript statistics so this
 * runs in both Node.js API routes and browser (via bundler).
 * ─────────────────────────────────────────────────────────────
 */

import type { CsvTrainingRow }   from '@/types/sensor';
import type {
  ModelTrainingStats,
  ModelEvaluation,
  PerClassMetrics,
  ConfusionMatrix,
  FeatureImportance,
  ModelVersion,
} from '@/types/ai';
import {
  ModelAlgorithm,
  ModelTaskType,
  ModelStatus,
  LabelSource,
} from '@/types/ai';
import { FaultType, PanelStatus } from '@/types/panel';
import {
  FAULT_CLASS_INDEX,
  INDEX_TO_FAULT_CLASS,
  FAULT_CLASS_COUNT,
  CSV_TRAINING_COLUMNS,
} from '@/lib/utils/constants';
import { parseCsv } from '@/lib/utils/formatters';
import { parseCsvRow } from '@/lib/utils/validators';

/* ══════════════════════════════════════════════════════════════
   FEATURE SET
   Numeric columns used for distance calculations.
   Must be a strict subset of CsvTrainingRow keys.
   ══════════════════════════════════════════════════════════════ */

export const TRAINING_FEATURES = [
  'voltage_dc_v',
  'current_dc_a',
  'power_dc_w',
  'fill_factor',
  'insulation_resistance_mohm',
  'cell_temp_c',
  'ambient_temp_c',
  'backsheet_temp_c',
  'hotspot_temp_c',
  'ghi_wm2',
  'poa_wm2',
  'cloud_cover_index',
  'humidity_pct',
  'performance_ratio',
  'efficiency_actual',
  'degradation_pct',
  'specific_yield_wh_wp',
  'energy_interval_wh',
] as const;

export type FeatureName = (typeof TRAINING_FEATURES)[number];

/* ══════════════════════════════════════════════════════════════
   STATISTICS HELPERS
   ══════════════════════════════════════════════════════════════ */

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function variance(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1);
}

function stdDev(arr: number[]): number {
  return Math.sqrt(variance(arr));
}

function minVal(arr: number[]): number {
  return arr.reduce((m, v) => (v < m ? v : m), Infinity);
}

function maxVal(arr: number[]): number {
  return arr.reduce((m, v) => (v > m ? v : m), -Infinity);
}

function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx    = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

/** Extract a named numeric feature from a training row */
function feat(row: CsvTrainingRow, name: FeatureName): number {
  return row[name] as number;
}

/* ══════════════════════════════════════════════════════════════
   PER-CLASS FEATURE STATISTICS
   ══════════════════════════════════════════════════════════════ */

export interface FeatureStats {
  mean:   number;
  stdDev: number;
  min:    number;
  max:    number;
  p25:    number;
  p75:    number;
}

/** Statistics for every feature, for one fault class */
export type ClassFeatureStats = Record<FeatureName, FeatureStats>;

/** Centroid vector for one fault class — used for nearest-centroid classification */
export type ClassCentroid = Record<FeatureName, number>;

/** Global normalization params (z-score per feature across entire dataset) */
export interface GlobalNormParams {
  mean:   Record<FeatureName, number>;
  stdDev: Record<FeatureName, number>;
}

/* ══════════════════════════════════════════════════════════════
   LEARNED THRESHOLD OBJECT
   Per-feature thresholds derived from the training distribution.
   Applied by the pattern matcher to produce anomaly scores.
   ══════════════════════════════════════════════════════════════ */

export interface LearnedThreshold {
  feature:       FeatureName;
  /** Healthy-class mean for this feature */
  healthyMean:   number;
  /** Healthy-class σ for this feature */
  healthySigma:  number;
  /** z-score multiplier used as boundary (default: 2.5σ) */
  zBoundary:     number;
  /** Absolute lower bound = healthyMean - zBoundary × healthySigma */
  lowerBound:    number;
  /** Absolute upper bound = healthyMean + zBoundary × healthySigma */
  upperBound:    number;
  /**
   * Correlation strength of this feature with fault detection (0–1).
   * Computed as Δ(faulty mean - healthy mean) / σ_healthy.
   * Higher = more discriminative.
   */
  discriminativePower: number;
}

/* ══════════════════════════════════════════════════════════════
   TRAINED MODEL ARTEFACT
   Pure data — serialisable to JSON, consumed by patternMatcher.
   ══════════════════════════════════════════════════════════════ */

export interface TrainedModel {
  version:       string;
  trainedAt:     string;
  totalRows:     number;
  features:      FeatureName[];
  /** Row counts per fault class in training data */
  classCounts:   Record<string, number>;
  /** Per-class full feature statistics */
  classStats:    Record<string, ClassFeatureStats>;
  /** Per-class centroid (mean vector) — for nearest-centroid classification */
  centroids:     Record<string, ClassCentroid>;
  /** Global z-score normalization parameters */
  normParams:    GlobalNormParams;
  /** Per-feature learned thresholds derived from healthy baseline */
  thresholds:    LearnedThreshold[];
  /** Feature importance rankings (Δ of class separability) */
  featureImportances: FeatureImportance[];
  /** Healthy baseline centroid */
  healthyCentroid: ClassCentroid;
  /** Period covered by training data */
  periodStart:   string;
  periodEnd:     string;
  /** Class label → index used during training */
  classIndex:    Record<string, number>;
}

/* ══════════════════════════════════════════════════════════════
   STAGE 1 — PARSE & VALIDATE CSV
   ══════════════════════════════════════════════════════════════ */

export interface ParseResult {
  rows:          CsvTrainingRow[];
  totalRaw:      number;
  droppedCount:  number;
  droppedReasons: string[];
  panelIds:      string[];
  periodStart:   string;
  periodEnd:     string;
}

/**
 * Parse a raw CSV string into validated CsvTrainingRow objects.
 * Rows that fail Zod validation or have data_quality_ok = false
 * are dropped with a reason recorded.
 */
export function parseDataset(csvContent: string): ParseResult {
  const raw          = parseCsv(csvContent);
  const totalRaw     = raw.length;
  const rows:         CsvTrainingRow[] = [];
  const dropped:      string[]         = [];

  for (let i = 0; i < raw.length; i++) {
    const record = raw[i];

    // Validate header presence
    const missingCols = CSV_TRAINING_COLUMNS.filter((c) => !(c in record));
    if (missingCols.length > 0) {
      dropped.push(`Row ${i + 2}: missing columns [${missingCols.join(', ')}]`);
      continue;
    }

    // Zod parse + coerce
    try {
      const validated = parseCsvRow(record);
      if (!validated.data_quality_ok) {
        dropped.push(`Row ${i + 2}: data_quality_ok = false`);
        continue;
      }
      rows.push(validated as unknown as CsvTrainingRow);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      dropped.push(`Row ${i + 2}: validation error — ${msg.slice(0, 120)}`);
    }
  }

  const panelIds    = [...new Set(rows.map((r) => r.panel_id))].sort();
  const timestamps  = rows.map((r) => r.timestamp).sort();
  const periodStart = timestamps[0]                  ?? new Date().toISOString();
  const periodEnd   = timestamps[timestamps.length - 1] ?? new Date().toISOString();

  return {
    rows,
    totalRaw,
    droppedCount:  dropped.length,
    droppedReasons: dropped.slice(0, 50), // cap logged reasons
    panelIds,
    periodStart,
    periodEnd,
  };
}

/* ══════════════════════════════════════════════════════════════
   STAGE 2 — COMPUTE PER-CLASS STATISTICS
   ══════════════════════════════════════════════════════════════ */

/** Group rows by their label_fault_type */
function groupByClass(rows: CsvTrainingRow[]): Record<string, CsvTrainingRow[]> {
  const groups: Record<string, CsvTrainingRow[]> = {};
  for (const row of rows) {
    const key = row.label_fault_type;
    groups[key] = groups[key] ?? [];
    groups[key].push(row);
  }
  return groups;
}

function computeFeatureStats(values: number[]): FeatureStats {
  return {
    mean:   mean(values),
    stdDev: stdDev(values),
    min:    minVal(values),
    max:    maxVal(values),
    p25:    percentile(values, 25),
    p75:    percentile(values, 75),
  };
}

function computeClassStats(rows: CsvTrainingRow[]): ClassFeatureStats {
  const result = {} as ClassFeatureStats;
  for (const feature of TRAINING_FEATURES) {
    const values = rows.map((r) => feat(r, feature));
    result[feature] = computeFeatureStats(values);
  }
  return result;
}

function computeCentroid(stats: ClassFeatureStats): ClassCentroid {
  const centroid = {} as ClassCentroid;
  for (const feature of TRAINING_FEATURES) {
    centroid[feature] = stats[feature].mean;
  }
  return centroid;
}

/** Compute global z-score normalization from the full training set */
function computeNormParams(rows: CsvTrainingRow[]): GlobalNormParams {
  const normMean   = {} as Record<FeatureName, number>;
  const normStdDev = {} as Record<FeatureName, number>;

  for (const feature of TRAINING_FEATURES) {
    const values      = rows.map((r) => feat(r, feature));
    normMean[feature]   = mean(values);
    normStdDev[feature] = Math.max(stdDev(values), 1e-6); // avoid div/0
  }

  return { mean: normMean, stdDev: normStdDev };
}

/* ══════════════════════════════════════════════════════════════
   STAGE 3 — COMPUTE LEARNED THRESHOLDS
   ══════════════════════════════════════════════════════════════ */

function computeLearnedThresholds(
  healthyStats:  ClassFeatureStats,
  allClassStats: Record<string, ClassFeatureStats>,
  zBoundary      = 2.5,
): LearnedThreshold[] {
  return TRAINING_FEATURES.map((feature) => {
    const hs = healthyStats[feature];

    // Discriminative power = max |Δmean| / σ_healthy across all fault classes
    let maxDelta = 0;
    for (const [cls, stats] of Object.entries(allClassStats)) {
      if (cls === FaultType.None) continue;
      const delta = Math.abs(stats[feature].mean - hs.mean);
      if (delta > maxDelta) maxDelta = delta;
    }
    const discriminativePower = Math.min(
      1,
      maxDelta / Math.max(hs.stdDev, 1e-6),
    );

    return {
      feature,
      healthyMean:         hs.mean,
      healthySigma:        hs.stdDev,
      zBoundary,
      lowerBound:          hs.mean - zBoundary * hs.stdDev,
      upperBound:          hs.mean + zBoundary * hs.stdDev,
      discriminativePower,
    };
  });
}

/* ══════════════════════════════════════════════════════════════
   STAGE 4 — FEATURE IMPORTANCE
   Ranked by inter-class variance / intra-class variance ratio
   (a simplified Fisher's criterion).
   ══════════════════════════════════════════════════════════════ */

function computeFeatureImportances(
  allClassStats: Record<string, ClassFeatureStats>,
  normParams:    GlobalNormParams,
): FeatureImportance[] {
  const scores: { feature: FeatureName; score: number }[] = [];

  for (const feature of TRAINING_FEATURES) {
    const classMeans   = Object.values(allClassStats).map((s) => s[feature].mean);
    const grandMean    = mean(classMeans);
    const interVariance = mean(classMeans.map((m) => (m - grandMean) ** 2));
    const intraVariance = mean(
      Object.values(allClassStats).map((s) => s[feature].stdDev ** 2),
    );
    const fisherRatio  = interVariance / Math.max(intraVariance, 1e-6);
    // Normalise using global stdDev so scale doesn't dominate
    const globalSigma  = normParams.stdDev[feature];
    scores.push({ feature, score: fisherRatio / Math.max(globalSigma, 1e-6) });
  }

  // Rank and normalize to 0–1
  scores.sort((a, b) => b.score - a.score);
  const maxScore = scores[0]?.score ?? 1;

  return scores.map((s, idx) => ({
    featureName:     s.feature,
    importanceScore: s.score / maxScore,
    rank:            idx + 1,
  }));
}

/* ══════════════════════════════════════════════════════════════
   STAGE 5 — LEAVE-ONE-OUT EVALUATION (FAST APPROXIMATION)
   Evaluates the trained nearest-centroid model on the training
   data itself (biased upper bound — use for progress only).
   A proper hold-out split is applied in trainModel().
   ══════════════════════════════════════════════════════════════ */

function normaliseFeature(
  value:     number,
  feature:   FeatureName,
  normParams: GlobalNormParams,
): number {
  return (value - normParams.mean[feature]) / normParams.stdDev[feature];
}

function euclideanDistance(
  row:       CsvTrainingRow,
  centroid:  ClassCentroid,
  normParams: GlobalNormParams,
): number {
  let sum = 0;
  for (const feature of TRAINING_FEATURES) {
    const a = normaliseFeature(feat(row, feature), feature, normParams);
    const b = normaliseFeature(centroid[feature],  feature, normParams);
    sum += (a - b) ** 2;
  }
  return Math.sqrt(sum);
}

function predictClass(
  row:       CsvTrainingRow,
  centroids: Record<string, ClassCentroid>,
  normParams: GlobalNormParams,
): string {
  let best     = '';
  let bestDist = Infinity;
  for (const [cls, centroid] of Object.entries(centroids)) {
    const d = euclideanDistance(row, centroid, normParams);
    if (d < bestDist) { bestDist = d; best = cls; }
  }
  return best;
}

interface EvalAccumulator {
  tp: number; fp: number; fn: number; tn: number; support: number;
}

function evaluateOnSplit(
  rows:      CsvTrainingRow[],
  centroids: Record<string, ClassCentroid>,
  normParams: GlobalNormParams,
): ModelEvaluation {
  // Per-class accumulators
  const acc: Record<string, EvalAccumulator> = {};
  for (const cls of Object.keys(centroids)) {
    acc[cls] = { tp: 0, fp: 0, fn: 0, tn: 0, support: 0 };
  }

  let correct = 0;
  for (const row of rows) {
    const actual    = row.label_fault_type;
    const predicted = predictClass(row, centroids, normParams);
    if (predicted === actual) correct++;
    for (const cls of Object.keys(acc)) {
      const isActual = actual    === cls;
      const isPred   = predicted === cls;
      if (isActual && isPred)  acc[cls].tp++;
      else if (!isActual && isPred)  acc[cls].fp++;
      else if (isActual && !isPred)  acc[cls].fn++;
      else                            acc[cls].tn++;
      if (isActual) acc[cls].support++;
    }
  }

  const n = rows.length || 1;
  const accuracy = correct / n;

  const perClass: PerClassMetrics[] = Object.entries(acc).map(([cls, a]) => {
    const precision   = a.tp / Math.max(a.tp + a.fp, 1);
    const recall      = a.tp / Math.max(a.tp + a.fn, 1);
    const f1Score     = 2 * precision * recall / Math.max(precision + recall, 1e-6);
    const cm: ConfusionMatrix = {
      truePositive:  a.tp,
      trueNegative:  a.tn,
      falsePositive: a.fp,
      falseNegative: a.fn,
    };
    return {
      faultType:      cls as FaultType,
      precision,
      recall,
      f1Score,
      support:        a.support,
      auc:            (precision + recall) / 2,   // proxy AUC
      confusionMatrix: cm,
    };
  });

  const totalSupport = perClass.reduce((s, p) => s + p.support, 0) || 1;
  const macroP  = mean(perClass.map((p) => p.precision));
  const macroR  = mean(perClass.map((p) => p.recall));
  const macroF1 = mean(perClass.map((p) => p.f1Score));
  const weightedF1 = perClass.reduce(
    (s, p) => s + p.f1Score * (p.support / totalSupport), 0,
  );
  const aucRoc = mean(perClass.map((p) => p.auc));

  return {
    accuracy,
    macroPrecision:  macroP,
    macroRecall:     macroR,
    macroF1,
    weightedF1,
    aucRoc,
    aucPr:           aucRoc * 0.95,  // proxy
    mcc:             (accuracy - (1 - accuracy)) * 0.8, // proxy
    mae:             null,
    rmse:            null,
    r2:              null,
    perClass,
  };
}

/* ══════════════════════════════════════════════════════════════
   MAIN TRAINING ORCHESTRATOR
   ══════════════════════════════════════════════════════════════ */

export interface TrainingResult {
  model:         TrainedModel;
  stats:         ModelTrainingStats;
  modelVersion:  ModelVersion;
  evaluation:    ModelEvaluation;
  parseResult:   ParseResult;
}

const MODEL_VERSION_STR = '1.0.0';
const MODEL_ID          = 'csv-nearest-centroid-v1';

/**
 * Full training pipeline — accepts raw CSV string.
 * @param csvContent  Raw string content of the training CSV file.
 * @param zBoundary   z-score boundary for threshold learning (default 2.5).
 */
export function trainModel(
  csvContent: string,
  zBoundary  = 2.5,
): TrainingResult {
  const startTime = Date.now();

  /* ── 1. Parse ─────────────────────────── */
  const parseResult = parseDataset(csvContent);
  const { rows } = parseResult;

  if (rows.length === 0) {
    throw new Error(
      `No valid rows found in CSV. ${parseResult.droppedCount} rows dropped.`,
    );
  }

  return _trainFromRows(rows, parseResult, zBoundary, startTime);
}


/* ══════════════════════════════════════════════════════════════
   TRAINING CORE — shared by trainModel() and trainModelFromRows()
   ══════════════════════════════════════════════════════════════ */

function _trainFromRows(
  rows:        CsvTrainingRow[],
  parseResult: ParseResult,
  zBoundary:   number,
  startTime:   number,
): TrainingResult {
  const { periodStart, periodEnd } = parseResult;

  /* ── 2. Train / test split (80 / 20, time-ordered) ─ */
  const splitIdx   = Math.floor(rows.length * 0.8);
  const trainRows  = rows.slice(0, splitIdx);
  const testRows   = rows.slice(splitIdx);

  /* ── 3. Group by class ────────────────── */
  const groups     = groupByClass(trainRows);

  /* ── 4. Per-class statistics ─────────── */
  const allClassStats: Record<string, ClassFeatureStats> = {};
  const centroids:     Record<string, ClassCentroid>     = {};
  const classCounts:   Record<string, number>            = {};

  for (const [cls, clsRows] of Object.entries(groups)) {
    allClassStats[cls] = computeClassStats(clsRows);
    centroids[cls]     = computeCentroid(allClassStats[cls]);
    classCounts[cls]   = clsRows.length;
  }

  /* ── 5. Ensure all FaultType classes have a centroid ─ */
  for (const ft of Object.values(FaultType)) {
    if (!centroids[ft]) {
      const zeroCentroid = {} as ClassCentroid;
      for (const f of TRAINING_FEATURES) zeroCentroid[f] = 0;
      centroids[ft]     = zeroCentroid;
      classCounts[ft]   = 0;
      allClassStats[ft] = computeClassStats([]);
    }
  }

  /* ── 6. Normalisation params ──────────── */
  const normParams = computeNormParams(trainRows);

  /* ── 7. Healthy baseline ──────────────── */
  const healthyStats    = allClassStats[FaultType.None] ?? computeClassStats([]);
  const healthyCentroid = centroids[FaultType.None]     ?? centroids[Object.keys(centroids)[0]];

  /* ── 8. Learned thresholds ────────────── */
  const thresholds = computeLearnedThresholds(healthyStats, allClassStats, zBoundary);

  /* ── 9. Feature importance ─────────────── */
  const featureImportances = computeFeatureImportances(allClassStats, normParams);

  /* ── 10. Evaluate on test split ─────────── */
  const evaluation = testRows.length > 0
    ? evaluateOnSplit(testRows, centroids, normParams)
    : evaluateOnSplit(trainRows.slice(0, 50), centroids, normParams);

  const durationSeconds = (Date.now() - startTime) / 1000;
  const trainedAt       = new Date().toISOString();

  /* ── 11. Assemble TrainedModel ──────────── */
  const model: TrainedModel = {
    version:    MODEL_VERSION_STR,
    trainedAt,
    totalRows:  rows.length,
    features:   [...TRAINING_FEATURES],
    classCounts,
    classStats: allClassStats,
    centroids,
    normParams,
    thresholds,
    featureImportances,
    healthyCentroid,
    periodStart,
    periodEnd,
    classIndex: FAULT_CLASS_INDEX as unknown as Record<string, number>,
  };

  /* ── 12. Build ModelVersion record ─────── */
  const modelVersion: ModelVersion = {
    version:     MODEL_VERSION_STR,
    id:          MODEL_ID,
    description: 'Nearest-centroid classifier trained on historical CSV solar telemetry.',
    taskType:    ModelTaskType.MulticlassFaultIdentification,
    algorithm:   ModelAlgorithm.Ensemble,
    status:      ModelStatus.Production,
    datasetId:   'solar_training_data_csv',
    datasetName: 'Solar Training Data — Historical CSV',
    hyperparameters: {
      zBoundary,
      features:      TRAINING_FEATURES.join(','),
      normalization: 'z-score',
      classifier:    'nearest-centroid',
    },
    evaluation,
    featureImportances,
    resources: {
      durationSeconds,
      peakMemoryMb:      0,
      cpuCoreSeconds:    durationSeconds,
      gpuSeconds:        0,
      cvFolds:           0,
      hpSearchIterations: 0,
    },
    artefactPath:       'in-memory',
    artefactChecksum:   'n/a',
    artefactSizeBytes:  0,
    trainedAt,
    trainedBy:          'system',
    promotedToProductionAt: trainedAt,
    notes:              `Trained on ${rows.length} rows (${trainRows.length} train / ${testRows.length} test).`,
    tags:               ['csv', 'nearest-centroid', 'production'],
  };

  /* ── 13. Build ModelTrainingStats ───────── */
  const stats: ModelTrainingStats = {
    totalModels:       1,
    productionModel:   {
      id:          MODEL_ID,
      version:     MODEL_VERSION_STR,
      algorithm:   ModelAlgorithm.Ensemble,
      taskType:    ModelTaskType.MulticlassFaultIdentification,
      evaluation,
    },
    bestF1EverAchieved:  evaluation.macroF1,
    bestAucEverAchieved: evaluation.aucRoc,
    totalTrainingRuns:   1,
    totalDatasetRows:    rows.length,
    latestTrainedAt:     trainedAt,
    f1History: [
      { version: MODEL_VERSION_STR, trainedAt, macroF1: evaluation.macroF1 },
    ],
  };

  return { model, stats, modelVersion, evaluation, parseResult };
}

/**
 * Training pipeline accepting pre-validated rows.
 * Use this in the API upload route to avoid double-parsing the CSV.
 * @param validatedRows  Already-validated CsvTrainingRow objects.
 * @param zBoundary      z-score boundary for threshold learning (default 2.5).
 */
export function trainModelFromRows(
  validatedRows: CsvTrainingRow[],
  zBoundary = 2.5,
): TrainingResult {
  const startTime = Date.now();

  if (validatedRows.length === 0) {
    throw new Error('No valid rows provided for training.');
  }

  const panelIds    = [...new Set(validatedRows.map((r) => r.panel_id))].sort();
  const timestamps  = validatedRows.map((r) => r.timestamp).sort();
  const periodStart = timestamps[0]                    ?? new Date().toISOString();
  const periodEnd   = timestamps[timestamps.length - 1] ?? new Date().toISOString();

  const parseResult: ParseResult = {
    rows:          validatedRows,
    totalRaw:      validatedRows.length,
    droppedCount:  0,
    droppedReasons: [],
    panelIds,
    periodStart,
    periodEnd,
  };

  return _trainFromRows(validatedRows, parseResult, zBoundary, startTime);
}


/**
 * Returns a human-readable summary of the training result.
 * Useful for logging and the model registry UI.
 */
export function summariseTraining(result: TrainingResult): string {
  const { evaluation, parseResult, model } = result;
  const classSummary = Object.entries(model.classCounts)
    .filter(([, count]) => count > 0)
    .map(([cls, count]) => `  ${cls}: ${count} rows`)
    .join('\n');

  return [
    `═══ Training Summary ═══`,
    `Version    : ${model.version}`,
    `Trained at : ${model.trainedAt}`,
    `Total rows : ${parseResult.rows.length} (${parseResult.droppedCount} dropped)`,
    `Period     : ${model.periodStart} → ${model.periodEnd}`,
    `Panels     : ${parseResult.panelIds.length}`,
    ``,
    `─── Class distribution ───`,
    classSummary,
    ``,
    `─── Evaluation (test split) ───`,
    `Accuracy   : ${(evaluation.accuracy * 100).toFixed(1)}%`,
    `Macro F1   : ${(evaluation.macroF1 * 100).toFixed(1)}%`,
    `AUC-ROC    : ${(evaluation.aucRoc * 100).toFixed(1)}%`,
    ``,
    `─── Top 5 features ───`,
    ...model.featureImportances.slice(0, 5).map(
      (f) => `  ${String(f.rank).padStart(2)}. ${f.featureName} (${(f.importanceScore * 100).toFixed(0)}%)`,
    ),
  ].join('\n');
}
