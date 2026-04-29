/**
 * lib/simulator/panelFleet.ts
 * ─────────────────────────────────────────────────────────────
 * Mutable fleet state manager for all 20 panels.
 *
 * Responsibilities:
 *  - Hold per-panel runtime state (fault, severity, soiling, age)
 *  - Advance fault/degradation each tick
 *  - Apply random fault mutation events at configurable probability
 *  - Support forced fault injection and panel reset
 *  - Expose fleet-level aggregates (counts, health score)
 * ─────────────────────────────────────────────────────────────
 */

import { FaultType, PanelStatus, type SolarPanel } from '@/types/panel';
import { MOCK_PANELS } from '@/data/mockPanels';
import {
  FAULT_PROFILES,
  type FaultState,
  advanceFaultSeverity,
  checkSpontaneousRecovery,
  createFaultState,
} from './noiseModel';

/* ══════════════════════════════════════════════════════════════
   PANEL RUNTIME STATE
   Extended runtime state per panel, separate from the immutable
   SolarPanel entity (spec, position, etc.).
   ══════════════════════════════════════════════════════════════ */

export interface PanelRuntimeState {
  panelId:           string;
  /** Current fault condition */
  fault:             FaultState;
  /** Operational status derived from fault profile */
  status:            PanelStatus;
  /**
   * Soiling accumulation 0–1.
   * Grows at ~soilingRatePerTick, reset to 0 when cleaned.
   */
  soilingLevel:      number;
  /** Soiling growth rate per tick (fraction of 1 per tick) */
  soilingRatePerTick: number;
  /**
   * Whether soiling is active as the primary fault.
   * Once soilingLevel crosses threshold, fault becomes Soiling.
   */
  soilingAsFault:    boolean;
  /** Panel age in days (computed from spec.installedDate) */
  ageDays:           number;
  /** Lifetime energy accumulator (kWh) */
  lifetimeEnergyKwh: number;
  /** Timestamp of last snapshot generation */
  lastTickMs:        number;
  /** Number of consecutive ticks without data (for offline detection) */
  missedTicks:       number;
  /**
   * Override: if set, this fault is pinned and will not mutate until
   * clearFaultOverride() is called.
   */
  faultOverride:     FaultType | null;
}

/* ══════════════════════════════════════════════════════════════
   MUTATION CONFIG
   ══════════════════════════════════════════════════════════════ */

export interface FleetMutationConfig {
  /** Probability per tick that a healthy panel develops a random fault */
  faultOnsetProbability:   number;
  /** Probability per tick that a soiling fault is cleaned externally */
  cleaningProbability:     number;
  /** Base soiling accumulation rate per tick (fraction/tick) */
  baseSoilingRatePerTick:  number;
  /** Soiling fraction threshold at which soiling becomes a Fault */
  soilingFaultThreshold:   number;
  /**
   * List of fault types the random mutation can pick from.
   * Weighted by their frequency in training data.
   */
  randomFaultPool:         FaultType[];
}

export const DEFAULT_MUTATION_CONFIG: FleetMutationConfig = {
  faultOnsetProbability:   0.0003,   // ~1 new fault per ~55 min at 2-sec ticks
  cleaningProbability:     0.00005,  // cleaning event ~every few hours
  baseSoilingRatePerTick:  0.0000028, // reaches 1.0 in ~5 days of simulation
  soilingFaultThreshold:   0.40,
  randomFaultPool: [
    FaultType.Soiling, FaultType.Soiling, FaultType.Soiling,    // weighted 3×
    FaultType.Shading,
    FaultType.HotSpot, FaultType.HotSpot,
    FaultType.PIDEffect,
    FaultType.MicroCrack,
    FaultType.BypassDiode,
    FaultType.InverterFault,
    FaultType.WeatherEvent,
    FaultType.Delamination,
    FaultType.SnailTrail,
    FaultType.Unknown,
  ],
};

/* ══════════════════════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════════════════════ */

function panelAgeInDays(installedDate: string, nowMs: number): number {
  const installMs = new Date(installedDate).getTime();
  return Math.max(0, Math.floor((nowMs - installMs) / 86_400_000));
}

function rand(): number {
  return Math.random();
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

/** Map a fault type to the status it implies */
function statusFromFault(ft: FaultType): PanelStatus {
  return FAULT_PROFILES[ft]?.impliedStatus ?? PanelStatus.Unknown;
}

/* ══════════════════════════════════════════════════════════════
   PANEL FLEET CLASS
   ══════════════════════════════════════════════════════════════ */

export class PanelFleet {
  /** Immutable panel specs & metadata (from mockPanels seed) */
  readonly panels:  ReadonlyArray<SolarPanel>;
  /** Mutable runtime state, keyed by panelId */
  private runtime:  Map<string, PanelRuntimeState>;
  private config:   FleetMutationConfig;

  constructor(
    panels:  SolarPanel[]         = MOCK_PANELS,
    config:  FleetMutationConfig  = DEFAULT_MUTATION_CONFIG,
    nowMs:   number               = Date.now(),
  ) {
    this.panels  = panels;
    this.config  = config;
    this.runtime = new Map();

    for (const panel of panels) {
      const initialFault = createFaultState(panel.faultType, panel.faultType === FaultType.None ? 0 : 0.65);
      const isMaintenance = panel.status === PanelStatus.Maintenance;
      const isOffline     = panel.status === PanelStatus.Offline;

      this.runtime.set(panel.id, {
        panelId:            panel.id,
        fault:              initialFault,
        status:             isMaintenance
          ? PanelStatus.Maintenance
          : isOffline
          ? PanelStatus.Offline
          : statusFromFault(panel.faultType),
        soilingLevel:       panel.faultType === FaultType.Soiling ? 0.55 : 0,
        soilingRatePerTick: config.baseSoilingRatePerTick * (0.8 + rand() * 0.4),
        soilingAsFault:     panel.faultType === FaultType.Soiling,
        ageDays:            panelAgeInDays(panel.spec.installedDate, nowMs),
        lifetimeEnergyKwh:  panel.lifetimeEnergyKwh,
        lastTickMs:         nowMs,
        missedTicks:        0,
        faultOverride:      null,
      });
    }
  }

  /* ── Read-only access ──────────────────────────────────────── */

  getPanelSpec(panelId: string): SolarPanel | undefined {
    return this.panels.find((p) => p.id === panelId);
  }

  getRuntimeState(panelId: string): PanelRuntimeState | undefined {
    return this.runtime.get(panelId);
  }

  getAllRuntimeStates(): PanelRuntimeState[] {
    return [...this.runtime.values()];
  }

  /* ── Tick: advance entire fleet by one poll interval ───────── */

  /**
   * Advance all panel fault states, soiling, and mutation events.
   * Call this once per simulated poll interval before generating snapshots.
   *
   * @param nowMs   Current simulated time in epoch milliseconds
   * @param weatherIsStorm  True if weather engine reports active storm
   */
  tick(nowMs: number, weatherIsStorm = false): void {
    for (const panel of this.panels) {
      const rs = this.runtime.get(panel.id)!;

      // Panels in Maintenance or permanently Offline skip mutation
      if (
        rs.status === PanelStatus.Maintenance ||
        (rs.status === PanelStatus.Offline && rs.faultOverride === FaultType.StringOpen)
      ) {
        rs.lastTickMs = nowMs;
        continue;
      }

      // Age update
      rs.ageDays = panelAgeInDays(panel.spec.installedDate, nowMs);

      // ── Soiling progression ────────────────────────────────
      if (!rs.soilingAsFault || rs.fault.faultType === FaultType.Soiling) {
        rs.soilingLevel = Math.min(1, rs.soilingLevel + rs.soilingRatePerTick);

        // Soiling crosses threshold → become fault
        if (
          rs.soilingLevel >= this.config.soilingFaultThreshold &&
          rs.fault.faultType === FaultType.None &&
          rs.faultOverride === null
        ) {
          rs.soilingAsFault = true;
          rs.fault = createFaultState(FaultType.Soiling, rs.soilingLevel);
        }

        // External cleaning event
        if (rs.soilingAsFault && rand() < this.config.cleaningProbability) {
          rs.soilingLevel   = 0;
          rs.soilingAsFault = false;
          rs.fault          = createFaultState(FaultType.None, 0);
        }
      }

      // ── Storm-induced weather fault ────────────────────────
      if (
        weatherIsStorm &&
        rs.fault.faultType === FaultType.None &&
        rs.faultOverride === null &&
        rand() < 0.0004
      ) {
        rs.fault  = createFaultState(FaultType.WeatherEvent, 0.5);
      }

      // ── Spontaneous fault recovery ─────────────────────────
      if (
        rs.fault.faultType !== FaultType.None &&
        rs.faultOverride === null &&
        checkSpontaneousRecovery(rs.fault)
      ) {
        rs.fault          = createFaultState(FaultType.None, 0);
        rs.soilingAsFault = false;
      }

      // ── Fault progression (worsen over time) ───────────────
      if (rs.fault.faultType !== FaultType.None && rs.faultOverride === null) {
        rs.fault = advanceFaultSeverity(rs.fault);
      }

      // ── Random new fault onset on healthy panels ───────────
      if (
        rs.fault.faultType === FaultType.None &&
        rs.faultOverride === null &&
        rand() < this.config.faultOnsetProbability
      ) {
        const newFault = pickRandom(this.config.randomFaultPool);
        rs.fault = createFaultState(newFault, 0.3 + rand() * 0.3);
      }

      // ── Update status from current fault ───────────────────
      rs.status     = statusFromFault(rs.fault.faultType);
      rs.lastTickMs = nowMs;
    }
  }

  /* ── Fault injection / override API ───────────────────────── */

  /**
   * Force a specific fault onto a panel.
   * The fault will not mutate until clearFaultOverride() is called.
   */
  injectFault(panelId: string, faultType: FaultType, severity = 0.8): void {
    const rs = this.runtime.get(panelId);
    if (!rs) return;
    rs.fault         = createFaultState(faultType, severity);
    rs.faultOverride = faultType;
    rs.status        = statusFromFault(faultType);
    if (faultType === FaultType.Soiling) {
      rs.soilingLevel   = severity;
      rs.soilingAsFault = true;
    }
  }

  /** Remove the fault override — panel resumes natural mutation */
  clearFaultOverride(panelId: string): void {
    const rs = this.runtime.get(panelId);
    if (!rs) return;
    rs.faultOverride = null;
    rs.fault         = createFaultState(FaultType.None, 0);
    rs.status        = PanelStatus.Online;
    rs.soilingAsFault = false;
  }

  /** Mark a panel as under maintenance (no snapshots generated) */
  setMaintenance(panelId: string, active: boolean): void {
    const rs = this.runtime.get(panelId);
    if (!rs) return;
    rs.status = active ? PanelStatus.Maintenance : statusFromFault(rs.fault.faultType);
  }

  /** Accumulate energy into lifetime total for a panel */
  addEnergy(panelId: string, energyKwh: number): void {
    const rs = this.runtime.get(panelId);
    if (rs) rs.lifetimeEnergyKwh += energyKwh;
  }

  /* ── Fleet-level aggregates ────────────────────────────────── */

  get fleetSize(): number {
    return this.panels.length;
  }

  get onlineCount(): number {
    return [...this.runtime.values()].filter((r) => r.status === PanelStatus.Online).length;
  }

  get faultCount(): number {
    return [...this.runtime.values()].filter((r) => r.status === PanelStatus.Fault).length;
  }

  get degradedCount(): number {
    return [...this.runtime.values()].filter((r) => r.status === PanelStatus.Degraded).length;
  }

  get offlineCount(): number {
    return [...this.runtime.values()].filter((r) => r.status === PanelStatus.Offline).length;
  }

  get maintenanceCount(): number {
    return [...this.runtime.values()].filter((r) => r.status === PanelStatus.Maintenance).length;
  }

  /**
   * Fleet health score 0–100.
   * 100 = all panels online, 0 = all offline/fault.
   */
  get healthScore(): number {
    const total   = this.fleetSize;
    if (total === 0) return 0;
    const weights = [...this.runtime.values()].reduce((sum, rs) => {
      switch (rs.status) {
        case PanelStatus.Online:      return sum + 1.0;
        case PanelStatus.Degraded:    return sum + 0.6;
        case PanelStatus.Fault:       return sum + 0.2;
        case PanelStatus.Maintenance: return sum + 0.5;
        case PanelStatus.Offline:     return sum + 0.0;
        default:                      return sum + 0.3;
      }
    }, 0);
    return Math.round((weights / total) * 100);
  }

  /** Summary snapshot of fleet state (no snapshot data) */
  getFleetSummary() {
    return {
      total:       this.fleetSize,
      online:      this.onlineCount,
      degraded:    this.degradedCount,
      fault:       this.faultCount,
      offline:     this.offlineCount,
      maintenance: this.maintenanceCount,
      healthScore: this.healthScore,
      faultPanels: [...this.runtime.values()]
        .filter((r) => r.fault.faultType !== FaultType.None)
        .map((r) => ({
          panelId:  r.panelId,
          fault:    r.fault.faultType,
          severity: r.fault.severity,
          status:   r.status,
        })),
    };
  }
}
