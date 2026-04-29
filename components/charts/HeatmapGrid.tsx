'use client';
/**
 * components/charts/HeatmapGrid.tsx
 * 4×5 panel grid heat-map — colour-codes each cell by a numeric
 * metric (PR, power, temperature, anomaly score, etc.).
 * Pure CSS/SVG — no Recharts dependency needed.
 */

import React, { useState } from 'react';
import { clsx }            from 'clsx';
import { C, FAULT_HEX }   from './shared';
import type { PanelStatus, FaultType } from '@/types/panel';

export interface HeatmapCell {
  panelId:    string;
  label:      string;
  value:      number;        // primary metric (0–1 normalised preferred)
  rawValue?:  number;        // display value (un-normalised)
  unit?:      string;
  status?:    PanelStatus;
  faultType?: FaultType;
  isSelected?: boolean;
}

export type HeatmapColorScale = 'energy' | 'solar' | 'fault' | 'fault-inverted' | 'temperature';

export interface HeatmapGridProps {
  cells:          HeatmapCell[];
  cols?:          number;
  colorScale?:    HeatmapColorScale;
  title?:         string;
  unit?:          string;
  onCellClick?:   (cell: HeatmapCell) => void;
  selectedId?:    string;
  className?:     string;
  /** Show fault type colour badge instead of metric colour */
  colorByFault?:  boolean;
}

/* ── Colour interpolation ───────────────────────────────────── */

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * Math.min(1, Math.max(0, t)); }

function interpolateColor(
  t:     number,            // 0–1
  scale: HeatmapColorScale,
): string {
  const [lo, hi]: [[number,number,number], [number,number,number]] =
    scale === 'energy'        ? [hexToRgb('#064e3b'), hexToRgb(C.energyLt)]
    : scale === 'solar'       ? [hexToRgb('#78350f'), hexToRgb(C.solarLt)]
    : scale === 'fault'       ? [hexToRgb('#064e3b'), hexToRgb('#991b1b')]
    : scale === 'fault-inverted' ? [hexToRgb('#991b1b'), hexToRgb('#064e3b')]
    : /* temperature */         [hexToRgb('#1e3a5f'), hexToRgb('#991b1b')];

  const r = Math.round(lerp(lo[0], hi[0], t));
  const g = Math.round(lerp(lo[1], hi[1], t));
  const b = Math.round(lerp(lo[2], hi[2], t));
  return `rgb(${r},${g},${b})`;
}

/* ── Cell component ─────────────────────────────────────────── */

function GridCell({
  cell, colorScale, colorByFault, selected, onClick, unit,
}: {
  cell:        HeatmapCell;
  colorScale:  HeatmapColorScale;
  colorByFault: boolean;
  selected:    boolean;
  onClick?:    (c: HeatmapCell) => void;
  unit?:       string;
}) {
  const [hovered, setHovered] = useState(false);
  const bg = colorByFault && cell.faultType
    ? FAULT_HEX[cell.faultType] ?? C.muted
    : interpolateColor(cell.value, colorScale);

  const display = cell.rawValue !== undefined
    ? cell.rawValue.toFixed(cell.unit === '%' || unit === '%' ? 1 : 2)
    : cell.value.toFixed(2);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${cell.label}: ${display}${cell.unit ?? unit ?? ''}`}
      onClick={() => onClick?.(cell)}
      onKeyDown={(e) => e.key === 'Enter' && onClick?.(cell)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative rounded-lg cursor-pointer transition-all duration-200 focus:outline-none"
      style={{
        background:    bg,
        border:        selected
          ? `2px solid ${C.solarLt}`
          : hovered ? `1px solid rgba(255,255,255,0.25)` : '1px solid rgba(255,255,255,0.06)',
        boxShadow:     selected ? `0 0 12px ${C.solar}88` : hovered ? '0 4px 16px rgba(0,0,0,0.4)' : undefined,
        transform:     hovered || selected ? 'scale(1.04)' : undefined,
        aspectRatio:   '1',
        display:       'flex',
        flexDirection: 'column',
        alignItems:    'center',
        justifyContent:'center',
        gap:           2,
        padding:       4,
        minWidth:      0,
      }}
    >
      <span style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.05em' }}>
        {cell.label}
      </span>
      <span style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 11, fontWeight: 700, color: '#fff' }}>
        {display}
      </span>
      {(cell.unit ?? unit) && (
        <span style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 8, color: 'rgba(255,255,255,0.5)' }}>
          {cell.unit ?? unit}
        </span>
      )}
    </div>
  );
}

/* ── Main component ─────────────────────────────────────────── */

export function HeatmapGrid({
  cells, cols = 5, colorScale = 'energy', title,
  unit, onCellClick, selectedId, className, colorByFault = false,
}: HeatmapGridProps) {
  return (
    <div className={clsx('w-full select-none', className)}>
      {title && (
        <p className="mb-3 font-display text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
          {title}
        </p>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: 6,
        }}
      >
        {cells.map((cell) => (
          <GridCell
            key={cell.panelId}
            cell={cell}
            colorScale={colorScale}
            colorByFault={colorByFault}
            selected={selectedId === cell.panelId}
            onClick={onCellClick}
            unit={unit}
          />
        ))}
      </div>

      {/* Colour scale legend */}
      {!colorByFault && (
        <div className="mt-3 flex items-center gap-2">
          <span className="font-mono text-2xs text-[var(--text-muted)]">Low</span>
          <div
            className="flex-1 h-1.5 rounded-full"
            style={{
              background: `linear-gradient(to right, ${interpolateColor(0, colorScale)}, ${interpolateColor(1, colorScale)})`,
            }}
          />
          <span className="font-mono text-2xs text-[var(--text-muted)]">High</span>
        </div>
      )}
    </div>
  );
}

export default HeatmapGrid;
