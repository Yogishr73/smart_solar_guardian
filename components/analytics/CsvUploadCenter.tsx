'use client';

/**
 * components/analytics/CsvUploadCenter.tsx
 * Drag-and-drop CSV upload → live model retraining display.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { clsx } from 'clsx';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge }            from '@/components/ui/Badge';
import { LoadingSpinner }   from '@/components/ui/LoadingSpinner';
import { Button }           from '@/components/ui/Button';

/* ══════════════════════════════════════════════════════════════
   TYPES
   ══════════════════════════════════════════════════════════════ */

interface ClassDist { faultType: string; count: number; fraction: number; }
interface FeatImp   { featureName: string; importanceScore: number; rank: number; }
interface TrainEval { accuracy: number; macroF1: number; weightedF1: number; }

interface UploadResult {
  success:          boolean;
  datasetName:      string;
  file:             string;
  totalRows:        number;
  droppedRows:      number;
  usedRows:         number;
  trainingMs:       number;
  modelVersion:     string;
  trainedAt:        string;
  evaluation:       TrainEval;
  classDistribution: ClassDist[];
  featureImportances: FeatImp[];
}

interface ModelStats {
  version:     string;
  trainedAt:   string;
  totalRows:   number;
  featureCount: number;
  classCount:  number;
  evaluation?: TrainEval;
  classDistribution: ClassDist[];
  featureImportances: FeatImp[];
}

type Phase = 'idle' | 'dragging' | 'validating' | 'uploading' | 'training' | 'success' | 'error';

/* ══════════════════════════════════════════════════════════════
   FAULT COLOUR MAP
   ══════════════════════════════════════════════════════════════ */

const FAULT_COLORS: Record<string, string> = {
  none:          'bg-energy-500',
  soiling:       'bg-solar-500',
  shading:       'bg-void-500',
  micro_crack:   'bg-fault-500',
  hot_spot:      'bg-fault-400',
  pid_effect:    'bg-warn-500',
  bypass_diode:  'bg-warn-400',
  string_open:   'bg-fault-600',
  string_short:  'bg-fault-700',
  delamination:  'bg-solar-600',
  snail_trail:   'bg-solar-400',
  inverter_fault:'bg-void-400',
  weather_event: 'bg-void-300',
  unknown_fault: 'bg-slate-500',
};

function faultBar(ft: string) {
  return FAULT_COLORS[ft] ?? 'bg-slate-500';
}

/* ══════════════════════════════════════════════════════════════
   PHASE MESSAGES
   ══════════════════════════════════════════════════════════════ */

const PHASE_LABEL: Record<Phase, string> = {
  idle:       'Ready to upload',
  dragging:   'Drop your CSV here',
  validating: 'Validating headers & rows…',
  uploading:  'Uploading CSV…',
  training:   'Training model…',
  success:    'Model updated successfully',
  error:      'Upload failed',
};

/* ══════════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ══════════════════════════════════════════════════════════════ */

function ProgressBar({ pct, color = 'bg-solar-500' }: { pct: number; color?: string }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
      <div
        className={clsx('h-full rounded-full transition-all duration-300', color)}
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </div>
  );
}

function MetricPill({ label, value, color = 'text-solar-400' }: {
  label: string; value: string | number; color?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-3)] px-3 py-2">
      <span className={clsx('font-display text-lg font-bold tabular-nums', color)}>{value}</span>
      <span className="font-mono text-2xs text-[var(--text-muted)] uppercase tracking-widest">{label}</span>
    </div>
  );
}

function ClassDistRow({ item, total }: { item: ClassDist; total: number }) {
  const pct = total > 0 ? (item.count / total) * 100 : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-28 shrink-0 font-mono text-[var(--text-secondary)] capitalize truncate">
        {item.faultType.replace(/_/g, ' ')}
      </span>
      <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-3)] overflow-hidden">
        <div
          className={clsx('h-full rounded-full transition-all duration-500', faultBar(item.faultType))}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-10 shrink-0 text-right font-mono text-[var(--text-muted)]">{item.count}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MODEL STATS PANEL
   ══════════════════════════════════════════════════════════════ */

function ModelStatsPanel({ stats }: { stats: ModelStats }) {
  const total = stats.classDistribution.reduce((s, c) => s + c.count, 0);
  return (
    <div className="space-y-4 animate-slide-in-up">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <MetricPill label="Version"    value={stats.version}      color="text-void-400" />
        <MetricPill label="Rows"       value={stats.totalRows.toLocaleString()} color="text-solar-400" />
        <MetricPill label="Features"   value={stats.featureCount} color="text-energy-400" />
        <MetricPill label="Classes"    value={stats.classCount}   color="text-warn-400" />
      </div>

      {/* Class distribution */}
      <div>
        <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">
          Class Distribution
        </p>
        <div className="space-y-1.5">
          {stats.classDistribution.map((c) => (
            <ClassDistRow key={c.faultType} item={c} total={total} />
          ))}
        </div>
      </div>

      {/* Top feature importances */}
      {stats.featureImportances.length > 0 && (
        <div>
          <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">
            Top Feature Importances
          </p>
          <div className="space-y-1.5">
            {stats.featureImportances.slice(0, 8).map((f) => (
              <div key={f.featureName} className="flex items-center gap-2 text-xs">
                <span className="w-36 shrink-0 font-mono text-[var(--text-secondary)] truncate">
                  {f.featureName.replace(/_/g, ' ')}
                </span>
                <ProgressBar pct={f.importanceScore * 100} color="bg-void-500" />
                <span className="w-10 shrink-0 text-right font-mono text-[var(--text-muted)]">
                  {(f.importanceScore * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="font-mono text-2xs text-[var(--text-muted)]">
        Trained {new Date(stats.trainedAt).toLocaleString()}
      </p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════ */

export interface CsvUploadCenterProps {
  className?: string;
  /** Called after a successful upload and model hot-swap */
  onModelUpdated?: (result: UploadResult) => void;
}

export function CsvUploadCenter({ className, onModelUpdated }: CsvUploadCenterProps) {
  const [phase,       setPhase]       = useState<Phase>('idle');
  const [progress,    setProgress]    = useState(0);
  const [errorMsg,    setErrorMsg]    = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<unknown>(null);
  const [result,      setResult]      = useState<UploadResult | null>(null);
  const [currentStats, setStats]      = useState<ModelStats | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const inputRef   = useRef<HTMLInputElement>(null);
  const dragCount  = useRef(0);

  /* ── Load current model stats on mount ─────────────────── */
  useEffect(() => {
    fetch('/api/model/stats')
      .then((r) => r.json())
      .then((j) => setStats(j.data ?? null))
      .catch(() => null);
  }, []);

  /* ── Drag-and-drop ─────────────────────────────────────── */
  const onDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault(); dragCount.current++;
    if (phase === 'idle') setPhase('dragging');
  }, [phase]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault(); dragCount.current--;
    if (dragCount.current === 0) setPhase('idle');
  }, []);

  const onDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); dragCount.current = 0;
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
    else setPhase('idle');
  }, []); // eslint-disable-line

  /* ── File selection ────────────────────────────────────── */
  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, []); // eslint-disable-line

  /* ── Core upload pipeline ──────────────────────────────── */
  async function handleFile(file: File) {
    // Reset state
    setErrorMsg(null); setErrorDetail(null); setResult(null);

    /* Validate extension */
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setPhase('error');
      setErrorMsg('Only .csv files are accepted.');
      return;
    }

    /* Validate size (10 MB) */
    if (file.size > 10 * 1024 * 1024) {
      setPhase('error');
      setErrorMsg('File exceeds 10 MB. Please use a smaller dataset.');
      return;
    }

    setSelectedFile(file);

    /* Phase: validating (read headers client-side) */
    setPhase('validating'); setProgress(10);
    try {
      const text     = await file.text();
      // Normalise CRLF so Windows-exported CSVs don't cause false failures
      const firstLine = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')[0] ?? '';
      const headers   = firstLine.split(',').map((h) => h.trim()).filter(Boolean);
      if (headers.length < 5) {
        throw new Error('CSV has too few columns. Check the file format.');
      }
    } catch (e) {
      setPhase('error');
      setErrorMsg(e instanceof Error ? e.message : 'File validation failed.');
      return;
    }

    setProgress(25);
    setPhase('uploading');

    /* Build form data */
    const form = new FormData();
    form.append('file', file);
    form.append('name', file.name.replace('.csv', ''));

    /* Simulate progress ticks while waiting */
    const ticker = setInterval(() => {
      setProgress((p) => {
        if (p >= 70) { clearInterval(ticker); return p; }
        return p + 5;
      });
    }, 300);

    try {
      const res  = await fetch('/api/model/upload', { method: 'POST', body: form });
      clearInterval(ticker);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? `Upload failed (HTTP ${res.status})`);
      }

      setProgress(85);
      setPhase('training');

      const json = await res.json();
      const data = json.data as UploadResult;

      setProgress(100);
      setResult(data);
      setPhase('success');

      /* Refresh model stats */
      fetch('/api/model/stats')
        .then((r) => r.json())
        .then((j) => setStats(j.data ?? null))
        .catch(() => null);

      onModelUpdated?.(data);
    } catch (e) {
      clearInterval(ticker);
      setPhase('error');
      setErrorMsg(e instanceof Error ? e.message : 'Upload failed.');
    }
  }

  const reset = () => {
    setPhase('idle'); setProgress(0); setResult(null);
    setErrorMsg(null); setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const isProcessing = phase === 'validating' || phase === 'uploading' || phase === 'training';

  /* ══════════════════════════════════════════════════════════
     RENDER
     ══════════════════════════════════════════════════════════ */
  return (
    <div className={clsx('space-y-6', className)}>

      {/* ── Drop Zone ──────────────────────────────────────── */}
      <Card variant="glass" noPadding>
        <div
          id="csv-upload-dropzone"
          role="button"
          tabIndex={0}
          aria-label="CSV upload drop zone"
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onClick={() => !isProcessing && inputRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && !isProcessing && inputRef.current?.click()}
          className={clsx(
            'relative flex flex-col items-center justify-center gap-4 rounded-xl',
            'border-2 border-dashed p-10 cursor-pointer select-none',
            'transition-all duration-200 outline-none',
            phase === 'dragging'
              ? 'border-solar-400 bg-solar-500/10 scale-[1.01]'
              : phase === 'success'
              ? 'border-energy-500/60 bg-energy-500/5'
              : phase === 'error'
              ? 'border-fault-500/60 bg-fault-500/5'
              : 'border-[var(--border-subtle)] bg-[var(--surface-2)]/40 hover:border-solar-500/50 hover:bg-solar-500/5',
          )}
        >
          <input
            ref={inputRef}
            id="csv-file-input"
            type="file"
            accept=".csv"
            className="sr-only"
            onChange={onInputChange}
            disabled={isProcessing}
            aria-hidden="true"
          />

          {/* Icon */}
          <div className={clsx(
            'flex h-16 w-16 items-center justify-center rounded-2xl border transition-colors',
            phase === 'success'   ? 'border-energy-500/40 bg-energy-500/10 text-energy-400'
            : phase === 'error'   ? 'border-fault-500/40 bg-fault-500/10 text-fault-400'
            : phase === 'dragging'? 'border-solar-400/60 bg-solar-500/15 text-solar-300'
            : isProcessing        ? 'border-void-500/40 bg-void-500/10 text-void-400'
            : 'border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-muted)]',
          )}>
            {isProcessing ? (
              <LoadingSpinner size="md" />
            ) : phase === 'success' ? (
              <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : phase === 'error' ? (
              <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
              </svg>
            )}
          </div>

          {/* Label */}
          <div className="text-center space-y-1">
            <p className={clsx(
              'font-display text-sm font-semibold',
              phase === 'success' ? 'text-energy-400'
              : phase === 'error' ? 'text-fault-400'
              : 'text-[var(--text-primary)]',
            )}>
              {PHASE_LABEL[phase]}
            </p>
            {phase === 'idle' && (
              <p className="font-mono text-xs text-[var(--text-muted)]">
                Drag &amp; drop a <code className="text-solar-400">.csv</code> file or click to browse
              </p>
            )}
            {isProcessing && (
              <p className="font-mono text-xs text-void-400 animate-pulse">
                {phase === 'training' ? 'Running training pipeline…' : 'Please wait…'}
              </p>
            )}
            {selectedFile && !isProcessing && (
              <p className="font-mono text-xs text-[var(--text-muted)]">
                {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          {/* Progress bar */}
          {isProcessing && (
            <div className="w-full max-w-xs">
              <ProgressBar pct={progress} color="bg-void-500" />
              <p className="mt-1 text-center font-mono text-2xs text-[var(--text-muted)]">{progress}%</p>
            </div>
          )}

          {/* Error message */}
          {phase === 'error' && errorMsg && (
            <div className="w-full max-w-sm rounded-lg border border-fault-500/30 bg-fault-500/10 px-3 py-2">
              <p className="font-mono text-xs text-fault-300">{errorMsg}</p>
            </div>
          )}

          {/* Reset button */}
          {(phase === 'success' || phase === 'error') && (
            <Button
              id="csv-upload-reset-btn"
              variant="ghost"
              size="sm"
              onClick={(e) => { e.stopPropagation(); reset(); }}
            >
              Upload another file
            </Button>
          )}
        </div>
      </Card>

      {/* ── Training Result Card ──────────────────────────── */}
      {phase === 'success' && result && (
        <Card variant="energy" className="animate-slide-in-up">
          <CardHeader
            title="Training Complete"
            description={`Model v${result.modelVersion} • ${result.usedRows} rows • ${result.trainingMs}ms`}
            action={<Badge variant="online" dot>Active</Badge>}
          />

          {/* Metric pills */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <MetricPill
              label="Accuracy"
              value={`${result.evaluation.accuracy.toFixed(1)}%`}
              color="text-energy-400"
            />
            <MetricPill
              label="Macro F1"
              value={`${result.evaluation.macroF1.toFixed(1)}%`}
              color="text-solar-400"
            />
            <MetricPill
              label="Weighted F1"
              value={`${result.evaluation.weightedF1.toFixed(1)}%`}
              color="text-void-400"
            />
          </div>

          {/* Row counts */}
          <div className="mb-4 flex flex-wrap gap-3 font-mono text-xs text-[var(--text-muted)]">
            <span>Total rows: <span className="text-[var(--text-primary)]">{result.totalRows.toLocaleString()}</span></span>
            <span>Used: <span className="text-energy-400">{result.usedRows.toLocaleString()}</span></span>
            {result.droppedRows > 0 && (
              <span>Dropped: <span className="text-fault-400">{result.droppedRows.toLocaleString()}</span></span>
            )}
          </div>

          {/* Class distribution */}
          <div>
            <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">
              Class Distribution
            </p>
            <div className="space-y-1.5">
              {result.classDistribution.slice(0, 10).map((c) => (
                <ClassDistRow key={c.faultType} item={c} total={result.usedRows} />
              ))}
            </div>
          </div>

          {/* Feature importances */}
          {result.featureImportances.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-[var(--text-muted)]">
                Top Feature Importances
              </p>
              <div className="space-y-1.5">
                {result.featureImportances.slice(0, 6).map((f) => (
                  <div key={f.featureName} className="flex items-center gap-2 text-xs">
                    <span className="w-36 shrink-0 font-mono text-[var(--text-secondary)] truncate capitalize">
                      {f.featureName.replace(/_/g, ' ')}
                    </span>
                    <ProgressBar pct={f.importanceScore * 100} color="bg-energy-500" />
                    <span className="w-10 shrink-0 text-right font-mono text-[var(--text-muted)]">
                      {(f.importanceScore * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ── Active Model Stats ────────────────────────────── */}
      {currentStats && phase !== 'success' && (
        <Card variant="glass">
          <CardHeader
            title="Active Model"
            description={`v${currentStats.version} — ${currentStats.totalRows.toLocaleString()} training rows`}
            action={<Badge variant="info" dot>Live</Badge>}
          />
          <ModelStatsPanel stats={currentStats} />
        </Card>
      )}
    </div>
  );
}

export default CsvUploadCenter;
