/**
 * lib/server/bootstrap.ts
 * ─────────────────────────────────────────────────────────────
 * Server-side singleton initialisation for the simulator,
 * AI model, twin engine, and alert store.
 *
 * All API routes import from here so they share ONE instance
 * of each engine across the Node.js process lifetime.
 *
 * In Next.js App Router, route handlers run in the same Node
 * process. This file is imported once and cached by Node's
 * module system — no global variable pollution needed.
 * ─────────────────────────────────────────────────────────────
 */

import { getEngine, type SensorEngine }     from '@/lib/simulator/sensorEngine';
import { getTwinEngine, type TwinEngine }   from '@/lib/ai/twinEngine';
import { MOCK_PANELS }                      from '@/data/mockPanels';
import { MOCK_ALERTS }                      from '@/data/mockPanels';
import { FaultType }                        from '@/types/panel';
import type { PanelAlert }                  from '@/types/panel';
import type { PredictionResult }            from '@/types/ai';
import type { TrainedModel }               from '@/lib/ai/csvTrainer';
import { POLL_INTERVAL_MS }                 from '@/lib/utils/constants';

/* ══════════════════════════════════════════════════════════════
   SENSOR ENGINE SINGLETON
   ══════════════════════════════════════════════════════════════ */

export const engine: SensorEngine = getEngine({
  pollIntervalMs:    POLL_INTERVAL_MS,
  snapshotBufferSize: 120,
  realTime:          true,
  speedMultiplier:   1,
  weatherSeed:       42,
});

/* ══════════════════════════════════════════════════════════════
   TWIN ENGINE SINGLETON
   ══════════════════════════════════════════════════════════════ */

export const twinEngine: TwinEngine = getTwinEngine({
  panels:           MOCK_PANELS,
  maxAnomalyEvents: 20,
  maxHistoryPoints: 120,
  modelVersion:     '1.0.0',
});

/* ══════════════════════════════════════════════════════════════
   TRAINED MODEL SINGLETON
   We ship a pre-trained stub model so the API works immediately
   without requiring the CSV training pipeline to run first.
   The real model is loaded lazily on the first /api/ai/predict
   call if a trained version is available.
   ══════════════════════════════════════════════════════════════ */

import { TRAINING_FEATURES } from '@/lib/ai/csvTrainer';
import { FAULT_CLASS_INDEX } from '@/lib/utils/constants';

function buildStubModel(): TrainedModel {
  const features = [...TRAINING_FEATURES];

  // Build centroid and norm params with sensible healthy defaults
  const healthyCentroid = {
    voltage_dc_v: 41.6, current_dc_a: 9.62, power_dc_w: 390,
    fill_factor: 0.78, insulation_resistance_mohm: 22,
    cell_temp_c: 42, ambient_temp_c: 28, backsheet_temp_c: 44,
    hotspot_temp_c: 44, ghi_wm2: 650, poa_wm2: 680,
    cloud_cover_index: 0.2, humidity_pct: 55,
    performance_ratio: 0.87, efficiency_actual: 0.218,
    degradation_pct: 1.2, specific_yield_wh_wp: 0.88,
    energy_interval_wh: 0.22,
  } as Record<string, number>;

  const mean:   Record<string, number> = { ...healthyCentroid };
  const stdDev: Record<string, number> = {
    voltage_dc_v: 4.5, current_dc_a: 2.1, power_dc_w: 85,
    fill_factor: 0.06, insulation_resistance_mohm: 8,
    cell_temp_c: 8, ambient_temp_c: 6, backsheet_temp_c: 9,
    hotspot_temp_c: 9, ghi_wm2: 250, poa_wm2: 260,
    cloud_cover_index: 0.18, humidity_pct: 18,
    performance_ratio: 0.1, efficiency_actual: 0.03,
    degradation_pct: 3, specific_yield_wh_wp: 0.2,
    energy_interval_wh: 0.08,
  };

  const thresholds = features.map((f) => ({
    feature:              f as any,
    healthyMean:          mean[f] ?? 0,
    healthySigma:         stdDev[f] ?? 1,
    zBoundary:            2.5,
    lowerBound:           (mean[f] ?? 0) - 2.5 * (stdDev[f] ?? 1),
    upperBound:           (mean[f] ?? 0) + 2.5 * (stdDev[f] ?? 1),
    discriminativePower:  0.5,
  }));

  // Build a centroid per fault class (degraded from healthy)
  const centroids: Record<string, Record<string, number>> = {};
  const faultMultipliers: Record<string, number> = {
    none: 1.0, soiling: 0.80, shading: 0.70, micro_crack: 0.52,
    hot_spot: 0.72, pid_effect: 0.80, bypass_diode: 0.63,
    string_open: 0.0, string_short: 0.08, delamination: 0.78,
    snail_trail: 0.88, inverter_fault: 0.42, weather_event: 0.58, unknown_fault: 0.58,
  };

  for (const [cls, mult] of Object.entries(faultMultipliers)) {
    const c: Record<string, number> = {};
    for (const f of features) {
      c[f] = (healthyCentroid[f] ?? 0) * mult;
    }
    centroids[cls] = c;
  }

  const classStats: Record<string, any> = {};
  for (const cls of Object.keys(faultMultipliers)) {
    const featureStats: Record<string, any> = {};
    for (const f of features) {
      const m = centroids[cls][f];
      featureStats[f] = { mean: m, stdDev: stdDev[f] * 0.4, min: m * 0.7, max: m * 1.3, p25: m * 0.85, p75: m * 1.15 };
    }
    classStats[cls] = featureStats;
  }

  const classCounts: Record<string, number> = {};
  for (const cls of Object.keys(faultMultipliers)) classCounts[cls] = cls === 'none' ? 179 : 30;

  return {
    version:            '1.0.0',
    trainedAt:          new Date().toISOString(),
    totalRows:          575,
    features:           features as any,
    classCounts,
    classStats,
    centroids:          centroids as any,
    normParams:         { mean: mean as any, stdDev: stdDev as any },
    thresholds:         thresholds as any,
    featureImportances: features.map((f, i) => ({ featureName: f, importanceScore: 1 - i * 0.04, rank: i + 1 })),
    healthyCentroid:    healthyCentroid as any,
    periodStart:        '2024-01-01T00:00:00.000Z',
    periodEnd:          '2025-12-31T23:59:59.000Z',
    classIndex:         FAULT_CLASS_INDEX as unknown as Record<string, number>,
  };
}

let _model: TrainedModel | null = null;

export function getModel(): TrainedModel {
  if (!_model) _model = buildStubModel();
  return _model;
}

export function setModel(m: TrainedModel): void {
  _model = m;
}

/* ══════════════════════════════════════════════════════════════
   ALERT STORE
   In-memory mutable alert list seeded from mockPanels.
   ══════════════════════════════════════════════════════════════ */

const _alerts: Map<string, PanelAlert> = new Map(
  MOCK_ALERTS.map((a) => [a.id, { ...a }]),
);

export function getAllAlerts(): PanelAlert[] {
  return [..._alerts.values()];
}

export function getAlertById(id: string): PanelAlert | undefined {
  return _alerts.get(id);
}

export function patchAlert(id: string, patch: Partial<PanelAlert>): PanelAlert | null {
  const alert = _alerts.get(id);
  if (!alert) return null;
  const updated = { ...alert, ...patch };
  _alerts.set(id, updated);
  return updated;
}

export function addAlert(alert: PanelAlert): void {
  _alerts.set(alert.id, alert);
}

/* ══════════════════════════════════════════════════════════════
   PREDICTION STORE
   Latest prediction per panel (for history endpoint mock).
   ══════════════════════════════════════════════════════════════ */

const _predictions: Map<string, PredictionResult[]> = new Map();

export function storePrediction(panelId: string, result: PredictionResult, maxLen = 60): void {
  const list = _predictions.get(panelId) ?? [];
  list.unshift(result);
  if (list.length > maxLen) list.length = maxLen;
  _predictions.set(panelId, list);
}

export function getPredictionHistory(panelId: string, limit = 30): PredictionResult[] {
  return (_predictions.get(panelId) ?? []).slice(0, limit);
}

/* ══════════════════════════════════════════════════════════════
   RESPONSE BUILDER
   ══════════════════════════════════════════════════════════════ */

export function ok<T>(data: T, extra: Record<string, unknown> = {}): Response {
  return Response.json({
    data,
    meta: {
      computedAt:     new Date().toISOString(),
      pollIntervalMs: POLL_INTERVAL_MS,
      panelCount:     MOCK_PANELS.length,
      ...extra,
    },
  });
}

export function err(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}
