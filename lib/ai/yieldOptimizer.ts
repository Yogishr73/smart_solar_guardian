/**
 * lib/ai/yieldOptimizer.ts
 * ─────────────────────────────────────────────────────────────
 * Yield loss quantification and maintenance ROI engine.
 *
 * Computes:
 *  - Expected (ideal) vs. actual DC energy generation
 *  - Per-fault yield loss (Wh / day / panel)
 *  - Cleaning priority score (soiling loss rank)
 *  - Weekly and monthly revenue loss estimates
 *  - Maintenance ROI: estimated savings vs. intervention cost
 *  - Fleet-wide opportunity cost summary
 * ─────────────────────────────────────────────────────────────
 */

import type { SensorSnapshot }   from '@/types/sensor';
import type { SolarPanel }        from '@/types/panel';
import { FaultType, PanelStatus } from '@/types/panel';
import { CO2_EMISSION_FACTOR_KG_PER_KWH } from '@/lib/utils/constants';

/* ══════════════════════════════════════════════════════════════
   TARIFF / ECONOMIC CONFIG
   ══════════════════════════════════════════════════════════════ */

export interface EconomicConfig {
  /** Electricity export tariff (₹ per kWh) */
  tariffPerKwh:        number;
  /** Cleaning cost per panel per visit (₹) */
  cleaningCostPerPanel: number;
  /** Electrician call-out charge (₹) */
  electricianCallout:  number;
  /** Panel replacement cost (₹) */
  panelReplacementCost: number;
  /** Inverter inspection cost (₹) */
  inverterInspection:  number;
  /** Daily peak sun hours for site (hours) */
  peakSunHours:        number;
}

export const DEFAULT_ECONOMIC_CONFIG: EconomicConfig = {
  tariffPerKwh:         7.50,      // ₹7.50/kWh (avg Indian commercial)
  cleaningCostPerPanel: 180,        // ₹180 per panel cleaning visit
  electricianCallout:   2500,       // ₹2,500 callout
  panelReplacementCost: 22000,      // ₹22,000 per 400W panel
  inverterInspection:   3500,       // ₹3,500 inverter inspection
  peakSunHours:         5.2,        // Pune annual average
};

/* ══════════════════════════════════════════════════════════════
   IDEAL OUTPUT COMPUTATION
   ══════════════════════════════════════════════════════════════ */

/**
 * Compute the expected ideal DC power for a panel given
 * current irradiance and temperature, using the panel spec.
 *
 * PR_ideal = 0.92 (new panel) degraded by age linear model.
 */
export function computeIdealPowerW(
  panel:    SolarPanel,
  poaWm2:   number,
  cellTempC: number,
  ageDays:   number,
): number {
  const spec   = panel.spec;
  // Temperature coefficient correction
  const tempDelta     = cellTempC - 25;
  const tempFactor    = 1 + (spec.tempCoefficientPct / 100) * tempDelta;
  // Annual degradation 0.5%/yr
  const ageFactor     = Math.max(0.75, 1 - 0.005 * ageDays / 365);
  // Ideal PR for age (new = 0.92, degrades with age)
  const idealPR       = Math.max(0.70, 0.92 * ageFactor);
  const irradFraction = Math.min(poaWm2 / 1000, 1.15);
  return Math.max(0, spec.ratedPowerW * irradFraction * idealPR * tempFactor * ageFactor);
}

/* ══════════════════════════════════════════════════════════════
   PER-PANEL YIELD ANALYSIS
   ══════════════════════════════════════════════════════════════ */

export interface PanelYieldAnalysis {
  panelId:           string;
  panelLabel:        string;
  faultType:         FaultType;
  status:            PanelStatus;

  /** Ideal DC power at current conditions (W) */
  idealPowerW:       number;
  /** Actual DC power from sensor (W) */
  actualPowerW:      number;
  /** Absolute loss this tick (W) */
  lossW:             number;
  /** Loss as fraction of ideal (0–1) */
  lossFraction:      number;

  /** Estimated daily energy loss at this loss rate (Wh) */
  dailyLossWh:       number;
  /** Estimated weekly energy loss (Wh) */
  weeklyLossWh:      number;
  /** Estimated monthly energy loss (Wh) */
  monthlyLossWh:     number;

  /** Daily revenue loss (₹) */
  dailyRevenueLoss:  number;
  /** Weekly revenue loss (₹) */
  weeklyRevenueLoss: number;
  /** Monthly revenue loss (₹) */
  monthlyRevenueLoss: number;

  /** CO₂ not offset due to loss (kg/day) */
  co2LossKgPerDay:   number;

  /** Cleaning priority score 0–100 (only relevant for Soiling) */
  cleaningPriority:  number;

  /** Maintenance ROI score — higher = intervene sooner */
  maintenanceROI:    number;

  /** Recommended action cost estimate (₹) */
  estimatedActionCost: number;
  /** Payback period in days if action is taken now */
  paybackDays:       number;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Analyse yield for one panel from its latest snapshot.
 */
export function analysePanel(
  panel:    SolarPanel,
  snapshot: SensorSnapshot,
  ageDays:  number,
  config:   EconomicConfig = DEFAULT_ECONOMIC_CONFIG,
): PanelYieldAnalysis {
  const poaWm2   = snapshot.irradiance.poaWm2;
  const cellTemp = snapshot.thermal.cellTempC;
  const actualW  = snapshot.electrical.powerDcW;

  const idealW    = computeIdealPowerW(panel, poaWm2, cellTemp, ageDays);
  const lossW     = Math.max(0, idealW - actualW);
  const lossFrac  = idealW > 5 ? clamp(lossW / idealW, 0, 1) : 0;

  // Scale daily loss to peak sun hours
  const dailyLossWh   = lossW * config.peakSunHours;
  const weeklyLossWh  = dailyLossWh * 7;
  const monthlyLossWh = dailyLossWh * 30;

  const kwhFactor         = config.tariffPerKwh / 1000;
  const dailyRevenueLoss  = dailyLossWh  * kwhFactor;
  const weeklyRevenueLoss = weeklyLossWh * kwhFactor;
  const monthlyRevenueLoss = monthlyLossWh * kwhFactor;

  const co2LossKgPerDay = (dailyLossWh / 1000) * CO2_EMISSION_FACTOR_KG_PER_KWH;

  // Cleaning priority: relevant when fault is Soiling
  const cleaningPriority = snapshot.faultType === FaultType.Soiling
    ? clamp(Math.round(lossFrac * 120), 0, 100)
    : 0;

  // Action cost + payback estimate by fault type
  let estimatedActionCost: number;
  switch (snapshot.faultType) {
    case FaultType.Soiling:
      estimatedActionCost = config.cleaningCostPerPanel;
      break;
    case FaultType.StringOpen:
    case FaultType.StringShort:
    case FaultType.BypassDiode:
      estimatedActionCost = config.electricianCallout;
      break;
    case FaultType.MicroCrack:
    case FaultType.Delamination:
      estimatedActionCost = config.panelReplacementCost;
      break;
    case FaultType.InverterFault:
      estimatedActionCost = config.inverterInspection;
      break;
    default:
      estimatedActionCost = config.electricianCallout;
  }

  // Payback = cost / (daily savings restored)
  const dailySavingsRestored = dailyRevenueLoss * (1 - lossFrac * 0.1); // conservative
  const paybackDays = dailySavingsRestored > 0
    ? Math.ceil(estimatedActionCost / dailySavingsRestored)
    : 9999;

  // ROI score: higher = quicker payback relative to cost
  const maintenanceROI = clamp(
    paybackDays < 9000 ? Math.round(100 * (1 - paybackDays / 365)) : 0,
    0, 100,
  );

  return {
    panelId:            panel.id,
    panelLabel:         panel.label,
    faultType:          snapshot.faultType,
    status:             snapshot.status,
    idealPowerW:        +idealW.toFixed(2),
    actualPowerW:       +actualW.toFixed(2),
    lossW:              +lossW.toFixed(2),
    lossFraction:       +lossFrac.toFixed(4),
    dailyLossWh:        +dailyLossWh.toFixed(2),
    weeklyLossWh:       +weeklyLossWh.toFixed(2),
    monthlyLossWh:      +monthlyLossWh.toFixed(2),
    dailyRevenueLoss:   +dailyRevenueLoss.toFixed(2),
    weeklyRevenueLoss:  +weeklyRevenueLoss.toFixed(2),
    monthlyRevenueLoss: +monthlyRevenueLoss.toFixed(2),
    co2LossKgPerDay:    +co2LossKgPerDay.toFixed(4),
    cleaningPriority,
    maintenanceROI,
    estimatedActionCost,
    paybackDays,
  };
}

/* ══════════════════════════════════════════════════════════════
   FLEET-WIDE YIELD SUMMARY
   ══════════════════════════════════════════════════════════════ */

export interface FleetYieldSummary {
  computedAt:              string;   // ISO 8601

  /** W — sum of all ideal outputs */
  totalIdealPowerW:        number;
  /** W — sum of all actual outputs */
  totalActualPowerW:       number;
  /** W — total loss across fleet */
  totalLossW:              number;
  /** 0–1 — fleet-wide capacity utilisation */
  capacityFactor:          number;

  /** Wh/day — total fleet energy loss */
  totalDailyLossWh:        number;
  /** Wh/week */
  totalWeeklyLossWh:       number;
  /** Wh/month */
  totalMonthlyLossWh:      number;

  /** ₹/day revenue loss across fleet */
  totalDailyRevenueLoss:   number;
  /** ₹/month */
  totalMonthlyRevenueLoss: number;

  /** kg CO₂/day not offset */
  totalCo2LossKgPerDay:    number;

  /** Panels ranked by cleaning priority (highest first) */
  cleaningPriorityRanking: Array<{ panelId: string; label: string; score: number }>;

  /** Panels ranked by maintenance ROI (highest first) */
  maintenanceROIRanking:   Array<{ panelId: string; label: string; roi: number; paybackDays: number; faultType: FaultType }>;

  /** Per-panel breakdown */
  panels:                  PanelYieldAnalysis[];
}

/**
 * Run yield analysis across the entire fleet.
 *
 * @param panels    SolarPanel[] — from MOCK_PANELS or live API
 * @param snapshots SensorSnapshot[] — one per panel (latest)
 * @param ageDaysMap Map<panelId, ageDays>
 * @param config    EconomicConfig
 */
export function analyseFleet(
  panels:      SolarPanel[],
  snapshots:   SensorSnapshot[],
  ageDaysMap:  Map<string, number>,
  config:      EconomicConfig = DEFAULT_ECONOMIC_CONFIG,
): FleetYieldSummary {
  const snapById = new Map(snapshots.map((s) => [s.panelId, s]));

  const analyses: PanelYieldAnalysis[] = panels
    .map((panel) => {
      const snap = snapById.get(panel.id);
      if (!snap) return null;
      const age = ageDaysMap.get(panel.id) ?? 730;
      return analysePanel(panel, snap, age, config);
    })
    .filter(Boolean) as PanelYieldAnalysis[];

  const sum = <K extends keyof PanelYieldAnalysis>(key: K): number =>
    analyses.reduce((s, a) => s + (a[key] as number), 0);

  const totalIdeal  = sum('idealPowerW');
  const totalActual = sum('actualPowerW');
  const ratedTotal  = panels.reduce((s, p) => s + p.spec.ratedPowerW, 0);

  const cleaningRank = analyses
    .filter((a) => a.cleaningPriority > 0)
    .sort((a, b) => b.cleaningPriority - a.cleaningPriority)
    .map((a) => ({ panelId: a.panelId, label: a.panelLabel, score: a.cleaningPriority }));

  const roiRank = analyses
    .filter((a) => a.faultType !== FaultType.None && a.maintenanceROI > 0)
    .sort((a, b) => b.maintenanceROI - a.maintenanceROI)
    .map((a) => ({
      panelId:    a.panelId,
      label:      a.panelLabel,
      roi:        a.maintenanceROI,
      paybackDays: a.paybackDays,
      faultType:  a.faultType,
    }));

  return {
    computedAt:              new Date().toISOString(),
    totalIdealPowerW:        +totalIdeal.toFixed(2),
    totalActualPowerW:       +totalActual.toFixed(2),
    totalLossW:              +(totalIdeal - totalActual).toFixed(2),
    capacityFactor:          ratedTotal > 0
      ? clamp(+(totalActual / ratedTotal).toFixed(4), 0, 1) : 0,
    totalDailyLossWh:        +sum('dailyLossWh').toFixed(2),
    totalWeeklyLossWh:       +sum('weeklyLossWh').toFixed(2),
    totalMonthlyLossWh:      +sum('monthlyLossWh').toFixed(2),
    totalDailyRevenueLoss:   +sum('dailyRevenueLoss').toFixed(2),
    totalMonthlyRevenueLoss: +sum('monthlyRevenueLoss').toFixed(2),
    totalCo2LossKgPerDay:    +sum('co2LossKgPerDay').toFixed(4),
    cleaningPriorityRanking: cleaningRank,
    maintenanceROIRanking:   roiRank,
    panels:                  analyses,
  };
}
