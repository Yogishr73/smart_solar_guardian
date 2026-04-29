/**
 * app/api/model/stats/route.ts
 * GET /api/model/stats — metadata about the currently active TrainedModel.
 *
 * Returns model version, training date, row counts, class distribution,
 * feature importances, healthy centroid summary, and threshold ranges.
 * The frontend ModelRegistry and CsvUploadCenter poll this after an upload.
 */

import { getModel }         from '@/lib/server/bootstrap';
import { POLL_INTERVAL_MS } from '@/lib/utils/constants';
import { FaultType }        from '@/types/panel';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function ok<T>(data: T): Response {
  return Response.json({
    data,
    meta: { computedAt: new Date().toISOString(), pollIntervalMs: POLL_INTERVAL_MS },
  });
}

export async function GET(): Promise<Response> {
  const model = getModel();

  /* Class distribution */
  const totalRows = Object.values(model.classCounts).reduce<number>((s, c) => s + (c as number), 0);
  const classDistribution = Object.entries(model.classCounts)
    .map(([faultType, count]) => ({
      faultType:  faultType as FaultType,
      count:      count as number,
      fraction:   totalRows > 0 ? +((count as number) / totalRows).toFixed(4) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  /* Threshold summary (top 10 most discriminative features) */
  const topThresholds = [...model.thresholds]
    .sort((a, b) => b.discriminativePower - a.discriminativePower)
    .slice(0, 10)
    .map((t) => ({
      feature:             t.feature,
      healthyMean:         +t.healthyMean.toFixed(4),
      healthySigma:        +t.healthySigma.toFixed(4),
      lowerBound:          +t.lowerBound.toFixed(4),
      upperBound:          +t.upperBound.toFixed(4),
      discriminativePower: +t.discriminativePower.toFixed(4),
    }));

  /* Norm params summary — mean ± sigma for each feature */
  const normSummary = model.features.map((f) => ({
    feature: f,
    mean:    +(model.normParams.mean[f] ?? 0).toFixed(4),
    stdDev:  +(model.normParams.stdDev[f] ?? 0).toFixed(4),
  }));

  return ok({
    version:         model.version,
    trainedAt:       model.trainedAt,
    periodStart:     model.periodStart,
    periodEnd:       model.periodEnd,
    totalRows,
    featureCount:    model.features.length,
    classCount:      Object.keys(model.classCounts).length,
    features:        model.features,
    classDistribution,
    featureImportances: model.featureImportances,
    topThresholds,
    normSummary,
    /* Healthy centroid snapshot — key reference values */
    healthyCentroid: {
      powerDcW:         +(model.healthyCentroid.power_dc_w ?? 0).toFixed(2),
      performanceRatio: +(model.healthyCentroid.performance_ratio ?? 0).toFixed(4),
      fillFactor:       +(model.healthyCentroid.fill_factor ?? 0).toFixed(4),
      cellTempC:        +(model.healthyCentroid.cell_temp_c ?? 0).toFixed(1),
      poaWm2:           +(model.healthyCentroid.poa_wm2 ?? 0).toFixed(1),
    },
  });
}
