/**
 * types/panel.ts
 * ─────────────────────────────────────────────────────────────
 * Core domain types for solar panel entities, operational
 * status, fault classification, and alert objects.
 *
 * These types are the single source of truth for:
 *  - UI rendering (dashboard, panel grid, alert list)
 *  - CSV training row serialisation (see types/ai.ts)
 *  - Digital twin mirroring (see types/twin.ts)
 *  - Zod validation schemas (see lib/utils/validators.ts)
 * ─────────────────────────────────────────────────────────────
 */

/* ══════════════════════════════════════════════════════════════
   ENUMS
   ══════════════════════════════════════════════════════════════ */

/** Operational status of an individual panel */
export enum PanelStatus {
  /** Producing within normal bounds */
  Online     = 'online',
  /** Below-threshold output — degradation suspected */
  Degraded   = 'degraded',
  /** Actively reporting a fault; requires intervention */
  Fault      = 'fault',
  /** Not communicating / not reachable */
  Offline    = 'offline',
  /** Intentionally taken out of service */
  Maintenance = 'maintenance',
  /** Unknown / newly provisioned */
  Unknown    = 'unknown',
}

/** Root-cause fault classification — used by AI model as label class */
export enum FaultType {
  None          = 'none',
  Soiling       = 'soiling',          // dust / dirt accumulation
  Shading       = 'shading',          // partial shadow from obstruction
  MicroCrack    = 'micro_crack',      // physical cell fracture
  HotSpot       = 'hot_spot',         // localised thermal anomaly
  PIDEffect     = 'pid_effect',       // potential-induced degradation
  BypassDiode   = 'bypass_diode',     // failed bypass diode
  StringOpen    = 'string_open',      // open circuit in string
  StringShort   = 'string_short',     // short circuit in string
  Delamination  = 'delamination',     // EVA/glass separation
  SnailTrail    = 'snail_trail',      // silver paste oxidation
  InverterFault = 'inverter_fault',   // upstream inverter issue
  WeatherEvent  = 'weather_event',    // storm / hail / bird strike
  Unknown       = 'unknown_fault',
}

/** Alert severity — matches badge variants in Navbar and Badge components */
export enum AlertSeverity {
  Critical = 'critical',
  Warning  = 'warning',
  Info     = 'info',
}

/** Lifecycle state of an alert */
export enum AlertStatus {
  Active       = 'active',
  Acknowledged = 'acknowledged',
  Resolved     = 'resolved',
  Suppressed   = 'suppressed',
}

/** Orientation of a panel in the site layout */
export enum PanelOrientation {
  South     = 'S',
  SouthEast = 'SE',
  SouthWest = 'SW',
  East      = 'E',
  West      = 'W',
  Flat      = 'flat',
}

/** Panel technology/cell type */
export enum PanelTechnology {
  Monocrystalline   = 'mono-PERC',
  Polycrystalline   = 'poly',
  HalfCell          = 'half-cell',
  Bifacial          = 'bifacial',
  CIGS              = 'CIGS',
  CdTe              = 'CdTe',
}

/* ══════════════════════════════════════════════════════════════
   CORE PANEL ENTITY
   ══════════════════════════════════════════════════════════════ */

/** Geographic / physical position within the site layout */
export interface PanelPosition {
  /** Row index in the panel array (0-based) */
  row: number;
  /** Column index in the panel array (0-based) */
  col: number;
  /** Tilt angle in degrees from horizontal */
  tiltDeg: number;
  /** Compass orientation */
  orientation: PanelOrientation;
  /** Optional GPS coordinates */
  lat?: number;
  lon?: number;
}

/** Manufacturer / hardware specifications */
export interface PanelSpec {
  manufacturer: string;
  model: string;
  technology: PanelTechnology;
  /** Rated peak power in Watts (STC) */
  ratedPowerW: number;
  /** Open-circuit voltage at STC */
  vocV: number;
  /** Short-circuit current at STC */
  iscA: number;
  /** Max power voltage at STC */
  vmpV: number;
  /** Max power current at STC */
  impA: number;
  /** Panel efficiency at STC (0–1) */
  efficiencyRating: number;
  /** Temperature coefficient of power (%/°C) */
  tempCoefficientPct: number;
  /** NOCT in °C */
  noctDegC: number;
  /** Dimensions in mm: [width, height, depth] */
  dimensionsMm: [number, number, number];
  /** Weight in kg */
  weightKg: number;
  /** Warranty period in years */
  warrantyYears: number;
  installedDate: string; // ISO 8601
}

/** Full solar panel entity */
export interface SolarPanel {
  /** Unique stable identifier e.g. "PANEL-001" */
  id: string;
  /** Human-readable label e.g. "P-01" */
  label: string;
  /** Which inverter this panel (or its string) feeds */
  inverterId: string;
  /** String number within the inverter */
  stringNumber: number;
  /** Panel position within that string */
  positionInString: number;
  /** Current operational status */
  status: PanelStatus;
  /** Current primary fault (if any) */
  faultType: FaultType;
  position: PanelPosition;
  spec: PanelSpec;
  /** Cumulative lifetime energy generated in kWh */
  lifetimeEnergyKwh: number;
  /** Timestamp of last successful telemetry read (ISO 8601) */
  lastSeenAt: string;
  /** Tags for grouping / filtering */
  tags: string[];
  /** User-visible notes */
  notes?: string;
}

/* ══════════════════════════════════════════════════════════════
   ALERT ENTITY
   ══════════════════════════════════════════════════════════════ */

export interface PanelAlert {
  id: string;
  panelId: string;
  /** null = system-level alert */
  inverterId: string | null;
  severity: AlertSeverity;
  status: AlertStatus;
  faultType: FaultType;
  title: string;
  detail: string;
  /** Recommended corrective action */
  recommendation: string;
  /** ISO 8601 — when the alert was first triggered */
  triggeredAt: string;
  /** ISO 8601 — when acknowledged (null if not yet acknowledged) */
  acknowledgedAt: string | null;
  /** ISO 8601 — when resolved (null if still active) */
  resolvedAt: string | null;
  /** User who acknowledged / resolved */
  actionBy: string | null;
  /** AI confidence score that triggered this alert (0–1) */
  aiConfidence: number | null;
  /** Prediction model version that produced this alert */
  modelVersion: string | null;
}

/* ══════════════════════════════════════════════════════════════
   ADMIN COMMAND OBJECT
   Used to send control instructions to hardware or simulator.
   ══════════════════════════════════════════════════════════════ */

export enum AdminCommandType {
  ResetPanel        = 'reset_panel',
  ForceScan         = 'force_scan',
  AcknowledgeAlert  = 'acknowledge_alert',
  DisablePanel      = 'disable_panel',
  EnablePanel       = 'enable_panel',
  SetMaintenanceMode = 'set_maintenance_mode',
  ClearFaultFlag    = 'clear_fault_flag',
  TriggerCalibration = 'trigger_calibration',
  ExportLogs        = 'export_logs',
}

export interface AdminCommand {
  id: string;
  type: AdminCommandType;
  /** Target panel ID — null for system-wide commands */
  targetPanelId: string | null;
  /** Arbitrary key/value payload for the command */
  payload: Record<string, unknown>;
  /** ISO 8601 */
  issuedAt: string;
  issuedBy: string;
  /** null = pending / not yet executed */
  executedAt: string | null;
  success: boolean | null;
  errorMessage: string | null;
}
