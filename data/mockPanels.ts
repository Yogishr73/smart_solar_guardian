/**
 * data/mockPanels.ts
 * ─────────────────────────────────────────────────────────────
 * Seed data: 20 realistic solar panels with full SolarPanel
 * entity shape. Used by the simulator, tests, Storybook, and
 * the development dashboard when no live API is available.
 *
 * Layout: 4-row × 5-column array on a south-facing rooftop.
 * Two inverter strings of 10 panels each.
 * ─────────────────────────────────────────────────────────────
 */

import {
  type SolarPanel,
  PanelStatus,
  FaultType,
  PanelOrientation,
  PanelTechnology,
  AlertSeverity,
  AlertStatus,
  type PanelAlert,
} from '@/types/panel';

/* ══════════════════════════════════════════════════════════════
   SHARED SPECS
   Two panel hardware models used across the farm.
   ══════════════════════════════════════════════════════════════ */

const SPEC_MONO_PERC = {
  manufacturer:       'SunPower',
  model:              'SPR-MAX3-400',
  technology:         PanelTechnology.Monocrystalline,
  ratedPowerW:        400,
  vocV:               49.1,
  iscA:               10.53,
  vmpV:               41.6,
  impA:               9.62,
  efficiencyRating:   0.224,
  tempCoefficientPct: -0.29,
  noctDegC:           45,
  dimensionsMm:       [1690, 1046, 40] as [number, number, number],
  weightKg:           19.0,
  warrantyYears:      25,
} as const;

const SPEC_HALF_CELL = {
  manufacturer:       'LONGi',
  model:              'Hi-MO6 LR5-54HTH-420M',
  technology:         PanelTechnology.HalfCell,
  ratedPowerW:        420,
  vocV:               51.3,
  iscA:               10.82,
  vmpV:               43.5,
  impA:               9.66,
  efficiencyRating:   0.215,
  tempCoefficientPct: -0.35,
  noctDegC:           43,
  dimensionsMm:       [1722, 1134, 30] as [number, number, number],
  weightKg:           21.3,
  warrantyYears:      30,
} as const;

/* ══════════════════════════════════════════════════════════════
   HELPER BUILDER
   ══════════════════════════════════════════════════════════════ */

function buildPanel(
  index: number,                                         // 1-based
  overrides: Partial<SolarPanel> = {},
): SolarPanel {
  const id      = `PANEL-${String(index).padStart(3, '0')}`;
  const label   = `P-${String(index).padStart(2, '0')}`;
  const row     = Math.floor((index - 1) / 5);          // 0–3
  const col     = (index - 1) % 5;                      // 0–4
  const isStringA = index <= 10;
  const inverterId = isStringA ? 'INV-001' : 'INV-002';
  const posInString = isStringA ? index : index - 10;

  // Alternate spec between panels for variety
  const spec = index % 3 === 0 ? SPEC_HALF_CELL : SPEC_MONO_PERC;

  // Stagger install dates: Q1 2022 – Q4 2023
  const installYear  = index <= 10 ? 2022 : 2023;
  const installMonth = String(((index - 1) % 4) + 1).padStart(2, '0');
  const installedDate = `${installYear}-${installMonth}-15`;

  const lifetimeBase = 3200 + index * 87.4;             // realistic Wh variation

  return {
    id,
    label,
    inverterId,
    stringNumber:     isStringA ? 1 : 2,
    positionInString: posInString,
    status:           PanelStatus.Online,
    faultType:        FaultType.None,
    position: {
      row,
      col,
      tiltDeg:     22,
      orientation: PanelOrientation.South,
      lat:         18.5204 + row * 0.0001,
      lon:         73.8567 + col * 0.0001,
    },
    spec: { ...spec, installedDate },
    lifetimeEnergyKwh: parseFloat(lifetimeBase.toFixed(1)),
    lastSeenAt:        new Date(Date.now() - 1800 * index).toISOString(),
    tags:              [isStringA ? 'string-A' : 'string-B', `row-${row}`],
    notes:             '',
    ...overrides,
  };
}

/* ══════════════════════════════════════════════════════════════
   SEED PANELS — 20 panels with realistic statuses & faults
   ══════════════════════════════════════════════════════════════ */

export const MOCK_PANELS: SolarPanel[] = [
  /* ── String A: Panels 1–10 ── */
  buildPanel(1),
  buildPanel(2),
  buildPanel(3),
  buildPanel(4, {
    status:    PanelStatus.Degraded,
    faultType: FaultType.Soiling,
    notes:     'Module surface cleaning overdue — last cleaned 90 days ago.',
  }),
  buildPanel(5),
  buildPanel(6),
  buildPanel(7, {
    status:    PanelStatus.Fault,
    faultType: FaultType.MicroCrack,
    notes:     'Micro-crack confirmed by thermal imaging on 2026-03-15. Replacement pending.',
    tags:      ['string-A', 'row-1', 'priority-high'],
  }),
  buildPanel(8),
  buildPanel(9),
  buildPanel(10, {
    status:    PanelStatus.Degraded,
    faultType: FaultType.Shading,
    notes:     'Partial shading from new HVAC unit installed on adjacent roof section.',
  }),

  /* ── String B: Panels 11–20 ── */
  buildPanel(11),
  buildPanel(12, {
    status:    PanelStatus.Fault,
    faultType: FaultType.HotSpot,
    notes:     'Hot-spot detected at cell row 3. AI anomaly score: 0.91. Alert auto-raised.',
    tags:      ['string-B', 'row-2', 'priority-high'],
  }),
  buildPanel(13),
  buildPanel(14),
  buildPanel(15, {
    status:    PanelStatus.Degraded,
    faultType: FaultType.PIDEffect,
    notes:     'PID suspected — insulation resistance dropped to 2.1 MΩ. Trending downward.',
  }),
  buildPanel(16, {
    status:    PanelStatus.Degraded,
    faultType: FaultType.Soiling,
    notes:     'Bird droppings on upper-left corner. Spot cleaning scheduled.',
  }),
  buildPanel(17),
  buildPanel(18),
  buildPanel(19, {
    status:    PanelStatus.Offline,
    faultType: FaultType.StringOpen,
    notes:     'Communication lost after storm event on 2026-04-12. Open circuit suspected.',
    tags:      ['string-B', 'row-3', 'storm-damaged'],
  }),
  buildPanel(20, {
    status:    PanelStatus.Maintenance,
    faultType: FaultType.None,
    notes:     'Taken offline for scheduled annual inspection and connector re-torquing.',
    tags:      ['string-B', 'row-3', 'maintenance-scheduled'],
  }),
];

/* ══════════════════════════════════════════════════════════════
   DERIVED LOOK-UPS
   ══════════════════════════════════════════════════════════════ */

/** O(1) panel lookup by ID */
export const MOCK_PANELS_BY_ID: Record<string, SolarPanel> =
  Object.fromEntries(MOCK_PANELS.map((p) => [p.id, p]));

/** Panels currently reporting a fault or degradation */
export const MOCK_FAULT_PANELS: SolarPanel[] = MOCK_PANELS.filter(
  (p) => p.status === PanelStatus.Fault || p.status === PanelStatus.Degraded,
);

/** Panels that are fully online and healthy */
export const MOCK_HEALTHY_PANELS: SolarPanel[] = MOCK_PANELS.filter(
  (p) => p.status === PanelStatus.Online,
);

/** Quick counts */
export const MOCK_PANEL_COUNTS = {
  total:       MOCK_PANELS.length,
  online:      MOCK_PANELS.filter((p) => p.status === PanelStatus.Online).length,
  degraded:    MOCK_PANELS.filter((p) => p.status === PanelStatus.Degraded).length,
  fault:       MOCK_PANELS.filter((p) => p.status === PanelStatus.Fault).length,
  offline:     MOCK_PANELS.filter((p) => p.status === PanelStatus.Offline).length,
  maintenance: MOCK_PANELS.filter((p) => p.status === PanelStatus.Maintenance).length,
} as const;

/* ══════════════════════════════════════════════════════════════
   MOCK ALERTS
   Pre-seeded alert objects matching the faulted panels above.
   ══════════════════════════════════════════════════════════════ */

export const MOCK_ALERTS: PanelAlert[] = [
  {
    id:             'ALERT-001',
    panelId:        'PANEL-007',
    inverterId:     'INV-001',
    severity:       AlertSeverity.Critical,
    status:         AlertStatus.Active,
    faultType:      FaultType.MicroCrack,
    title:          'Panel P-07 — Micro-Crack Detected',
    detail:         'Output dropped to 38% of rated capacity. Thermal imaging shows cell fracture pattern at row 4. Performance ratio: 0.41.',
    recommendation: 'Schedule physical inspection within 24 hours. Consider bypass until replacement is arranged.',
    triggeredAt:    '2026-04-29T04:22:00Z',
    acknowledgedAt: null,
    resolvedAt:     null,
    actionBy:       null,
    aiConfidence:   0.94,
    modelVersion:   '2.4.1',
  },
  {
    id:             'ALERT-002',
    panelId:        'PANEL-012',
    inverterId:     'INV-002',
    severity:       AlertSeverity.Critical,
    status:         AlertStatus.Acknowledged,
    faultType:      FaultType.HotSpot,
    title:          'Panel P-12 — Hot-Spot Event',
    detail:         'Cell temperature delta of 28 °C above baseline detected. Hot-spot temperature: 74 °C. Anomaly score: 0.91.',
    recommendation: 'Isolate panel. Inspect for cracked cell, soiling concentration, or bypass diode failure.',
    triggeredAt:    '2026-04-29T03:10:00Z',
    acknowledgedAt: '2026-04-29T03:45:00Z',
    resolvedAt:     null,
    actionBy:       'operator@ssg.io',
    aiConfidence:   0.91,
    modelVersion:   '2.4.1',
  },
  {
    id:             'ALERT-003',
    panelId:        'PANEL-019',
    inverterId:     'INV-002',
    severity:       AlertSeverity.Critical,
    status:         AlertStatus.Active,
    faultType:      FaultType.StringOpen,
    title:          'Panel P-19 — Communication Lost / Open Circuit',
    detail:         'No telemetry received for 4+ hours. Last known voltage: 0 V. Possible storm damage from 2026-04-12 event.',
    recommendation: 'Physical inspection required. Check MC4 connectors and string wiring.',
    triggeredAt:    '2026-04-12T18:45:00Z',
    acknowledgedAt: '2026-04-13T09:00:00Z',
    resolvedAt:     null,
    actionBy:       'engineer@ssg.io',
    aiConfidence:   null,
    modelVersion:   null,
  },
  {
    id:             'ALERT-004',
    panelId:        'PANEL-004',
    inverterId:     'INV-001',
    severity:       AlertSeverity.Warning,
    status:         AlertStatus.Active,
    faultType:      FaultType.Soiling,
    title:          'Panel P-04 — Soiling Detected',
    detail:         'Performance ratio fell to 0.78 despite adequate irradiance. Estimated soiling loss: 22%. Last cleaning: 90 days ago.',
    recommendation: 'Schedule module cleaning. Expected recovery to PR > 0.92 after cleaning.',
    triggeredAt:    '2026-04-28T11:00:00Z',
    acknowledgedAt: null,
    resolvedAt:     null,
    actionBy:       null,
    aiConfidence:   0.78,
    modelVersion:   '2.4.1',
  },
  {
    id:             'ALERT-005',
    panelId:        'PANEL-015',
    inverterId:     'INV-002',
    severity:       AlertSeverity.Warning,
    status:         AlertStatus.Active,
    faultType:      FaultType.PIDEffect,
    title:          'Panel P-15 — PID Suspected',
    detail:         'Insulation resistance trending down: 8.4 → 2.1 MΩ over 14 days. Voltage mismatch pattern in string B.',
    recommendation: 'Increase system voltage above 650 V DC to reverse early-stage PID. Monitor daily.',
    triggeredAt:    '2026-04-27T08:30:00Z',
    acknowledgedAt: null,
    resolvedAt:     null,
    actionBy:       null,
    aiConfidence:   0.82,
    modelVersion:   '2.4.1',
  },
  {
    id:             'ALERT-006',
    panelId:        'PANEL-010',
    inverterId:     'INV-001',
    severity:       AlertSeverity.Warning,
    status:         AlertStatus.Acknowledged,
    faultType:      FaultType.Shading,
    title:          'Panel P-10 — Partial Shading',
    detail:         'New HVAC obstruction causing 3–4 hours of daily shading. String clipping reducing yield by ~18%.',
    recommendation: 'Consider repositioning HVAC unit or installing additional bypass diodes for affected cells.',
    triggeredAt:    '2026-04-20T13:15:00Z',
    acknowledgedAt: '2026-04-20T14:00:00Z',
    resolvedAt:     null,
    actionBy:       'admin@ssg.io',
    aiConfidence:   0.87,
    modelVersion:   '2.4.1',
  },
  {
    id:             'ALERT-007',
    panelId:        'PANEL-003',
    inverterId:     'INV-001',
    severity:       AlertSeverity.Info,
    status:         AlertStatus.Resolved,
    faultType:      FaultType.None,
    title:          'Panel P-03 — Connection Restored',
    detail:         'Brief communication interruption (11 minutes) resolved. Data gap filled by interpolation.',
    recommendation: 'No action required. Monitor for recurrence.',
    triggeredAt:    '2026-04-28T22:10:00Z',
    acknowledgedAt: '2026-04-28T22:10:00Z',
    resolvedAt:     '2026-04-28T22:21:00Z',
    actionBy:       'system',
    aiConfidence:   null,
    modelVersion:   null,
  },
];

/** Alerts look-up by panel ID */
export const MOCK_ALERTS_BY_PANEL_ID: Record<string, PanelAlert[]> =
  MOCK_ALERTS.reduce<Record<string, PanelAlert[]>>((acc, alert) => {
    acc[alert.panelId] = acc[alert.panelId] ?? [];
    acc[alert.panelId].push(alert);
    return acc;
  }, {});

/** Active (non-resolved) alerts */
export const MOCK_ACTIVE_ALERTS: PanelAlert[] = MOCK_ALERTS.filter(
  (a) => a.status !== AlertStatus.Resolved,
);
