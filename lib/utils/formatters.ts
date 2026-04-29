/**
 * lib/utils/formatters.ts
 * ─────────────────────────────────────────────────────────────
 * Formatting utilities for all domain values used in the UI:
 *  - Power & energy values (W, kW, kWh, MWh)
 *  - Temperature, voltage, current
 *  - Percentages and ratios
 *  - Timestamps and relative time
 *  - Fault / status display labels
 *  - CSV row serialisation
 * ─────────────────────────────────────────────────────────────
 */

import { formatDistanceToNow, format, parseISO, differenceInDays } from 'date-fns';
import { FaultType, PanelStatus, AlertSeverity } from '@/types/panel';

/* ══════════════════════════════════════════════════════════════
   POWER & ENERGY
   ══════════════════════════════════════════════════════════════ */

/**
 * Format watts with auto-scaling to kW or MW.
 * @example formatPower(18450) → "18.5 kW"
 */
export function formatPower(watts: number, decimals = 1): string {
  if (Math.abs(watts) >= 1_000_000) {
    return `${(watts / 1_000_000).toFixed(decimals)} MW`;
  }
  if (Math.abs(watts) >= 1_000) {
    return `${(watts / 1_000).toFixed(decimals)} kW`;
  }
  return `${watts.toFixed(decimals)} W`;
}

/**
 * Format watt-hours with auto-scaling to kWh or MWh.
 * @example formatEnergy(147600) → "147.6 kWh"
 */
export function formatEnergy(wattHours: number, decimals = 1): string {
  if (Math.abs(wattHours) >= 1_000_000) {
    return `${(wattHours / 1_000_000).toFixed(decimals)} MWh`;
  }
  if (Math.abs(wattHours) >= 1_000) {
    return `${(wattHours / 1_000).toFixed(decimals)} kWh`;
  }
  return `${wattHours.toFixed(decimals)} Wh`;
}

/**
 * Format kilowatt-hours — explicit kWh input.
 * @example formatKwh(147.6) → "147.6 kWh"
 */
export function formatKwh(kwh: number, decimals = 1): string {
  if (Math.abs(kwh) >= 1_000) {
    return `${(kwh / 1_000).toFixed(decimals)} MWh`;
  }
  return `${kwh.toFixed(decimals)} kWh`;
}

/** Format kilowatts. */
export function formatKw(kw: number, decimals = 1): string {
  return `${kw.toFixed(decimals)} kW`;
}

/* ══════════════════════════════════════════════════════════════
   ELECTRICAL
   ══════════════════════════════════════════════════════════════ */

/** @example formatVoltage(41.6) → "41.6 V" */
export function formatVoltage(volts: number, decimals = 1): string {
  return `${volts.toFixed(decimals)} V`;
}

/** @example formatCurrent(9.62) → "9.62 A" */
export function formatCurrent(amps: number, decimals = 2): string {
  return `${amps.toFixed(decimals)} A`;
}

/** @example formatResistance(2.1) → "2.1 MΩ" */
export function formatResistance(megaOhms: number, decimals = 1): string {
  return `${megaOhms.toFixed(decimals)} MΩ`;
}

/* ══════════════════════════════════════════════════════════════
   TEMPERATURE & ENVIRONMENT
   ══════════════════════════════════════════════════════════════ */

/** @example formatTemp(42.3) → "42.3 °C" */
export function formatTemp(celsius: number, decimals = 1): string {
  return `${celsius.toFixed(decimals)} °C`;
}

/** @example formatIrradiance(924) → "924 W/m²" */
export function formatIrradiance(wm2: number, decimals = 0): string {
  return `${wm2.toFixed(decimals)} W/m²`;
}

/** @example formatWindSpeed(4.2) → "4.2 m/s" */
export function formatWindSpeed(ms: number, decimals = 1): string {
  return `${ms.toFixed(decimals)} m/s`;
}

/* ══════════════════════════════════════════════════════════════
   RATIOS & PERCENTAGES
   ══════════════════════════════════════════════════════════════ */

/**
 * Format a 0–1 ratio as a percentage string.
 * @example formatPercent(0.942) → "94.2%"
 */
export function formatPercent(ratio: number, decimals = 1): string {
  return `${(ratio * 100).toFixed(decimals)}%`;
}

/**
 * Format a value already expressed as a percentage (0–100).
 * @example formatPct(94.2) → "94.2%"
 */
export function formatPct(pct: number, decimals = 1): string {
  return `${pct.toFixed(decimals)}%`;
}

/**
 * Format an AI confidence score as a percentage with colour hint.
 */
export function formatConfidence(score: number): { label: string; color: 'energy' | 'solar' | 'fault' } {
  const label = formatPercent(score);
  const color = score >= 0.8 ? 'fault' : score >= 0.5 ? 'solar' : 'energy';
  return { label, color };
}

/** Format performance ratio with colour thresholds. */
export function formatPerformanceRatio(
  pr: number,
): { label: string; color: 'energy' | 'solar' | 'fault' } {
  const label = formatPercent(pr);
  const color = pr >= 0.85 ? 'energy' : pr >= 0.70 ? 'solar' : 'fault';
  return { label, color };
}

/* ══════════════════════════════════════════════════════════════
   TIMESTAMPS
   ══════════════════════════════════════════════════════════════ */

/**
 * Format an ISO 8601 string to a readable local date/time.
 * @example formatDateTime('2026-04-29T08:22:00Z') → "29 Apr 2026, 08:22"
 */
export function formatDateTime(iso: string): string {
  try {
    return format(parseISO(iso), 'd MMM yyyy, HH:mm');
  } catch {
    return iso;
  }
}

/** Date only. */
export function formatDate(iso: string): string {
  try {
    return format(parseISO(iso), 'd MMM yyyy');
  } catch {
    return iso;
  }
}

/** Time only (HH:mm:ss). */
export function formatTime(iso: string): string {
  try {
    return format(parseISO(iso), 'HH:mm:ss');
  } catch {
    return iso;
  }
}

/**
 * Human-readable relative time.
 * @example formatRelativeTime('2026-04-29T08:20:00Z') → "2 minutes ago"
 */
export function formatRelativeTime(iso: string): string {
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true });
  } catch {
    return iso;
  }
}

/**
 * Format a milliseconds duration.
 * @example formatDurationMs(90500) → "1m 30s"
 */
export function formatDurationMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/**
 * Panel age in days from install date.
 */
export function panelAgeDays(installedDate: string): number {
  try {
    return differenceInDays(new Date(), parseISO(installedDate));
  } catch {
    return 0;
  }
}

/* ══════════════════════════════════════════════════════════════
   DOMAIN LABEL MAPS
   ══════════════════════════════════════════════════════════════ */

/** Display label for PanelStatus enum values */
export const PANEL_STATUS_LABEL: Record<PanelStatus, string> = {
  [PanelStatus.Online]:      'Online',
  [PanelStatus.Degraded]:    'Degraded',
  [PanelStatus.Fault]:       'Fault',
  [PanelStatus.Offline]:     'Offline',
  [PanelStatus.Maintenance]: 'Maintenance',
  [PanelStatus.Unknown]:     'Unknown',
};

/** Display label for FaultType enum values */
export const FAULT_TYPE_LABEL: Record<FaultType, string> = {
  [FaultType.None]:          'Healthy',
  [FaultType.Soiling]:       'Soiling',
  [FaultType.Shading]:       'Shading',
  [FaultType.MicroCrack]:    'Micro-Crack',
  [FaultType.HotSpot]:       'Hot-Spot',
  [FaultType.PIDEffect]:     'PID Effect',
  [FaultType.BypassDiode]:   'Bypass Diode',
  [FaultType.StringOpen]:    'String Open',
  [FaultType.StringShort]:   'String Short',
  [FaultType.Delamination]:  'Delamination',
  [FaultType.SnailTrail]:    'Snail Trail',
  [FaultType.InverterFault]: 'Inverter Fault',
  [FaultType.WeatherEvent]:  'Weather Event',
  [FaultType.Unknown]:       'Unknown Fault',
};

/** Short description for FaultType — used in tooltips */
export const FAULT_TYPE_DESCRIPTION: Record<FaultType, string> = {
  [FaultType.None]:          'No fault detected — panel operating normally.',
  [FaultType.Soiling]:       'Dust, bird droppings or debris reducing light absorption.',
  [FaultType.Shading]:       'Partial shadow from nearby obstruction causing string clipping.',
  [FaultType.MicroCrack]:    'Physical cell fracture reducing active area.',
  [FaultType.HotSpot]:       'Localised temperature anomaly indicating cell stress.',
  [FaultType.PIDEffect]:     'Potential-induced degradation — leakage current reducing output.',
  [FaultType.BypassDiode]:   'Failed bypass diode — shaded cells cannot be bypassed.',
  [FaultType.StringOpen]:    'Open circuit in string — one or more connections broken.',
  [FaultType.StringShort]:   'Short circuit detected across panel string.',
  [FaultType.Delamination]:  'Encapsulant or glass separation causing moisture ingress.',
  [FaultType.SnailTrail]:    'Silver paste oxidation causing discolouration and resistance.',
  [FaultType.InverterFault]: 'Fault originating in the connected inverter.',
  [FaultType.WeatherEvent]:  'Damage or output loss due to weather (storm, hail, snow).',
  [FaultType.Unknown]:       'Fault present but root cause not yet determined.',
};

export const ALERT_SEVERITY_LABEL: Record<AlertSeverity, string> = {
  [AlertSeverity.Critical]: 'Critical',
  [AlertSeverity.Warning]:  'Warning',
  [AlertSeverity.Info]:     'Info',
};

/* ══════════════════════════════════════════════════════════════
   NUMBER FORMATTING
   ══════════════════════════════════════════════════════════════ */

/**
 * Format a number with thousands separators and fixed decimals.
 * @example formatNumber(147600, 0) → "147,600"
 */
export function formatNumber(n: number, decimals = 0): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format a signed delta value with + or − prefix.
 * @example formatDelta(2.3) → "+2.3%"   formatDelta(-1.1) → "−1.1%"
 */
export function formatDelta(value: number, unit = '%', decimals = 1): string {
  const prefix = value >= 0 ? '+' : '−';
  return `${prefix}${Math.abs(value).toFixed(decimals)}${unit}`;
}

/* ══════════════════════════════════════════════════════════════
   CSV UTILITIES
   ══════════════════════════════════════════════════════════════ */

/**
 * Serialise a plain object to a CSV row string.
 * Values are escaped per RFC 4180 (double-quote wrapping when needed).
 */
export function objectToCsvRow(obj: Record<string, unknown>): string {
  return Object.values(obj)
    .map((v) => {
      const str = v === null || v === undefined ? '' : String(v);
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    })
    .join(',');
}

/**
 * Build a CSV header line from the keys of a plain object.
 */
export function objectToCsvHeader(obj: Record<string, unknown>): string {
  return Object.keys(obj).join(',');
}

/**
 * Convert an array of objects to a complete CSV string with header.
 */
export function arrayToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const header = objectToCsvHeader(rows[0]);
  const body   = rows.map(objectToCsvRow).join('\n');
  return `${header}\n${body}`;
}

/**
 * Parse a CSV string back into an array of string-keyed records.
 * Handles double-quoted fields per RFC 4180.
 */
export function parseCsv(csv: string): Record<string, string>[] {
  // Normalise Windows (CRLF) and old Mac (CR) line endings to LF
  const normalised = csv.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalised.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).filter((l) => l.trim().length > 0).map((line) => {
    const values = parseCsvLine(line);
    return Object.fromEntries(headers.map((h, i) => [h.trim(), (values[i] ?? '').trim()]));
  });
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  // Strip trailing \r from line (handles CRLF that slipped through)
  const cleanLine = line.replace(/\r$/, '');
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleanLine.length; i++) {
    const char = cleanLine[i];
    if (char === '"') {
      if (inQuotes && cleanLine[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}
