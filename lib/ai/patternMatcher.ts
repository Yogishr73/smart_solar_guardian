/**
 * lib/ai/patternMatcher.ts
 * ─────────────────────────────────────────────────────────────
 * Real-time pattern classification using a pre-trained model.
 *
 * Consumes the TrainedModel produced by csvTrainer.ts and
 * projects a live SensorSnapshot into the trained feature space
 * to:
 *   1. Compute per-class similarity scores (inverse distances)
 *   2. Build a full probability distribution over all FaultTypes
 *   3. Identify the top predicted fault type
 *   4. Generate a confidence score (0–1)
 *   5. Compute an anomaly score against the healthy baseline
 *   6. Identify which features drove the prediction (SHAP-style)
 *   7. Return an actionable recommendation
 *
 * This module is pure, side-effect-free, and synchronous —
 * safe to call in React components, API routes, and edge
 * functions.
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot } from '@/types/sensor';
import type {
  PredictionResult,
  FaultClassProbability,
} from '@/types/ai';
import { FaultType, PanelStatus } from '@/types/panel';
import { FAULT_CLASS_INDEX } from '@/lib/utils/constants';
import type {
  TrainedModel,
  FeatureName,
  ClassCentroid,
} from './csvTrainer';
import { TRAINING_FEATURES } from './csvTrainer';

/* ══════════════════════════════════════════════════════════════
   FEATURE EXTRACTION
   Projects a SensorSnapshot into the flat feature vector
   expected by the trained model.
   ══════════════════════════════════════════════════════════════ */

type FeatureVector = Record<FeatureName, number>;

/**
 * Extract the numeric features from a live SensorSnapshot.
 * Maps nested snapshot fields onto the flat CSV feature names.
 */
export function extractFeatures(snapshot: SensorSnapshot): FeatureVector {
  return {
    voltage_dc_v:               snapshot.electrical.voltageDcV,
    current_dc_a:               snapshot.electrical.currentDcA,
    power_dc_w:                 snapshot.electrical.powerDcW,
    fill_factor:                snapshot.electrical.fillFactor,
    insulation_resistance_mohm: snapshot.electrical.insulationResistanceMOhm,
    cell_temp_c:                snapshot.thermal.cellTempC,
    ambient_temp_c:             snapshot.thermal.ambientTempC,
    backsheet_temp_c:           snapshot.thermal.backsheetTempC,
    hotspot_temp_c:             snapshot.thermal.hotspotTempC ?? snapshot.thermal.cellTempC,
    ghi_wm2:                    snapshot.irradiance.ghiWm2,
    poa_wm2:                    snapshot.irradiance.poaWm2,
    cloud_cover_index:          snapshot.irradiance.cloudCoverIndex,
    humidity_pct:               snapshot.irradiance.humidityPct,
    performance_ratio:          snapshot.performance.performanceRatio,
    efficiency_actual:          snapshot.performance.efficiencyActual,
    degradation_pct:            snapshot.performance.degradationPct,
    specific_yield_wh_wp:       snapshot.performance.specificYieldWhWp,
    energy_interval_wh:         snapshot.performance.energyIntervalWh,
  };
}

/* ══════════════════════════════════════════════════════════════
   NORMALISATION
   ══════════════════════════════════════════════════════════════ */

function normalise(
  value:     number,
  feature:   FeatureName,
  model:     TrainedModel,
): number {
  const mu  = model.normParams.mean[feature]   ?? 0;
  const sig = model.normParams.stdDev[feature] ?? 1;
  return (value - mu) / Math.max(sig, 1e-6);
}

function normalisedVector(
  featureVec: FeatureVector,
  model:      TrainedModel,
): Record<FeatureName, number> {
  const result = {} as Record<FeatureName, number>;
  for (const f of TRAINING_FEATURES) {
    result[f] = normalise(featureVec[f], f, model);
  }
  return result;
}

function normalisedCentroid(
  centroid: ClassCentroid,
  model:    TrainedModel,
): Record<FeatureName, number> {
  const result = {} as Record<FeatureName, number>;
  for (const f of TRAINING_FEATURES) {
    result[f] = normalise(centroid[f], f, model);
  }
  return result;
}

/* ══════════════════════════════════════════════════════════════
   DISTANCE & SIMILARITY
   ══════════════════════════════════════════════════════════════ */

/** Euclidean distance in normalised feature space */
function euclideanDist(
  normVec:      Record<FeatureName, number>,
  normCentroid: Record<FeatureName, number>,
): number {
  let sum = 0;
  for (const f of TRAINING_FEATURES) {
    sum += (normVec[f] - normCentroid[f]) ** 2;
  }
  return Math.sqrt(sum);
}

/**
 * Convert distance to similarity score (0–1).
 * Uses inverse-distance weighting with a softmax-like normalisation.
 * Closer = higher score.
 */
function distanceToSimilarity(dist: number): number {
  // Gaussian kernel: exp(-d² / 2σ²) with σ=1 in normalised space
  return Math.exp(-(dist ** 2) / 2);
}

/* ══════════════════════════════════════════════════════════════
   ANOMALY SCORE
   Distance from the healthy centroid, normalised to 0–1.
   ══════════════════════════════════════════════════════════════ */

function computeAnomalyScore(
  normVec:  Record<FeatureName, number>,
  model:    TrainedModel,
): number {
  const healthyCentroid = model.healthyCentroid;
  const normHealthy     = normalisedCentroid(healthyCentroid, model);
  const dist            = euclideanDist(normVec, normHealthy);
  // Sigmoid transform: dist=0 → score=0, dist=3 → score≈0.95
  const score = 1 / (1 + Math.exp(-(dist - 1.5)));
  return Math.min(1, Math.max(0, score));
}

/* ══════════════════════════════════════════════════════════════
   FEATURE CONTRIBUTION (SHAP-STYLE)
   Per-feature contribution = (z_score deviation from healthy)
   weighted by the learned discriminative power.
   ══════════════════════════════════════════════════════════════ */

export interface FeatureContribution {
  feature:      FeatureName;
  value:        number;        // raw sensor value
  zScore:       number;        // deviation from healthy mean in σ units
  contribution: number;        // signed importance-weighted contribution
  direction:    'up' | 'down'; // pushed prediction toward fault or away
  inBounds:     boolean;       // true if within learned threshold bounds
}

function computeFeatureContributions(
  featureVec: FeatureVector,
  model:      TrainedModel,
): FeatureContribution[] {
  return model.thresholds.map((threshold) => {
    const feature = threshold.feature;
    const value   = featureVec[feature];
    const zScore  = (value - threshold.healthyMean) / Math.max(threshold.healthySigma, 1e-6);

    // Contribution = z-score × discriminative power (signed)
    const contribution = zScore * threshold.discriminativePower;
    const direction: 'up' | 'down' = contribution >= 0 ? 'up' : 'down';
    const inBounds = value >= threshold.lowerBound && value <= threshold.upperBound;

    return { feature, value, zScore, contribution, direction, inBounds };
  });
}

/* ══════════════════════════════════════════════════════════════
   PROBABILITY DISTRIBUTION
   Softmax over similarity scores for all classes.
   ══════════════════════════════════════════════════════════════ */

function softmax(scores: number[]): number[] {
  const maxScore = Math.max(...scores);
  const exps     = scores.map((s) => Math.exp(s - maxScore));
  const sum      = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

function buildProbabilityDistribution(
  normVec:     Record<FeatureName, number>,
  model:       TrainedModel,
): FaultClassProbability[] {
  const faultTypes   = Object.values(FaultType);
  const similarities: number[] = [];

  for (const ft of faultTypes) {
    const centroid = model.centroids[ft];
    if (!centroid) {
      similarities.push(0);
      continue;
    }
    const normC = normalisedCentroid(centroid, model);
    const dist  = euclideanDist(normVec, normC);
    similarities.push(distanceToSimilarity(dist));
  }

  const probs = softmax(similarities);

  return faultTypes.map((ft, i) => ({
    faultType:   ft,
    classIndex:  FAULT_CLASS_INDEX[ft] ?? i,
    probability: probs[i],
  }));
}

/* ══════════════════════════════════════════════════════════════
   RECOMMENDATION ENGINE
   Rule-based recommendation text based on predicted fault type
   and the top contributing features.
   ══════════════════════════════════════════════════════════════ */

const FAULT_RECOMMENDATIONS: Record<FaultType, string> = {
  [FaultType.None]:
    'Panel operating within normal parameters. Continue routine monitoring.',
  [FaultType.Soiling]:
    'Schedule surface cleaning. Estimated yield recovery: 5–20% after cleaning. Check cleaning schedule compliance.',
  [FaultType.Shading]:
    'Identify and remove shading source (vegetation, equipment, bird nests). Consider bypass diode upgrade if shading is permanent.',
  [FaultType.MicroCrack]:
    'Arrange thermal imaging inspection within 48 hours. Evaluate for panel replacement — micro-cracks typically worsen over time.',
  [FaultType.HotSpot]:
    'Immediate inspection required. Isolate panel if hotspot temperature > 65 °C. Check for cell mismatch, soiling concentration, or bypass diode failure.',
  [FaultType.PIDEffect]:
    'Increase system voltage above 650 V DC to reverse early-stage PID. Monitor insulation resistance weekly. Consider PID recovery unit.',
  [FaultType.BypassDiode]:
    'Schedule electrical inspection. Replace failed bypass diode. Verify junction box sealing after repair.',
  [FaultType.StringOpen]:
    'Check MC4 connector integrity and string wiring continuity. Storm or animal damage likely. Physical inspection required within 24 hours.',
  [FaultType.StringShort]:
    'URGENT: Isolate affected string immediately. Short circuits cause fire risk. Call qualified electrician.',
  [FaultType.Delamination]:
    'Panel delamination is progressive. Schedule replacement within 1–2 months. Check adjacent panels for moisture ingress signs.',
  [FaultType.SnailTrail]:
    'Snail trail discolouration causes gradual power loss (~2–4%). Monitor quarterly. Consider manufacturer warranty claim if module is < 5 years old.',
  [FaultType.InverterFault]:
    'Check inverter display for error code. Verify cooling fan operation and ambient temperature. Contact inverter manufacturer if error persists.',
  [FaultType.WeatherEvent]:
    'Post-storm inspection protocol: check for visible physical damage, hail impacts, and loose connections before re-energising.',
  [FaultType.Unknown]:
    'Unknown fault pattern detected. Perform full diagnostic inspection: electrical IV curve, thermal imaging, and visual check.',
};

/* ══════════════════════════════════════════════════════════════
   MATCH RESULT
   ══════════════════════════════════════════════════════════════ */

export interface MatchResult {
  /** Predicted fault type (top-1) */
  predictedFaultType: FaultType;
  /** Confidence in top-1 prediction (0–1) */
  topConfidence: number;
  /** Binary fault flag */
  isFaultPredicted: boolean;
  /** Confidence in binary fault/healthy classification */
  binaryConfidence: number;
  /** Full probability distribution over all fault classes */
  classProbabilities: FaultClassProbability[];
  /** Anomaly score vs. healthy baseline (0–1) */
  anomalyScore: number;
  /** Ranked feature contributions (most impactful first) */
  contributions: FeatureContribution[];
  /** Top-5 contributing features in PredictionResult.topContributingFeatures format */
  topContributions: Array<{ feature: string; contribution: number; direction: 'up' | 'down' }>;
  /** SHAP-equivalent: feature → signed contribution value */
  shapValues: Record<string, number>;
  /** Actionable recommendation text */
  recommendation: string;
  /** Raw normalised feature vector (for debugging) */
  normalisedVector: Record<FeatureName, number>;
  /** ms taken to compute this prediction */
  computeMs: number;
}

/* ══════════════════════════════════════════════════════════════
   MAIN ENTRY POINT
   ══════════════════════════════════════════════════════════════ */

/**
 * Classify a live SensorSnapshot using a pre-trained model.
 *
 * @param snapshot  Live sensor reading from /api/sensors/[id]
 * @param model     TrainedModel from csvTrainer.trainModel()
 * @returns         Full MatchResult with prediction, probabilities,
 *                  anomaly score, contributions, and recommendation.
 */
export function matchPattern(
  snapshot: SensorSnapshot,
  model:    TrainedModel,
): MatchResult {
  const t0 = Date.now();

  /* ── Extract & normalise features ────── */
  const featureVec  = extractFeatures(snapshot);
  const normVec     = normalisedVector(featureVec, model);

  /* ── Build probability distribution ──── */
  const classProbabilities = buildProbabilityDistribution(normVec, model);

  /* ── Top-1 prediction ─────────────────── */
  const sorted          = [...classProbabilities].sort((a, b) => b.probability - a.probability);
  const top             = sorted[0];
  const predictedFault  = top?.faultType ?? FaultType.Unknown;
  const topConfidence   = top?.probability ?? 0;

  /* ── Binary: fault vs healthy ─────────── */
  const healthyProb     = classProbabilities.find((p) => p.faultType === FaultType.None)?.probability ?? 0;
  const faultProb       = 1 - healthyProb;
  const isFaultPredicted = predictedFault !== FaultType.None;
  const binaryConfidence = isFaultPredicted ? faultProb : healthyProb;

  /* ── Anomaly score ────────────────────── */
  const anomalyScore = computeAnomalyScore(normVec, model);

  /* ── Feature contributions ────────────── */
  const contributions = computeFeatureContributions(featureVec, model)
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  const topContributions = contributions.slice(0, 5).map((c) => ({
    feature:      c.feature,
    contribution: c.contribution,
    direction:    c.direction,
  }));

  const shapValues: Record<string, number> = {};
  for (const c of contributions) {
    shapValues[c.feature] = c.contribution;
  }

  /* ── Recommendation ───────────────────── */
  const recommendation = FAULT_RECOMMENDATIONS[predictedFault]
    ?? FAULT_RECOMMENDATIONS[FaultType.Unknown];

  return {
    predictedFaultType: predictedFault,
    topConfidence,
    isFaultPredicted,
    binaryConfidence,
    classProbabilities,
    anomalyScore,
    contributions,
    topContributions,
    shapValues,
    recommendation,
    normalisedVector: normVec,
    computeMs: Date.now() - t0,
  };
}

/**
 * Convert a MatchResult into a full PredictionResult ready for
 * storage / API response.
 */
export function matchResultToPrediction(
  result:     MatchResult,
  snapshot:   SensorSnapshot,
  modelId     = 'csv-nearest-centroid-v1',
  modelVersion = '1.0.0',
): PredictionResult {
  return {
    id:                  crypto.randomUUID(),
    panelId:             snapshot.panelId,
    snapshotId:          snapshot.id,
    modelVersion,
    modelId,
    predictedAt:         new Date().toISOString(),
    isFaultPredicted:    result.isFaultPredicted,
    binaryConfidence:    result.binaryConfidence,
    predictedFaultType:  result.predictedFaultType,
    topConfidence:       result.topConfidence,
    classProbabilities:  result.classProbabilities,
    anomalyScore:        result.anomalyScore,
    predictedPowerDcW:   null,   // regression model not implemented yet
    predictedPowerLower: null,
    predictedPowerUpper: null,
    shapValues:          result.shapValues,
    topContributingFeatures: result.topContributions,
    actualFaultType:     null,   // populated after ground-truth validation
    actualStatus:        null,
    wasCorrect:          null,
  };
}

/* ══════════════════════════════════════════════════════════════
   BATCH CLASSIFICATION
   ══════════════════════════════════════════════════════════════ */

export interface BatchMatchResult {
  panelId:   string;
  snapshotId: string;
  result:    MatchResult;
}

/**
 * Classify a batch of snapshots in a single call.
 * Results are returned in the same order as the input array.
 */
export function matchPatternBatch(
  snapshots: SensorSnapshot[],
  model:     TrainedModel,
): BatchMatchResult[] {
  return snapshots.map((snapshot) => ({
    panelId:    snapshot.panelId,
    snapshotId: snapshot.id,
    result:     matchPattern(snapshot, model),
  }));
}

/* ══════════════════════════════════════════════════════════════
   THRESHOLD ANOMALY CHECKER
   Lightweight alternative to full pattern matching — checks
   whether a snapshot violates any learned threshold without
   running the full distance computation.
   ══════════════════════════════════════════════════════════════ */

export interface ThresholdViolation {
  feature:     FeatureName;
  value:       number;
  lowerBound:  number;
  upperBound:  number;
  zScore:      number;
  severity:    'warning' | 'critical';
}

/**
 * Fast threshold-based anomaly check.
 * Returns all feature violations without computing full probabilities.
 * Use for lightweight polling / real-time alerting.
 */
export function checkThresholds(
  snapshot: SensorSnapshot,
  model:    TrainedModel,
  criticalZ = 3.5,
): ThresholdViolation[] {
  const featureVec   = extractFeatures(snapshot);
  const violations:  ThresholdViolation[] = [];

  for (const threshold of model.thresholds) {
    const value  = featureVec[threshold.feature];
    const zScore = (value - threshold.healthyMean) / Math.max(threshold.healthySigma, 1e-6);

    if (value < threshold.lowerBound || value > threshold.upperBound) {
      const severity: 'warning' | 'critical' =
        Math.abs(zScore) >= criticalZ ? 'critical' : 'warning';
      violations.push({
        feature:    threshold.feature,
        value,
        lowerBound: threshold.lowerBound,
        upperBound: threshold.upperBound,
        zScore,
        severity,
      });
    }
  }

  // Sort by absolute z-score descending
  return violations.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
}

/* ══════════════════════════════════════════════════════════════
   NEAREST NEIGHBOURS DEBUG
   Returns the top-K similar training-class centroids with
   their distances — useful for explainability UI panels.
   ══════════════════════════════════════════════════════════════ */

export interface NearestCentroid {
  faultType:  FaultType;
  distance:   number;
  similarity: number;
  rowCount:   number;
}

/**
 * Return the K nearest class centroids to a snapshot's
 * feature vector. Useful for "why this prediction?" UI.
 */
export function nearestCentroids(
  snapshot: SensorSnapshot,
  model:    TrainedModel,
  k        = 3,
): NearestCentroid[] {
  const featureVec = extractFeatures(snapshot);
  const normVec    = normalisedVector(featureVec, model);

  const results: NearestCentroid[] = Object.entries(model.centroids)
    .map(([cls, centroid]) => {
      const normC = normalisedCentroid(centroid, model);
      const dist  = euclideanDist(normVec, normC);
      return {
        faultType:  cls as FaultType,
        distance:   dist,
        similarity: distanceToSimilarity(dist),
        rowCount:   model.classCounts[cls] ?? 0,
      };
    })
    .sort((a, b) => a.distance - b.distance);

  return results.slice(0, k);
}
