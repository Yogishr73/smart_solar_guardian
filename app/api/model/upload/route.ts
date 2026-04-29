/**
 * app/api/model/upload/route.ts
 * POST /api/model/upload  (multipart/form-data)
 *
 * Accepts both the exact internal 37-column schema AND generic real-world
 * solar monitoring CSVs via a tolerant alias-normalisation layer.
 *
 * Generic CSVs only need a few key columns (e.g. power, voltage, temperature,
 * irradiance). All other fields are safely synthesized with defaults.
 */

import { type NextRequest }   from 'next/server';
import { trainModelFromRows } from '@/lib/ai/csvTrainer';
import { setModel }           from '@/lib/server/bootstrap';
import { FaultType }          from '@/types/panel';
import type { CsvTrainingRow } from '@/types/sensor';
import { POLL_INTERVAL_MS, FAULT_CLASS_INDEX, FAULT_CLASS_COUNT } from '@/lib/utils/constants';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/* ── Response helpers ──────────────────────────────────────── */

function ok<T>(data: T, extra: Record<string, unknown> = {}): Response {
  return Response.json({
    data,
    meta: { computedAt: new Date().toISOString(), pollIntervalMs: POLL_INTERVAL_MS, ...extra },
  });
}

function err(status: number, message: string, detail?: unknown): Response {
  return Response.json({ error: message, detail }, { status });
}

/* ── CSV parser (CRLF-safe, quoted-field-aware) ─────────────── */

function parseCsvText(csv: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines    = csv.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length < 2) return { headers: [], rows: [] };

  const splitLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === ',' && !inQ) { result.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    result.push(cur.trim());
    return result;
  };

  const headers = splitLine(nonEmpty[0]);
  const rows    = nonEmpty.slice(1).map((line) => {
    const vals = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ''; });
    return row;
  });
  return { headers, rows };
}

/* ══════════════════════════════════════════════════════════════
   TOLERANT ALIAS MAPPER
   Maps common real-world column names → internal schema names.
   Case-insensitive, underscore/space/hyphen normalized.
   ══════════════════════════════════════════════════════════════ */

/** Normalize a header string: lowercase, replace spaces/hyphens with underscores, strip units in parens */
function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[\s\-]+/g, '_').replace(/\([^)]*\)/g, '').replace(/_+/g, '_').trim();
}

/** Maps normalized source header → internal CsvTrainingRow key */
const ALIAS_MAP: Record<string, string> = {
  // timestamps
  'timestamp': 'timestamp',
  'date': 'timestamp',
  'time': 'timestamp',
  'datetime': 'timestamp',
  'recorded_at': 'timestamp',
  'ts': 'timestamp',
  // panel id
  'panel_id': 'panel_id',
  'id': 'panel_id',
  'panel': 'panel_id',
  'device_id': 'panel_id',
  'sensor_id': 'panel_id',
  'module_id': 'panel_id',
  // voltage
  'voltage_dc_v': 'voltage_dc_v',
  'voltage': 'voltage_dc_v',
  'vdc': 'voltage_dc_v',
  'v_dc': 'voltage_dc_v',
  'pv_voltage': 'voltage_dc_v',
  'dc_voltage': 'voltage_dc_v',
  'u_dc': 'voltage_dc_v',
  // current
  'current_dc_a': 'current_dc_a',
  'current': 'current_dc_a',
  'idc': 'current_dc_a',
  'i_dc': 'current_dc_a',
  'dc_current': 'current_dc_a',
  'pv_current': 'current_dc_a',
  // power
  'power_dc_w': 'power_dc_w',
  'power': 'power_dc_w',
  'power_w': 'power_dc_w',
  'pdc': 'power_dc_w',
  'p_dc': 'power_dc_w',
  'dc_power': 'power_dc_w',
  'pv_power': 'power_dc_w',
  'output_power': 'power_dc_w',
  'watt': 'power_dc_w',
  // temperature
  'cell_temp_c': 'cell_temp_c',
  'cell_temperature': 'cell_temp_c',
  'module_temp': 'cell_temp_c',
  'panel_temp': 'cell_temp_c',
  'temperature': 'cell_temp_c',
  'temp': 'cell_temp_c',
  'pv_temp': 'cell_temp_c',
  't_cell': 'cell_temp_c',
  'tcell': 'cell_temp_c',
  // ambient temperature
  'ambient_temp_c': 'ambient_temp_c',
  'ambient_temp': 'ambient_temp_c',
  'ambient_temperature': 'ambient_temp_c',
  't_ambient': 'ambient_temp_c',
  'tambient': 'ambient_temp_c',
  'air_temp': 'ambient_temp_c',
  'outdoor_temp': 'ambient_temp_c',
  // irradiance
  'ghi_wm2': 'ghi_wm2',
  'ghi': 'ghi_wm2',
  'irradiance': 'ghi_wm2',
  'solar_radiation': 'ghi_wm2',
  'solar_irradiance': 'ghi_wm2',
  'radiation': 'ghi_wm2',
  'global_horizontal_irradiance': 'ghi_wm2',
  'insolation': 'ghi_wm2',
  // POA irradiance
  'poa_wm2': 'poa_wm2',
  'poa': 'poa_wm2',
  'plane_of_array_irradiance': 'poa_wm2',
  'tilted_irradiance': 'poa_wm2',
  // performance ratio / efficiency
  'performance_ratio': 'performance_ratio',
  'pr': 'performance_ratio',
  'perf_ratio': 'performance_ratio',
  'efficiency_actual': 'efficiency_actual',
  'efficiency': 'efficiency_actual',
  'eta': 'efficiency_actual',
  'eff': 'efficiency_actual',
  // fault / status
  'fault_type': 'fault_type',
  'fault': 'fault_type',
  'label': 'fault_type',
  'label_fault_type': 'label_fault_type',
  'status': 'status',
  'condition': 'status',
  'state': 'status',
  // humidity
  'humidity_pct': 'humidity_pct',
  'humidity': 'humidity_pct',
  'rh': 'humidity_pct',
  'relative_humidity': 'humidity_pct',
  // cloud
  'cloud_cover_index': 'cloud_cover_index',
  'cloud_cover': 'cloud_cover_index',
  'clouds': 'cloud_cover_index',
  'cloud': 'cloud_cover_index',
};

/**
 * Given raw headers from the CSV, build a remapping of
 * original_header → internal_field (only for headers that match an alias).
 */
function buildHeaderRemap(headers: string[]): Map<string, string> {
  const remap = new Map<string, string>();
  for (const h of headers) {
    const norm = normalizeHeader(h);
    const mapped = ALIAS_MAP[norm] ?? ALIAS_MAP[norm.replace(/[^a-z0-9_]/g, '')] ?? null;
    if (mapped) remap.set(h, mapped);
  }
  return remap;
}

/* ── Known valid fault type strings from real-world CSVs ─── */
const FAULT_STRING_MAP: Record<string, FaultType> = {
  'none': FaultType.None,
  'normal': FaultType.None,
  'ok': FaultType.None,
  'healthy': FaultType.None,
  'soiling': FaultType.Soiling,
  'soil': FaultType.Soiling,
  'dirty': FaultType.Soiling,
  'shading': FaultType.Shading,
  'shade': FaultType.Shading,
  'shadow': FaultType.Shading,
  'hot_spot': FaultType.HotSpot,
  'hotspot': FaultType.HotSpot,
  'hot spot': FaultType.HotSpot,
  'micro_crack': FaultType.MicroCrack,
  'microcrack': FaultType.MicroCrack,
  'crack': FaultType.MicroCrack,
  'pid_effect': FaultType.PIDEffect,
  'pid': FaultType.PIDEffect,
  'bypass_diode': FaultType.BypassDiode,
  'bypass': FaultType.BypassDiode,
  'diode': FaultType.BypassDiode,
  'string_open': FaultType.StringOpen,
  'open': FaultType.StringOpen,
  'string_short': FaultType.StringShort,
  'short': FaultType.StringShort,
  'delamination': FaultType.Delamination,
  'snail_trail': FaultType.SnailTrail,
  'snail': FaultType.SnailTrail,
  'inverter_fault': FaultType.InverterFault,
  'inverter': FaultType.InverterFault,
  'weather_event': FaultType.WeatherEvent,
  'weather': FaultType.WeatherEvent,
  'unknown_fault': FaultType.Unknown,
  'unknown': FaultType.Unknown,
  'fault': FaultType.Unknown,
  '1': FaultType.Unknown,
  '0': FaultType.None,
};

function parseFaultType(raw: string | undefined): FaultType {
  if (!raw) return FaultType.None;
  return FAULT_STRING_MAP[raw.toLowerCase().trim()] ?? FaultType.Unknown;
}

function num(v: string | undefined, fallback = 0): number {
  const n = Number(v);
  return isNaN(n) ? fallback : n;
}

/**
 * Transform a raw row (with remapped keys) into a full CsvTrainingRow,
 * synthesizing any missing fields with physically plausible defaults.
 */
function buildTrainingRow(
  raw: Record<string, string>,
  remap: Map<string, string>,
  rowIndex: number,
): CsvTrainingRow | null {
  // Build a normalized-key view of the row
  const n: Record<string, string> = {};
  for (const [origKey, val] of Object.entries(raw)) {
    const mapped = remap.get(origKey);
    if (mapped) n[mapped] = val;
    else n[origKey] = val; // keep original if not remapped (for exact-schema CSVs)
  }

  // ── Require at least one usable power/irradiance column ──
  const hasPower       = n['power_dc_w'] !== undefined;
  const hasVoltage     = n['voltage_dc_v'] !== undefined;
  const hasIrradiance  = n['ghi_wm2'] !== undefined;
  if (!hasPower && !hasVoltage && !hasIrradiance) return null;

  // ── Parse core fields ───────────────────────────────────
  const voltage   = num(n['voltage_dc_v'],   36.0);
  const current   = num(n['current_dc_a'],   hasPower ? num(n['power_dc_w'], 250) / Math.max(voltage, 1) : 6.94);
  const power     = num(n['power_dc_w'],     voltage * current);
  const cellTemp  = num(n['cell_temp_c'],    35.0);
  const ambTemp   = num(n['ambient_temp_c'], 25.0);
  const ghi       = num(n['ghi_wm2'],        hasPower ? Math.min(1350, (power / 350) * 1000) : 800);
  const poa       = num(n['poa_wm2'],        ghi * 0.97);
  const humidity  = num(n['humidity_pct'],   55.0);
  const cloud     = num(n['cloud_cover_index'], Math.max(0, Math.min(1, 1 - ghi / 1100)));

  // Derived electrical
  const ratedPower = num(n['rated_power_w'], 350);
  const voc        = voltage * 1.22;
  const isc        = current * 1.06;
  const ff         = (power > 0 && voc > 0 && isc > 0) ? Math.min(0.85, power / (voc * isc)) : 0.75;
  const insulation = num(n['insulation_resistance_mohm'], 50 + Math.random() * 50);

  // Performance
  const pr      = num(n['performance_ratio'],  ghi > 10 ? Math.min(1.1, power / (ratedPower * (ghi / 1000))) : 0.85);
  const effArea  = 1.6; // m² typical
  const effActual = num(n['efficiency_actual'], ghi > 10 ? Math.min(0.22, power / (ghi * effArea)) : 0.18);
  const energyWh = power * (POLL_INTERVAL_MS / 3_600_000);

  // Fault / label
  const faultStr = n['fault_type'] ?? n['label_fault_type'] ?? n['fault'] ?? n['label'] ?? n['status'] ?? '';
  const faultType = parseFaultType(faultStr);
  const classIdx  = (FAULT_CLASS_INDEX as Record<string, number>)[faultType] ?? 0;

  // Timestamp
  const tsRaw    = n['timestamp'] ?? n['date'] ?? n['time'] ?? '';
  const tsMs     = tsRaw ? (new Date(tsRaw).getTime() || Date.now() - (rowIndex * 2000)) : (Date.now() - rowIndex * 2000);
  const timestamp = new Date(tsMs).toISOString();

  const panelId  = n['panel_id'] ?? n['id'] ?? 'PANEL-001';

  return {
    panel_id:                   panelId,
    timestamp,
    timestamp_ms:               tsMs,
    voltage_dc_v:               +voltage.toFixed(3),
    current_dc_a:               +current.toFixed(3),
    power_dc_w:                 +power.toFixed(2),
    voc_v:                      +voc.toFixed(3),
    isc_a:                      +isc.toFixed(3),
    fill_factor:                +Math.max(0, Math.min(1, ff)).toFixed(4),
    insulation_resistance_mohm: +Math.max(0, insulation).toFixed(2),
    cell_temp_c:                +cellTemp.toFixed(2),
    ambient_temp_c:             +ambTemp.toFixed(2),
    backsheet_temp_c:           +(cellTemp * 0.95 + 0.5).toFixed(2),
    hotspot_temp_c:             faultType === FaultType.HotSpot ? +(cellTemp + 18).toFixed(2) : -1,
    ghi_wm2:                    +Math.max(0, ghi).toFixed(2),
    poa_wm2:                    +Math.max(0, poa).toFixed(2),
    dhi_wm2:                    +(ghi * 0.15).toFixed(2),
    wind_speed_ms:              num(n['wind_speed_ms'], 3.5),
    wind_direction_deg:         num(n['wind_direction_deg'], 180),
    humidity_pct:               +Math.max(0, Math.min(100, humidity)).toFixed(1),
    cloud_cover_index:          +Math.max(0, Math.min(1, cloud)).toFixed(4),
    performance_ratio:          +Math.max(0, Math.min(1.5, pr)).toFixed(4),
    efficiency_actual:          +Math.max(0, Math.min(1, effActual)).toFixed(5),
    degradation_pct:            num(n['degradation_pct'], 0.5),
    specific_yield_wh_wp:       +(power * POLL_INTERVAL_MS / 3_600_000 / (ratedPower / 1000)).toFixed(3),
    energy_interval_wh:         +energyWh.toFixed(4),
    rated_power_w:              ratedPower,
    tilt_deg:                   num(n['tilt_deg'], 20),
    age_days:                   num(n['age_days'], 365),
    string_number:              num(n['string_number'], 1),
    position_in_string:         num(n['position_in_string'], 1),
    status:                     faultType === FaultType.None ? 'online' : 'fault',
    fault_type:                 faultType,
    label_fault_type:           faultType,
    label_is_fault:             faultType !== FaultType.None ? 1 : 0,
    label_fault_class_index:    classIdx,
    data_quality_ok:            power > 0 && ghi >= 0,
  } as unknown as CsvTrainingRow;
}

/* ══════════════════════════════════════════════════════════════
   ROUTE HANDLER
   ══════════════════════════════════════════════════════════════ */

export async function POST(req: NextRequest): Promise<Response> {
  /* ── 1. Parse multipart form ─────────────────────────────── */
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return err(400, 'Failed to parse multipart form data.');
  }

  const file        = formData.get('file')        as File | null;
  const datasetName = (formData.get('name')        as string | null) ?? file?.name ?? 'uploaded-dataset';
  const description = (formData.get('description') as string | null) ?? '';

  if (!file || !(file instanceof File)) return err(400, 'A "file" field is required.');
  if (file.size > 10 * 1024 * 1024)    return err(413, 'CSV file exceeds 10 MB limit.');
  if (!file.name.toLowerCase().endsWith('.csv')) return err(415, 'Only .csv files are accepted.');

  /* ── 2. Read and parse CSV ───────────────────────────────── */
  let csvText: string;
  try { csvText = await file.text(); }
  catch { return err(500, 'Failed to read uploaded file.'); }

  const { headers, rows: rawRows } = parseCsvText(csvText);
  if (headers.length === 0 || rawRows.length === 0) {
    return err(422, 'CSV file appears to be empty or has no data rows.');
  }

  /* ── 3. Build alias remap for tolerant mode ──────────────── */
  const remap = buildHeaderRemap(headers);

  /* ── 4. Determine mode: strict internal schema OR tolerant generic ── */
  // Check if the CSV has our internal columns directly (exact schema match)
  const internalHeaders = new Set(headers);
  const isExactSchema = internalHeaders.has('voltage_dc_v') && internalHeaders.has('power_dc_w') && internalHeaders.has('fault_type');

  const validRows: CsvTrainingRow[] = [];
  const rowErrors: Array<{ row: number; error: string }> = [];

  if (isExactSchema) {
    /* ── Strict path: original parseCsvRow validation ──────── */
    const { parseCsvRow } = await import('@/lib/utils/validators');
    for (let i = 0; i < rawRows.length; i++) {
      try {
        const validated = parseCsvRow(rawRows[i]);
        validRows.push(validated as unknown as CsvTrainingRow);
      } catch (zodErr) {
        rowErrors.push({ row: i + 2, error: zodErr instanceof Error ? zodErr.message : String(zodErr) });
      }
    }
  } else {
    /* ── Tolerant path: alias-normalize then synthesize ─────── */
    for (let i = 0; i < rawRows.length; i++) {
      try {
        const built = buildTrainingRow(rawRows[i], remap, i);
        if (built) validRows.push(built);
        else rowErrors.push({ row: i + 2, error: 'Row had no recognizable power/voltage/irradiance column' });
      } catch (e) {
        rowErrors.push({ row: i + 2, error: e instanceof Error ? e.message : String(e) });
      }
    }
  }

  const totalRows   = rawRows.length;
  const droppedRows = rowErrors.length;
  const usedRows    = validRows.length;

  if (usedRows < 10) {
    return err(422,
      `Only ${usedRows} usable rows found (${droppedRows} dropped). Minimum 10 required.`,
      { droppedRows, sampleErrors: rowErrors.slice(0, 5), detectedMode: isExactSchema ? 'strict' : 'tolerant' },
    );
  }

  /* ── 5. Train model ──────────────────────────────────────── */
  let trainResult: ReturnType<typeof trainModelFromRows>;
  const t0 = Date.now();
  try {
    trainResult = trainModelFromRows(validRows);
  } catch (e) {
    return err(500, `Training pipeline failed: ${e instanceof Error ? e.message : String(e)}`);
  }
  const trainingMs = Date.now() - t0;

  /* ── 6. Hot-swap model singleton ─────────────────────────── */
  setModel(trainResult.model);

  /* ── 7. Build class distribution ─────────────────────────── */
  const classDist = Object.entries(trainResult.model.classCounts)
    .map(([faultType, count]) => ({
      faultType:  faultType as FaultType,
      count:      count as number,
      fraction:   +((count as number) / usedRows).toFixed(4),
    }))
    .sort((a, b) => b.count - a.count);

  /* ── 8. Return training report ───────────────────────────── */
  return ok({
    success:      true,
    datasetName,
    description,
    file:         file.name,
    fileSizeBytes: file.size,
    detectedMode: isExactSchema ? 'strict-schema' : 'tolerant-generic',
    totalRows,
    droppedRows,
    usedRows,
    trainingMs,
    sampleRowErrors: rowErrors.slice(0, 10),
    modelVersion:    trainResult.model.version,
    trainedAt:       trainResult.model.trainedAt,
    features:        trainResult.model.features,
    evaluation: {
      accuracy:   +(trainResult.evaluation.accuracy   * 100).toFixed(2),
      macroF1:    +(trainResult.evaluation.macroF1    * 100).toFixed(2),
      weightedF1: +(trainResult.evaluation.weightedF1 * 100).toFixed(2),
    },
    classDistribution:  classDist,
    featureImportances: trainResult.model.featureImportances.slice(0, 10),
    trainingStats:      trainResult.stats,
  }, { fromCache: false });
}
