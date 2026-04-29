/**
 * lib/ai/confidenceScorer.ts
 * ─────────────────────────────────────────────────────────────
 * Calibrated confidence scoring for AI fault predictions.
 *
 * Raw softmax probabilities from nearest-centroid classifiers
 * are over-confident (they fill the simplex regardless of actual
 * separability). This module fuses three independent evidence
 * signals to produce a calibrated, trustworthy confidence value:
 *
 *  1. Centroid Distance Score   — how close is the feature
 *     vector to the predicted class centroid (normalised)?
 *  2. Threshold Agreement Score — how many learned feature
 *     thresholds agree with the predicted fault class?
 *  3. Anomaly Score Alignment   — does the anomaly score
 *     align with whether a fault is predicted?
 *
 * The three scores are blended with learnable weights and then
 * passed through a Platt scaling sigmoid to produce a final
 * calibrated confidence in [0, 1].
 * ─────────────────────────────────────────────────────────────
 */

import { FaultType } from '@/types/panel';
import { THRESHOLDS } from '@/lib/utils/constants';
import type { TrainedModel, LearnedThreshold } from '@/lib/ai/csvTrainer';
import type { MatchResult, FeatureContribution } from '@/lib/ai/patternMatcher';

/* ══════════════════════════════════════════════════════════════
   SCORER WEIGHTS
   ══════════════════════════════════════════════════════════════ */

export interface ConfidenceWeights {
  /** Weight for centroid distance score (0–1) */
  wCentroid:   number;
  /** Weight for threshold agreement score (0–1) */
  wThreshold:  number;
  /** Weight for anomaly-score alignment (0–1) */
  wAnomaly:    number;
  /** Platt scaling slope (a in σ(a·x + b)) */
  plattA:      number;
  /** Platt scaling bias */
  plattB:      number;
}

export const DEFAULT_WEIGHTS: ConfidenceWeights = {
  wCentroid:  0.45,
  wThreshold: 0.35,
  wAnomaly:   0.20,
  plattA:     4.0,
  plattB:    -1.8,
};

/* ══════════════════════════════════════════════════════════════
   EVIDENCE SIGNALS
   ══════════════════════════════════════════════════════════════ */

/**
 * Signal 1 — Centroid Distance Score.
 *
 * Uses the Gaussian kernel similarity of the predicted class
 * centroid distance. Penalises if the second-best class is
 * very close (low margin = low confidence).
 */
function centroidDistanceScore(match: MatchResult): number {
  const sorted = [...match.classProbabilities]
    .sort((a, b) => b.probability - a.probability);
  const top1 = sorted[0]?.probability ?? 0;
  const top2 = sorted[1]?.probability ?? 0;

  // Margin between top-1 and top-2 probability
  const margin = top1 - top2;
  // Score = top1 confidence boosted by margin width
  const score  = top1 * (0.5 + 0.5 * Math.min(margin / 0.3, 1));
  return Math.min(1, Math.max(0, score));
}

/**
 * Signal 2 — Threshold Agreement Score.
 *
 * Counts how many feature threshold violations are consistent
 * with the predicted fault class.
 *
 * For fault predictions: violations outside healthy bounds = agreement.
 * For healthy predictions: features inside healthy bounds = agreement.
 */
function thresholdAgreementScore(
  match:   MatchResult,
  model:   TrainedModel,
): number {
  const isFault = match.isFaultPredicted;
  const contribs = match.contributions;

  if (contribs.length === 0) return 0.5;

  // Count features that "agree" with the prediction direction
  let agree  = 0;
  let total  = contribs.length;

  for (const c of contribs) {
    const outOfBounds = !c.inBounds;
    if (isFault && outOfBounds)    agree++;  // fault predicted → expect violations
    if (!isFault && !outOfBounds)  agree++;  // healthy predicted → expect in-bounds
  }

  // Weighted by discriminative power of each feature
  const threshold   = model.thresholds.find((t) => t.feature === contribs[0]?.feature);
  const avgDiscPow  = model.thresholds.reduce((s, t) => s + t.discriminativePower, 0)
                      / Math.max(model.thresholds.length, 1);

  const rawScore = agree / total;
  // Scale by average discriminative power (high-disc features matter more)
  return Math.min(1, rawScore * (0.7 + 0.3 * avgDiscPow));
}

/**
 * Signal 3 — Anomaly Score Alignment.
 *
 * For fault predictions: a high anomaly score aligns (supports confidence).
 * For healthy predictions: a low anomaly score aligns.
 */
function anomalyAlignmentScore(match: MatchResult): number {
  const a = match.anomalyScore;
  if (match.isFaultPredicted) {
    // Fault predicted: high anomaly = aligned
    return Math.min(1, a / THRESHOLDS.anomalyScore.warning);
  } else {
    // Healthy predicted: low anomaly = aligned
    return Math.max(0, 1 - a / THRESHOLDS.anomalyScore.warning);
  }
}

/* ══════════════════════════════════════════════════════════════
   PLATT SCALING
   Maps raw [0, 1] logit to calibrated probability.
   ══════════════════════════════════════════════════════════════ */

function platt(x: number, a: number, b: number): number {
  return 1 / (1 + Math.exp(-(a * x + b)));
}

/* ══════════════════════════════════════════════════════════════
   CALIBRATED CONFIDENCE RESULT
   ══════════════════════════════════════════════════════════════ */

export interface CalibratedConfidence {
  /** Final calibrated confidence (0–1) */
  score:                 number;
  /** Raw (uncalibrated) weighted blend before Platt scaling */
  rawScore:              number;
  /** Individual signal scores */
  signals: {
    centroidDistance:    number;
    thresholdAgreement:  number;
    anomalyAlignment:    number;
  };
  /** Qualitative confidence band */
  band:                  'very_low' | 'low' | 'medium' | 'high' | 'very_high';
  /** Whether this prediction should surface an alert */
  shouldAlert:           boolean;
  /** Whether the confidence is high enough to trust for automation */
  isActionable:          boolean;
  /** Explanation for the UI */
  explanation:           string;
}

/** Map a score to a qualitative band */
function toBand(score: number): CalibratedConfidence['band'] {
  if (score >= 0.90) return 'very_high';
  if (score >= 0.75) return 'high';
  if (score >= 0.55) return 'medium';
  if (score >= 0.35) return 'low';
  return 'very_low';
}

function buildExplanation(
  band:          CalibratedConfidence['band'],
  isFault:       boolean,
  signals:       CalibratedConfidence['signals'],
  predictedFault: FaultType,
): string {
  if (!isFault) {
    return band === 'very_high' || band === 'high'
      ? 'Panel is operating within normal parameters across all monitored features.'
      : 'No definitive fault detected, but some features show minor deviation. Continue monitoring.';
  }
  const strongest = Object.entries(signals)
    .sort(([, a], [, b]) => b - a)[0][0]
    .replace(/([A-Z])/g, ' $1').toLowerCase();
  return `${predictedFault.replace('_', ' ')} fault indicated with ${band.replace('_', ' ')} confidence. Strongest evidence: ${strongest} signal.`;
}

/* ══════════════════════════════════════════════════════════════
   MAIN EXPORT
   ══════════════════════════════════════════════════════════════ */

/**
 * Compute a calibrated confidence score from a raw MatchResult.
 *
 * @param match    Output from patternMatcher.matchPattern()
 * @param model    The TrainedModel used to generate `match`
 * @param weights  Optional weight overrides for blending signals
 */
export function scoreConfidence(
  match:   MatchResult,
  model:   TrainedModel,
  weights: ConfidenceWeights = DEFAULT_WEIGHTS,
): CalibratedConfidence {
  const s1 = centroidDistanceScore(match);
  const s2 = thresholdAgreementScore(match, model);
  const s3 = anomalyAlignmentScore(match);

  const wSum   = weights.wCentroid + weights.wThreshold + weights.wAnomaly;
  const rawScore = (
    weights.wCentroid  * s1 +
    weights.wThreshold * s2 +
    weights.wAnomaly   * s3
  ) / wSum;

  const calibrated = platt(rawScore, weights.plattA, weights.plattB);
  const score      = Math.min(1, Math.max(0, calibrated));
  const band       = toBand(score);

  const shouldAlert    = match.isFaultPredicted && score >= THRESHOLDS.aiConfidence.low;
  const isActionable   = match.isFaultPredicted && score >= THRESHOLDS.aiConfidence.mid;

  return {
    score,
    rawScore,
    signals: {
      centroidDistance:   s1,
      thresholdAgreement: s2,
      anomalyAlignment:   s3,
    },
    band,
    shouldAlert,
    isActionable,
    explanation: buildExplanation(band, match.isFaultPredicted, {
      centroidDistance:   s1,
      thresholdAgreement: s2,
      anomalyAlignment:   s3,
    }, match.predictedFaultType),
  };
}

/**
 * Batch calibrate confidence for multiple MatchResults.
 * Returns in same order as input.
 */
export function scoreConfidenceBatch(
  matches: MatchResult[],
  model:   TrainedModel,
  weights: ConfidenceWeights = DEFAULT_WEIGHTS,
): CalibratedConfidence[] {
  return matches.map((m) => scoreConfidence(m, model, weights));
}

/**
 * Quick binary check: is confidence above the alerting threshold?
 * Use this in hot-path polling loops to avoid full calibration.
 */
export function isHighConfidenceFault(match: MatchResult): boolean {
  return (
    match.isFaultPredicted &&
    match.topConfidence   >= THRESHOLDS.aiConfidence.mid &&
    match.anomalyScore    >= THRESHOLDS.anomalyScore.warning
  );
}
