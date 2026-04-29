/**
 * types/ai.ts
 * ─────────────────────────────────────────────────────────────
 * AI model types: training pipeline, model versioning, prediction
 * results, confidence scoring, and anomaly detection outputs.
 *
 * These types connect:
 *  - The CSV training pipeline (CsvTrainingRow in sensor.ts)
 *  - The model inference API (/api/ai/predict)
 *  - The frontend prediction overlay on panel cards
 *  - Model management / registry UI
 * ─────────────────────────────────────────────────────────────
 */

import type { FaultType, PanelStatus } from './panel';

/* ══════════════════════════════════════════════════════════════
   ENUMS
   ══════════════════════════════════════════════════════════════ */

/** Lifecycle state of a trained model version */
export enum ModelStatus {
  /** In active use for inference */
  Production  = 'production',
  /** Validated and ready to promote */
  Staging     = 'staging',
  /** Under evaluation — A/B shadow run */
  Shadow      = 'shadow',
  /** Being built — not yet available */
  Training    = 'training',
  /** Training failed */
  Failed      = 'failed',
  /** Superseded by newer version */
  Archived    = 'archived',
  /** Experimental / research only */
  Experimental = 'experimental',
}

/** Algorithm family used to train the model */
export enum ModelAlgorithm {
  RandomForest      = 'random_forest',
  GradientBoosting  = 'gradient_boosting',
  XGBoost           = 'xgboost',
  LightGBM          = 'lightgbm',
  NeuralNet         = 'neural_net',
  LSTM              = 'lstm',
  IsolationForest   = 'isolation_forest',   // anomaly detection
  AutoEncoder       = 'autoencoder',        // unsupervised anomaly
  SVM               = 'svm',
  LogisticRegression = 'logistic_regression',
  Ensemble          = 'ensemble',
}

/** Task type the model is trained for */
export enum ModelTaskType {
  /** Binary: is this panel faulty right now? */
  BinaryFaultClassification  = 'binary_fault_classification',
  /** Multi-class: which FaultType is most likely? */
  MulticlassFaultIdentification = 'multiclass_fault_identification',
  /** Regression: predict output power given irradiance + temp */
  OutputPowerRegression      = 'output_power_regression',
  /** Regression: how many kWh will this panel produce today? */
  EnergyForecast             = 'energy_forecast',
  /** Anomaly score — no labels required */
  AnomalyDetection           = 'anomaly_detection',
  /** Predict days until next fault event */
  RemainingUsefulLife        = 'remaining_useful_life',
}

/** Source of ground-truth labels in the training set */
export enum LabelSource {
  /** Human operator manually classified each fault */
  HumanAnnotated   = 'human_annotated',
  /** Automatically assigned from sensor thresholds */
  ThresholdRules   = 'threshold_rules',
  /** Produced by a higher-accuracy model (knowledge distillation) */
  ModelGenerated   = 'model_generated',
  /** Mixed human + rule-based */
  Hybrid           = 'hybrid',
}

/* ══════════════════════════════════════════════════════════════
   TRAINING DATASET METADATA
   Describes the CSV file(s) used to train a model version.
   ══════════════════════════════════════════════════════════════ */

export interface DatasetSplit {
  /** Number of rows in this split */
  rowCount: number;
  /** Fraction of total dataset */
  fraction: number;
  /** ISO 8601 start of time window covered */
  periodStart: string;
  /** ISO 8601 end of time window covered */
  periodEnd: string;
  /** Panel IDs in this split (empty = all panels) */
  panelIds: string[];
}

/** Class distribution within a dataset split */
export interface ClassDistribution {
  /** Fault type label */
  faultType: FaultType;
  /** Row count for this class */
  count: number;
  /** Fraction of total rows in the split */
  fraction: number;
}

export interface TrainingDataset {
  id: string;
  /** Human name e.g. "Q2-2024 Full Farm" */
  name: string;
  /** CSV file path or object-store URI */
  sourcePath: string;
  /** SHA-256 hash of the CSV for reproducibility */
  checksumSha256: string;
  /** Total row count across all splits */
  totalRows: number;
  /** Number of distinct panels represented */
  panelCount: number;
  /** ISO 8601 earliest timestamp in the dataset */
  periodStart: string;
  /** ISO 8601 latest timestamp in the dataset */
  periodEnd: string;
  /** Feature columns used (subset of CsvTrainingRow keys) */
  featureColumns: string[];
  /** Target column name(s) */
  targetColumns: string[];
  labelSource: LabelSource;
  /** Train / validation / test splits */
  splits: { train: DatasetSplit; validation: DatasetSplit; test: DatasetSplit };
  /** Per-class distribution in the training split */
  classDistribution: ClassDistribution[];
  createdAt: string;
  createdBy: string;
}

/* ══════════════════════════════════════════════════════════════
   MODEL EVALUATION METRICS
   ══════════════════════════════════════════════════════════════ */

/** Confusion matrix for binary or per-class evaluation */
export interface ConfusionMatrix {
  truePositive: number;
  trueNegative: number;
  falsePositive: number;
  falseNegative: number;
}

/** Per-class precision / recall / F1 */
export interface PerClassMetrics {
  faultType: FaultType;
  precision: number;  // 0–1
  recall: number;     // 0–1
  f1Score: number;    // 0–1
  support: number;    // row count
  auc: number;        // 0–1
  confusionMatrix: ConfusionMatrix;
}

/** Top-level model evaluation results on the test split */
export interface ModelEvaluation {
  /** Accuracy across all classes */
  accuracy: number;
  /** Macro-averaged precision */
  macroPrecision: number;
  /** Macro-averaged recall */
  macroRecall: number;
  /** Macro-averaged F1 */
  macroF1: number;
  /** Weighted F1 (accounts for class imbalance) */
  weightedF1: number;
  /** Binary AUC-ROC (fault vs. healthy) */
  aucRoc: number;
  /** Binary AUC-PR (precision-recall curve area) */
  aucPr: number;
  /** Matthews Correlation Coefficient */
  mcc: number;
  /** Mean Absolute Error (for regression tasks, null otherwise) */
  mae: number | null;
  /** Root Mean Squared Error (for regression tasks, null otherwise) */
  rmse: number | null;
  /** Coefficient of determination R² */
  r2: number | null;
  /** Per-class breakdown */
  perClass: PerClassMetrics[];
}

/* ══════════════════════════════════════════════════════════════
   MODEL TRAINING RUN / VERSION
   ══════════════════════════════════════════════════════════════ */

/** Hyperparameter map — algorithm-specific */
export type HyperParameters = Record<string, string | number | boolean | string[]>;

/** Feature importance score from the trained model */
export interface FeatureImportance {
  featureName: string;
  /** Importance score (algorithm-dependent scale, normalised 0–1) */
  importanceScore: number;
  /** Rank within all features (1 = most important) */
  rank: number;
}

/** Resource usage during training */
export interface TrainingResources {
  /** Wall-clock time in seconds */
  durationSeconds: number;
  /** Peak memory usage in MB */
  peakMemoryMb: number;
  /** CPU core-seconds consumed */
  cpuCoreSeconds: number;
  /** GPU seconds consumed (0 if CPU-only) */
  gpuSeconds: number;
  /** Number of cross-validation folds */
  cvFolds: number;
  /** Hyperparameter search iterations performed */
  hpSearchIterations: number;
}

/** Complete model version record */
export interface ModelVersion {
  /** Semantic version string e.g. "2.4.1" */
  version: string;
  /** Unique stable ID (UUID) */
  id: string;
  /** Human description */
  description: string;
  taskType: ModelTaskType;
  algorithm: ModelAlgorithm;
  status: ModelStatus;

  /** Dataset used to train */
  datasetId: string;
  datasetName: string;

  /** Hyperparameters used */
  hyperparameters: HyperParameters;

  /** Evaluation results on test split */
  evaluation: ModelEvaluation;

  /** Feature importance scores */
  featureImportances: FeatureImportance[];

  /** Training resource usage */
  resources: TrainingResources;

  /** File path / URI to serialised model artefact */
  artefactPath: string;
  /** SHA-256 of artefact for integrity check */
  artefactChecksum: string;
  /** Model file size in bytes */
  artefactSizeBytes: number;

  /** ISO 8601 */
  trainedAt: string;
  trainedBy: string;
  promotedToProductionAt: string | null;

  /** Notes from the ML engineer */
  notes: string;

  /** Tags for filtering in model registry */
  tags: string[];
}

/** Aggregated training statistics shown in the UI model registry */
export interface ModelTrainingStats {
  totalModels: number;
  productionModel: Pick<ModelVersion, 'id' | 'version' | 'algorithm' | 'taskType' | 'evaluation'> | null;
  bestF1EverAchieved: number;
  bestAucEverAchieved: number;
  totalTrainingRuns: number;
  totalDatasetRows: number;
  latestTrainedAt: string | null;
  /** History of production model F1 score over versions */
  f1History: Array<{ version: string; trainedAt: string; macroF1: number }>;
}

/* ══════════════════════════════════════════════════════════════
   PREDICTION RESULT
   Returned by the inference API for a single panel snapshot.
   ══════════════════════════════════════════════════════════════ */

/** Probability score for each fault class */
export interface FaultClassProbability {
  faultType: FaultType;
  /** Class index matching label_fault_class_index in CSV */
  classIndex: number;
  /** Probability (0–1) */
  probability: number;
}

/** Single prediction result from the inference API */
export interface PredictionResult {
  /** Unique prediction ID (UUID) */
  id: string;
  panelId: string;
  /** ID of the snapshot used as input */
  snapshotId: string;
  /** Model version that produced this prediction */
  modelVersion: string;
  modelId: string;
  /** ISO 8601 */
  predictedAt: string;

  /* ── Binary fault prediction ─────────────── */
  /** True if model predicts a fault is present */
  isFaultPredicted: boolean;
  /** Confidence in the binary prediction (0–1) */
  binaryConfidence: number;

  /* ── Multiclass fault identification ─────── */
  /** Most likely fault type */
  predictedFaultType: FaultType;
  /** Confidence in the top-1 prediction */
  topConfidence: number;
  /** Full probability distribution over all fault classes */
  classProbabilities: FaultClassProbability[];

  /* ── Anomaly score (if anomaly model used) ── */
  /** Anomaly score (0 = normal, 1 = extreme outlier) */
  anomalyScore: number | null;

  /* ── Power / energy regression outputs ─────── */
  /** Predicted DC power output (W) — null for classification-only models */
  predictedPowerDcW: number | null;
  /** 90% prediction interval lower bound */
  predictedPowerLower: number | null;
  /** 90% prediction interval upper bound */
  predictedPowerUpper: number | null;

  /* ── Explainability ─────────────────────── */
  /** SHAP values per feature (feature name → SHAP value) */
  shapValues: Record<string, number> | null;
  /** Top features that drove this specific prediction */
  topContributingFeatures: Array<{ feature: string; contribution: number; direction: 'up' | 'down' }> | null;

  /* ── Ground truth (populated after validation) */
  actualFaultType: FaultType | null;
  actualStatus: PanelStatus | null;
  /** True if prediction matched actual at validation time */
  wasCorrect: boolean | null;
}

/* ══════════════════════════════════════════════════════════════
   ANOMALY DETECTION OUTPUT
   ══════════════════════════════════════════════════════════════ */

export interface AnomalyEvent {
  id: string;
  panelId: string;
  snapshotId: string;
  modelVersion: string;
  /** ISO 8601 */
  detectedAt: string;
  /** Normalised score 0–1 (1 = most anomalous) */
  anomalyScore: number;
  /** Threshold at the time of detection */
  threshold: number;
  /** Feature values that most contributed to the anomaly */
  anomalousFeatures: Array<{
    feature: string;
    value: number;
    expectedRange: [number, number];
    zScore: number;
  }>;
  /** Whether this was confirmed as a real issue by an operator */
  confirmed: boolean | null;
  confirmedFaultType: FaultType | null;
}
