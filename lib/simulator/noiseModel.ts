/**
 * lib/simulator/noiseModel.ts
 * ─────────────────────────────────────────────────────────────
 * Sensor noise injection and fault-mode signal perturbation.
 *
 * Responsibilities:
 *  - Add Gaussian measurement noise to clean electrical/thermal values
 *  - Apply fault-mode multipliers that replicate CSV training distributions
 *  - Simulate progressive fault degradation (soiling buildup, PID decay)
 *  - Handle random sensor dropouts (data_quality_ok = false)
 *  - Provide a FaultProfile per FaultType with all multiplier params
 * ─────────────────────────────────────────────────────────────
 */

import { FaultType, PanelStatus } from '@/types/panel';

/* ══════════════════════════════════════════════════════════════
   SEEDED PRNG
   ══════════════════════════════════════════════════════════════ */

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xFFFFFFFF;
  };
}

let _rng = lcg(Date.now());

export function setNoiseSeed(seed: number) {
  _rng = lcg(seed);
}

function rand(): number { return _rng(); }

function gaussian(mean = 0, sigma = 1): number {
  const u1 = Math.max(1e-10, rand());
  const u2 = rand();
  return mean + Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * sigma;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/* ══════════════════════════════════════════════════════════════
   NOISE CONFIGURATION — matches CSV feature σ distributions
   ══════════════════════════════════════════════════════════════ */

export interface NoiseConfig {
  voltageSigmaV:           number;
  currentSigmaA:           number;
  tempSigmaC:              number;
  irradianceSigmaWm2:      number;
  performanceRatioSigma:   number;
  insulationSigmaMOhm:     number;
  dropoutRate:             number;   // fraction of ticks with bad quality flag
}

export const DEFAULT_NOISE: NoiseConfig = {
  voltageSigmaV:           0.18,
  currentSigmaA:           0.06,
  tempSigmaC:              0.35,
  irradianceSigmaWm2:      4.5,
  performanceRatioSigma:   0.008,
  insulationSigmaMOhm:     0.4,
  dropoutRate:             0.003,
};

/* ══════════════════════════════════════════════════════════════
   FAULT PROFILE
   Per-fault-type signal multipliers and additive offsets.
   Derived from class-centroid deltas in solar_training_data.csv.
   ══════════════════════════════════════════════════════════════ */

export interface FaultProfile {
  faultType:             FaultType;
  /** Status implied by this fault */
  impliedStatus:         PanelStatus;
  /** Scale factor applied to computed power (0–1+) */
  powerScale:            number;
  /** Scale factor applied to performance ratio */
  prScale:               number;
  /** Scale factor applied to efficiency */
  effScale:              number;
  /** Scale factor applied to fill factor */
  ffScale:               number;
  /** Additive offset to cell temperature (°C) */
  cellTempDeltaC:        number;
  /** Additive offset to hotspot temperature above cell temp (°C) */
  hotspotDeltaC:         number;
  /** Absolute insulation resistance override (MΩ); null = no override */
  insulationMOhm:        number | null;
  /** Scale factor applied to voltage */
  voltageScale:          number;
  /** Scale factor applied to current */
  currentScale:          number;
  /** Degradation extra percentage points added */
  extraDegradationPct:   number;
  /**
   * Progression rate per tick — how much worse does this fault get?
   * Applied as: severity = min(1, severity + progressionRate) each tick.
   * 0 = static fault.
   */
  progressionRate:       number;
  /** How likely (per-tick probability) is this fault to spontaneously recover? */
  spontaneousRecoveryP:  number;
}

export const FAULT_PROFILES: Record<FaultType, FaultProfile> = {
  [FaultType.None]: {
    faultType: FaultType.None, impliedStatus: PanelStatus.Online,
    powerScale: 1.0,   prScale: 1.0,    effScale: 1.0,   ffScale: 1.0,
    cellTempDeltaC: 0, hotspotDeltaC: 2, insulationMOhm: null,
    voltageScale: 1.0, currentScale: 1.0, extraDegradationPct: 0,
    progressionRate: 0, spontaneousRecoveryP: 0,
  },
  [FaultType.Soiling]: {
    faultType: FaultType.Soiling, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.80,  prScale: 0.82,  effScale: 0.83,  ffScale: 0.97,
    cellTempDeltaC: 1, hotspotDeltaC: 2, insulationMOhm: null,
    voltageScale: 0.97, currentScale: 0.80, extraDegradationPct: 7,
    progressionRate: 0.00004,  // gradual dust buildup
    spontaneousRecoveryP: 0,   // clears only when cleaned
  },
  [FaultType.Shading]: {
    faultType: FaultType.Shading, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.70,  prScale: 0.72,  effScale: 0.74,  ffScale: 0.91,
    cellTempDeltaC: 0, hotspotDeltaC: 3, insulationMOhm: null,
    voltageScale: 0.90, currentScale: 0.72, extraDegradationPct: 4,
    progressionRate: 0, spontaneousRecoveryP: 0,
  },
  [FaultType.MicroCrack]: {
    faultType: FaultType.MicroCrack, impliedStatus: PanelStatus.Fault,
    powerScale: 0.52,  prScale: 0.54,  effScale: 0.55,  ffScale: 0.82,
    cellTempDeltaC: 2, hotspotDeltaC: 5, insulationMOhm: null,
    voltageScale: 0.88, currentScale: 0.56, extraDegradationPct: 15,
    progressionRate: 0.00008,  // cracks grow slowly
    spontaneousRecoveryP: 0,
  },
  [FaultType.HotSpot]: {
    faultType: FaultType.HotSpot, impliedStatus: PanelStatus.Fault,
    powerScale: 0.72,  prScale: 0.74,  effScale: 0.76,  ffScale: 0.93,
    cellTempDeltaC: 9, hotspotDeltaC: 28, insulationMOhm: null,
    voltageScale: 0.95, currentScale: 0.75, extraDegradationPct: 8,
    progressionRate: 0.00012,  // hotspot worsens quickly
    spontaneousRecoveryP: 0,
  },
  [FaultType.PIDEffect]: {
    faultType: FaultType.PIDEffect, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.80,  prScale: 0.82,  effScale: 0.83,  ffScale: 0.88,
    cellTempDeltaC: 0, hotspotDeltaC: 1, insulationMOhm: 2.1,
    voltageScale: 0.86, currentScale: 0.88, extraDegradationPct: 9,
    progressionRate: 0.00003,
    spontaneousRecoveryP: 0,
  },
  [FaultType.BypassDiode]: {
    faultType: FaultType.BypassDiode, impliedStatus: PanelStatus.Fault,
    powerScale: 0.63,  prScale: 0.65,  effScale: 0.66,  ffScale: 0.79,
    cellTempDeltaC: 5, hotspotDeltaC: 16, insulationMOhm: null,
    voltageScale: 0.68, currentScale: 0.90, extraDegradationPct: 12,
    progressionRate: 0.00005,
    spontaneousRecoveryP: 0,
  },
  [FaultType.StringOpen]: {
    faultType: FaultType.StringOpen, impliedStatus: PanelStatus.Offline,
    powerScale: 0.0,   prScale: 0.0,   effScale: 0.0,   ffScale: 0.0,
    cellTempDeltaC: 0, hotspotDeltaC: 0, insulationMOhm: null,
    voltageScale: 0.0, currentScale: 0.0, extraDegradationPct: 0,
    progressionRate: 0,
    spontaneousRecoveryP: 0,
  },
  [FaultType.StringShort]: {
    faultType: FaultType.StringShort, impliedStatus: PanelStatus.Fault,
    powerScale: 0.08,  prScale: 0.08,  effScale: 0.08,  ffScale: 0.10,
    cellTempDeltaC: 8, hotspotDeltaC: 20, insulationMOhm: 0.5,
    voltageScale: 0.05, currentScale: 1.5, extraDegradationPct: 20,
    progressionRate: 0,
    spontaneousRecoveryP: 0,
  },
  [FaultType.Delamination]: {
    faultType: FaultType.Delamination, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.78,  prScale: 0.79,  effScale: 0.80,  ffScale: 0.85,
    cellTempDeltaC: 3, hotspotDeltaC: 6, insulationMOhm: 4.5,
    voltageScale: 0.92, currentScale: 0.82, extraDegradationPct: 10,
    progressionRate: 0.00002,
    spontaneousRecoveryP: 0,
  },
  [FaultType.SnailTrail]: {
    faultType: FaultType.SnailTrail, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.88,  prScale: 0.89,  effScale: 0.90,  ffScale: 0.94,
    cellTempDeltaC: 1, hotspotDeltaC: 2, insulationMOhm: null,
    voltageScale: 0.97, currentScale: 0.89, extraDegradationPct: 4,
    progressionRate: 0.000015,
    spontaneousRecoveryP: 0,
  },
  [FaultType.InverterFault]: {
    faultType: FaultType.InverterFault, impliedStatus: PanelStatus.Fault,
    powerScale: 0.42,  prScale: 0.44,  effScale: 0.45,  ffScale: 0.60,
    cellTempDeltaC: 0, hotspotDeltaC: 0, insulationMOhm: null,
    voltageScale: 0.55, currentScale: 0.75, extraDegradationPct: 0,
    progressionRate: 0,
    spontaneousRecoveryP: 0.0002,  // inverter may auto-reset
  },
  [FaultType.WeatherEvent]: {
    faultType: FaultType.WeatherEvent, impliedStatus: PanelStatus.Degraded,
    powerScale: 0.58,  prScale: 0.60,  effScale: 0.62,  ffScale: 0.88,
    cellTempDeltaC: -3, hotspotDeltaC: 1, insulationMOhm: null,
    voltageScale: 0.88, currentScale: 0.62, extraDegradationPct: 3,
    progressionRate: 0,
    spontaneousRecoveryP: 0.0005,  // weather clears
  },
  [FaultType.Unknown]: {
    faultType: FaultType.Unknown, impliedStatus: PanelStatus.Fault,
    powerScale: 0.58,  prScale: 0.60,  effScale: 0.61,  ffScale: 0.75,
    cellTempDeltaC: 4, hotspotDeltaC: 8, insulationMOhm: null,
    voltageScale: 0.80, currentScale: 0.70, extraDegradationPct: 6,
    progressionRate: 0,
    spontaneousRecoveryP: 0,
  },
};

/* ══════════════════════════════════════════════════════════════
   CLEAN ELECTRICAL BASELINE
   Computed before fault application and noise injection.
   ══════════════════════════════════════════════════════════════ */

export interface CleanBaseline {
  powerDcW:                 number;
  voltageDcV:               number;
  currentDcA:               number;
  vocV:                     number;
  iscA:                     number;
  fillFactor:               number;
  insulationResistanceMOhm: number;
  cellTempC:                number;
  backsheetTempC:           number;
  hotspotTempC:             number;
  performanceRatio:         number;
  efficiencyActual:         number;
  degradationPct:           number;
  specificYieldWhWp:        number;
  energyIntervalWh:         number;
}

/**
 * Compute clean (no-fault, no-noise) electrical baseline
 * from panel spec + weather + age.
 */
export function computeCleanBaseline(
  ratedPowerW:       number,
  vocStc:            number,
  iscStc:            number,
  vmpStc:            number,
  impStc:            number,
  efficiencyRating:  number,
  tempCoeffPctPerC:  number,
  ageDays:           number,
  poaWm2:            number,
  ambientTempC:      number,
  noctDegC:          number,
  pollIntervalMs:    number,
): CleanBaseline {
  const c = clamp;
  const irradianceFraction = c(poaWm2 / 1000, 0, 1.2);

  // Cell temperature (NOCT model)
  const cellTempC   = c(ambientTempC + (noctDegC - 20) / 800 * poaWm2, ambientTempC, 80);
  const backsheetC  = c(cellTempC + 2.5, ambientTempC, 85);
  const hotspotC    = c(cellTempC + gaussian(2, 1), cellTempC, 85);

  // Temperature-corrected VMP / IMP
  const tempDelta   = cellTempC - 25;
  const vmp = c(vmpStc * (1 + tempCoeffPctPerC / 100 * tempDelta), 0.5, vmpStc * 1.05);
  const imp = c(impStc * irradianceFraction * (1 + 0.0004 * tempDelta), 0, impStc * 1.15);

  // Annual degradation 0.5 %/yr
  const ageDegFactor = c(1 - 0.005 * ageDays / 365, 0.75, 1.0);
  const pwrDcW       = c(vmp * imp * ageDegFactor, 0, ratedPowerW * 1.05);

  // VOC / ISC at current conditions
  const voc = c(vocStc * (1 + tempCoeffPctPerC / 100 * tempDelta * 0.8), 0.5, vocStc * 1.05);
  const isc = c(iscStc * irradianceFraction, 0, iscStc * 1.15);
  const ff  = c(pwrDcW / Math.max(voc * isc, 0.01), 0.60, 0.86);

  // Insulation resistance (healthy: 8–40 MΩ)
  const insulation = c(gaussian(22, 5), 6, 45);

  // Performance metrics
  const prBase       = c(0.88 + gaussian(0, 0.02) - Math.max(0, cellTempC - 25) * 0.003, 0.6, 0.98);
  const effActual    = c(efficiencyRating * ageDegFactor * prBase, 0.10, efficiencyRating);
  const degradPct    = c((1 - ageDegFactor) * 100 + gaussian(0, 0.2), 0, 25);
  const specYield    = poaWm2 > 10 ? c(pwrDcW / ratedPowerW, 0.01, 1.25) : 0;
  const energyWhInterval = c(pwrDcW * pollIntervalMs / 3_600_000, 0, ratedPowerW * 0.002);

  return {
    powerDcW:                 pwrDcW,
    voltageDcV:               vmp,
    currentDcA:               imp,
    vocV:                     voc,
    iscA:                     isc,
    fillFactor:               ff,
    insulationResistanceMOhm: insulation,
    cellTempC,
    backsheetTempC:           backsheetC,
    hotspotTempC:             hotspotC,
    performanceRatio:         prBase,
    efficiencyActual:         effActual,
    degradationPct:           degradPct,
    specificYieldWhWp:        specYield,
    energyIntervalWh:         energyWhInterval,
  };
}

/* ══════════════════════════════════════════════════════════════
   FAULT APPLICATION
   Applies a fault profile (scaled by severity 0–1) onto a
   clean baseline, then adds sensor noise.
   ══════════════════════════════════════════════════════════════ */

export interface NoisyReading {
  powerDcW:                 number;
  voltageDcV:               number;
  currentDcA:               number;
  vocV:                     number;
  iscA:                     number;
  fillFactor:               number;
  insulationResistanceMOhm: number;
  cellTempC:                number;
  backsheetTempC:           number;
  hotspotTempC:             number;
  performanceRatio:         number;
  efficiencyActual:         number;
  degradationPct:           number;
  specificYieldWhWp:        number;
  energyIntervalWh:         number;
  dataQualityOk:            boolean;
  sensorErrorMask:          number;
}

/**
 * Apply fault profile + noise to a clean baseline.
 *
 * @param base      Clean baseline computed by computeCleanBaseline()
 * @param profile   FaultProfile for the current fault type
 * @param severity  0–1 severity factor (1 = full fault, 0 = healthy)
 * @param noise     Noise configuration
 */
export function applyFaultAndNoise(
  base:     CleanBaseline,
  profile:  FaultProfile,
  severity: number,
  noise:    NoiseConfig = DEFAULT_NOISE,
): NoisyReading {
  const c   = clamp;
  const sev = c(severity, 0, 1);
  // Interpolate between healthy (1.0 multiplier) and full fault multiplier
  const lerp = (healthy: number, faulted: number) =>
    healthy + (faulted - healthy) * sev;

  // Apply fault multipliers
  const pwrScale  = lerp(1.0, profile.powerScale);
  const prScale   = lerp(1.0, profile.prScale);
  const effScale  = lerp(1.0, profile.effScale);
  const ffScale   = lerp(1.0, profile.ffScale);
  const vScale    = lerp(1.0, profile.voltageScale);
  const iScale    = lerp(1.0, profile.currentScale);
  const tempDelta = profile.cellTempDeltaC * sev;
  const hsDelta   = profile.hotspotDeltaC * sev;

  const faultedPwr  = base.powerDcW * pwrScale;
  const faultedVol  = base.voltageDcV * vScale;
  const faultedCur  = base.currentDcA * iScale;
  const faultedCellT = base.cellTempC + tempDelta;
  const insulation  = profile.insulationMOhm != null
    ? lerp(base.insulationResistanceMOhm, profile.insulationMOhm)
    : base.insulationResistanceMOhm;

  // Add Gaussian sensor noise
  const dropout     = rand() < noise.dropoutRate;
  let errorMask     = 0;

  const pwr  = c(faultedPwr + gaussian(0, noise.irradianceSigmaWm2 * 0.05), 0, base.powerDcW * 1.05);
  const vol  = c(faultedVol + gaussian(0, noise.voltageSigmaV), 0, 55);
  const cur  = c(faultedCur + gaussian(0, noise.currentSigmaA), 0, 15);
  const cellT = c(faultedCellT + gaussian(0, noise.tempSigmaC), 0, 90);
  const backT = c(cellT + 2.5 + gaussian(0, noise.tempSigmaC * 0.5), cellT, 90);
  const hotT  = c(cellT + hsDelta + gaussian(0, noise.tempSigmaC), cellT, 95);
  const ins   = c(insulation + gaussian(0, noise.insulationSigmaMOhm), 0.1, 50);
  const voc   = c(base.vocV * vScale + gaussian(0, noise.voltageSigmaV * 0.3), 0.5, 55);
  const isc   = c(base.iscA * iScale + gaussian(0, noise.currentSigmaA * 0.3), 0, 15);
  const ff    = c(base.fillFactor * ffScale + gaussian(0, 0.005), 0.3, 0.87);
  const pr    = c(base.performanceRatio * prScale + gaussian(0, noise.performanceRatioSigma), 0, 1);
  const eff   = c(base.efficiencyActual * effScale + gaussian(0, 0.001), 0, 0.28);
  const degr  = c(base.degradationPct + profile.extraDegradationPct * sev + gaussian(0, 0.1), 0, 40);
  const sy    = c(pwr > 0 ? pwr / base.powerDcW * base.specificYieldWhWp : 0, 0, 1.3);
  const ei    = c(pwr * 2 / 3600, 0, base.energyIntervalWh * 1.1);

  // Random sensor dropout: set error bit and mark bad quality
  if (dropout) errorMask |= 0b0001;

  return {
    powerDcW:                 pwr,
    voltageDcV:               vol,
    currentDcA:               cur,
    vocV:                     voc,
    iscA:                     isc,
    fillFactor:               ff,
    insulationResistanceMOhm: ins,
    cellTempC:                cellT,
    backsheetTempC:           backT,
    hotspotTempC:             hotT,
    performanceRatio:         pr,
    efficiencyActual:         eff,
    degradationPct:           degr,
    specificYieldWhWp:        sy,
    energyIntervalWh:         ei,
    dataQualityOk:            !dropout,
    sensorErrorMask:          errorMask,
  };
}

/* ══════════════════════════════════════════════════════════════
   SEVERITY PROGRESSION
   Tracks how severe a fault is and advances it each tick.
   ══════════════════════════════════════════════════════════════ */

export interface FaultState {
  faultType:  FaultType;
  /** 0 = just started, 1 = fully expressed */
  severity:   number;
  /** How many ticks this fault has been active */
  ticksActive: number;
}

/** Advance fault severity by one tick based on profile's progression rate */
export function advanceFaultSeverity(state: FaultState): FaultState {
  const profile = FAULT_PROFILES[state.faultType];
  const newSeverity = clamp(state.severity + profile.progressionRate, 0, 1);
  return {
    ...state,
    severity:    newSeverity,
    ticksActive: state.ticksActive + 1,
  };
}

/** Check if a fault spontaneously recovers this tick */
export function checkSpontaneousRecovery(state: FaultState): boolean {
  const profile = FAULT_PROFILES[state.faultType];
  return profile.spontaneousRecoveryP > 0 && rand() < profile.spontaneousRecoveryP;
}

/** Create a fresh FaultState for a given fault type */
export function createFaultState(
  faultType: FaultType,
  initialSeverity = 0.6,
): FaultState {
  return { faultType, severity: initialSeverity, ticksActive: 0 };
}
