/**
 * lib/ai/faultPredictor.ts
 * ─────────────────────────────────────────────────────────────
 * Live fault prediction pipeline.
 *
 * Two-stage architecture:
 *
 *  Stage 1 — Fast Threshold Pre-check
 *    Runs checkThresholds() from patternMatcher.ts.
 *    O(F) where F = number of features (~18).
 *    If zero violations → return Healthy with high confidence
 *    without running the centroid distance computation.
 *
 *  Stage 2 — Deep Centroid Match
 *    Runs matchPattern() (full nearest-centroid classification).
 *    Called only when pre-check finds violations OR when
 *    forceDeep = true.
 *    Result is confidence-calibrated via confidenceScorer.ts.
 *
 * Returns a full PredictionResult (types/ai.ts) with:
 *  - calibrated confidence merged in
 *  - SHAP values attached
 *  - recommendation text
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot }  from '@/types/sensor';
import type { PredictionResult } from '@/types/ai';
import { FaultType, PanelStatus } from '@/types/panel';
import { FAULT_CLASS_INDEX, THRESHOLDS } from '@/lib/utils/constants';
import type { TrainedModel }   from '@/lib/ai/csvTrainer';
import {
  matchPattern,
  matchResultToPrediction,
  checkThresholds,
  type MatchResult,
  type ThresholdViolation,
} from '@/lib/ai/patternMatcher';
import {
  scoreConfidence,
  isHighConfidenceFault,
  type CalibratedConfidence,
  type ConfidenceWeights,
} from '@/lib/ai/confidenceScorer';

/* ══════════════════════════════════════════════════════════════
   PREDICTION CONTEXT
   Extended output from the predictor including intermediate
   stage results for the twin engine and UI overlays.
   ══════════════════════════════════════════════════════════════ */

export interface PredictionContext {
  /** Final prediction ready for storage / API response */
  prediction:         PredictionResult;
  /** Raw pattern match (available if deep path was used) */
  matchResult:        MatchResult | null;
  /** Calibrated confidence breakdown */
  confidence:         CalibratedConfidence;
  /** Threshold violations found in Stage 1 */
  violations:         ThresholdViolation[];
  /** Which inference path was used */
  path:               'fast_healthy' | 'fast_fault' | 'deep_match';
  /** Total prediction time in ms */
  totalMs:            number;
}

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

/* ══════════════════════════════════════════════════════════════
   FAST HEALTHY PREDICTION
   Built when Stage 1 finds zero threshold violations and the
   snapshot status is Online/Unknown.
   ══════════════════════════════════════════════════════════════ */

function buildFastHealthyPrediction(
  snapshot:     SensorSnapshot,
  modelId:      string,
  modelVersion: string,
): { prediction: PredictionResult; confidence: CalibratedConfidence } {
  const allFaults = Object.values(FaultType);
  const healthyP  = 0.82;
  const remainP   = (1 - healthyP) / Math.max(allFaults.length - 1, 1);

  const classProbabilities = allFaults.map((ft) => ({
    faultType:   ft,
    classIndex:  FAULT_CLASS_INDEX[ft] ?? 0,
    probability: ft === FaultType.None ? healthyP : remainP,
  }));

  const prediction: PredictionResult = {
    id:                      uuid(),
    panelId:                 snapshot.panelId,
    snapshotId:              snapshot.id,
    modelVersion,
    modelId,
    predictedAt:             new Date().toISOString(),
    isFaultPredicted:        false,
    binaryConfidence:        healthyP,
    predictedFaultType:      FaultType.None,
    topConfidence:           healthyP,
    classProbabilities,
    anomalyScore:            0.05,
    predictedPowerDcW:       snapshot.electrical.powerDcW,
    predictedPowerLower:     snapshot.electrical.powerDcW * 0.97,
    predictedPowerUpper:     snapshot.electrical.powerDcW * 1.03,
    shapValues:              null,
    topContributingFeatures: null,
    actualFaultType:         null,
    actualStatus:            null,
    wasCorrect:              null,
  };

  const confidence: CalibratedConfidence = {
    score:    0.88,
    rawScore: 0.82,
    signals:  { centroidDistance: 0.90, thresholdAgreement: 0.85, anomalyAlignment: 0.90 },
    band:     'high',
    shouldAlert:  false,
    isActionable: false,
    explanation:  'Panel is operating within normal parameters across all monitored features.',
  };

  return { prediction, confidence };
}

/* ══════════════════════════════════════════════════════════════
   MAIN PREDICTOR FUNCTION
   ══════════════════════════════════════════════════════════════ */

export interface PredictorConfig {
  modelId:        string;
  modelVersion:   string;
  /** Force the deep centroid path regardless of pre-check result */
  forceDeep:      boolean;
  /**
   * Min number of threshold violations to trigger the deep path.
   * Default: 1 (any violation → deep match).
   */
  violationGate:  number;
  weights:        ConfidenceWeights;
}

export const DEFAULT_PREDICTOR_CONFIG: PredictorConfig = {
  modelId:       'csv-nearest-centroid-v1',
  modelVersion:  '1.0.0',
  forceDeep:     false,
  violationGate: 1,
  weights:       {
    wCentroid:  0.45,
    wThreshold: 0.35,
    wAnomaly:   0.20,
    plattA:     4.0,
    plattB:    -1.8,
  },
};

/**
 * Predict the fault state of a panel from one SensorSnapshot.
 *
 * @param snapshot  Live snapshot from sensorEngine.getSnapshot()
 * @param model     Trained model from csvTrainer.trainModel()
 * @param config    Optional predictor configuration
 */
export function predict(
  snapshot: SensorSnapshot,
  model:    TrainedModel,
  config:   Partial<PredictorConfig> = {},
): PredictionContext {
  const t0  = Date.now();
  const cfg = { ...DEFAULT_PREDICTOR_CONFIG, ...config };

  /* ── Stage 1: Fast threshold pre-check ─────────── */
  const violations = checkThresholds(snapshot, model);
  const hasViolations = violations.length >= cfg.violationGate;

  /* ── Fast healthy path ─────────────────────────── */
  if (!hasViolations && !cfg.forceDeep && snapshot.status !== PanelStatus.Fault) {
    const { prediction, confidence } = buildFastHealthyPrediction(
      snapshot, cfg.modelId, cfg.modelVersion,
    );
    return {
      prediction,
      matchResult: null,
      confidence,
      violations,
      path:      'fast_healthy',
      totalMs:   Date.now() - t0,
    };
  }

  /* ── Stage 2: Deep centroid match ──────────────── */
  const matchResult   = matchPattern(snapshot, model);
  const calibrated    = scoreConfidence(matchResult, model, cfg.weights);

  // Merge calibrated confidence back into PredictionResult
  const basePrediction = matchResultToPrediction(
    matchResult, snapshot, cfg.modelId, cfg.modelVersion,
  );

  // Override binaryConfidence + topConfidence with calibrated value
  const prediction: PredictionResult = {
    ...basePrediction,
    binaryConfidence: calibrated.score,
    topConfidence:    matchResult.topConfidence,
    // Predicted power from performance ratio × rated power (best effort)
    predictedPowerDcW:   snapshot.electrical.powerDcW,
    predictedPowerLower: snapshot.electrical.powerDcW * (1 - matchResult.anomalyScore * 0.3),
    predictedPowerUpper: snapshot.electrical.powerDcW * (1 + 0.03),
  };

  const path = hasViolations ? 'fast_fault' : 'deep_match';

  return {
    prediction,
    matchResult,
    confidence:  calibrated,
    violations,
    path,
    totalMs:     Date.now() - t0,
  };
}

/* ══════════════════════════════════════════════════════════════
   BATCH PREDICTION
   ══════════════════════════════════════════════════════════════ */

export interface BatchPrediction {
  panelId:   string;
  context:   PredictionContext;
}

/**
 * Run predictions for multiple snapshots.
 * Snapshots are processed in insertion order — no parallelism
 * (all computation is synchronous).
 */
export function predictBatch(
  snapshots: SensorSnapshot[],
  model:     TrainedModel,
  config:    Partial<PredictorConfig> = {},
): BatchPrediction[] {
  return snapshots.map((snapshot) => ({
    panelId: snapshot.panelId,
    context: predict(snapshot, model, config),
  }));
}

/* ══════════════════════════════════════════════════════════════
   PREDICTION CACHE
   Thin LRU-style cache so API routes don't re-run the same
   prediction within the same poll interval.
   ══════════════════════════════════════════════════════════════ */

interface CacheEntry {
  snapshotId: string;
  context:    PredictionContext;
  cachedAt:   number;
}

const CACHE_TTL_MS = 3000; // re-use predictions within 3 seconds

class PredictionCache {
  private store = new Map<string, CacheEntry>();

  get(panelId: string, snapshotId: string): PredictionContext | null {
    const entry = this.store.get(panelId);
    if (!entry) return null;
    if (entry.snapshotId !== snapshotId) return null;
    if (Date.now() - entry.cachedAt > CACHE_TTL_MS) return null;
    return entry.context;
  }

  set(panelId: string, snapshotId: string, context: PredictionContext): void {
    this.store.set(panelId, { snapshotId, context, cachedAt: Date.now() });
  }

  invalidate(panelId: string): void {
    this.store.delete(panelId);
  }

  clear(): void {
    this.store.clear();
  }
}

export const predictionCache = new PredictionCache();

/**
 * Cached version of predict().
 * Returns a cached PredictionContext if the same snapshot has
 * already been processed within TTL, otherwise runs fresh.
 */
export function predictCached(
  snapshot: SensorSnapshot,
  model:    TrainedModel,
  config:   Partial<PredictorConfig> = {},
): PredictionContext {
  const cached = predictionCache.get(snapshot.panelId, snapshot.id);
  if (cached) return cached;
  const context = predict(snapshot, model, config);
  predictionCache.set(snapshot.panelId, snapshot.id, context);
  return context;
}
