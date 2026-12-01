"use client";

import React, { useState } from "react";

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

export function SimpleBarChart({
  data,
  unit = "%",
  maxVal = 100,
  height = 220,
  defaultColor = "#2563EB",
}: {
  data: BarDatum[];
  unit?: string;
  maxVal?: number;
  height?: number;
  defaultColor?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const w = 520;
  const padL = 42;
  const padR = 16;
  const padT = 22;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = height - padT - padB;
  const barW = Math.min(48, (plotW / Math.max(data.length, 1)) * 0.58);
  const step = plotW / Math.max(data.length, 1);

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full h-auto overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + plotH * (1 - frac);
          const tick = Math.round(maxVal * frac);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748B">
                {tick}
                {unit}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const clamped = Math.max(0, Math.min(d.value, maxVal));
          const bh = (clamped / maxVal) * plotH;
          const x = padL + i * step + (step - barW) / 2;
          const y = padT + plotH - bh;
          const fill = d.color ?? defaultColor;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={bh}
                rx={4}
                fill={fill}
                opacity={hovered === null || hovered === i ? 0.92 : 0.55}
              />
              <text
                x={x + barW / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="#0F172A"
              >
                {d.value.toFixed(1)}
                {unit}
              </text>
              <text
                x={x + barW / 2}
                y={height - 14}
                textAnchor="middle"
                fontSize="10.5"
                fill="#334155"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hovered !== null && data[hovered] && (
        <div className="mt-1 text-xs text-slate-600 bg-slate-100 rounded px-2.5 py-1 inline-block">
          <span className="font-semibold text-slate-900">{data[hovered].label}:</span>{" "}
          {data[hovered].value.toFixed(2)}
          {unit}
          {data[hovered].sublabel ? ` (${data[hovered].sublabel})` : ""}
        </div>
      )}
    </div>
  );
}

export function HorizontalBarChart({
  data,
  maxVal,
  unit = "",
  color = "#0D9488",
}: {
  data: BarDatum[];
  maxVal?: number;
  unit?: string;
  color?: string;
}) {
  const topMax = maxVal ?? Math.max(...data.map((d) => d.value), 0.001);
  return (
    <div className="space-y-2.5">
      {data.map((d) => {
        const pct = Math.max(0, Math.min(100, (d.value / topMax) * 100));
        return (
          <div key={d.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700 truncate pr-2">{d.label}</span>
              <span className="font-mono text-slate-900 shrink-0">
                {d.value.toFixed(4)}
                {unit}
              </span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: d.color ?? color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LineCurveChart({
  points,
  xKey,
  yKey,
  xLabel,
  yLabel,
  color = "#2563EB",
  showDiagonal = false,
}: {
  points: Array<Record<string, number>>;
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  color?: string;
  showDiagonal?: boolean;
}) {
  const w = 420;
  const h = 260;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const poly = points
    .map((pt) => {
      const px = padL + (pt[xKey] ?? 0) * plotW;
      const py = padT + (1 - (pt[yKey] ?? 0)) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = padT + (1 - t) * plotH;
        const x = padL + t * plotW;
        return (
          <g key={t}>
            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#E2E8F0" />
            <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#E2E8F0" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#64748B">
              {t.toFixed(2)}
            </text>
            <text x={x} y={h - 18} textAnchor="middle" fontSize="9.5" fill="#64748B">
              {t.toFixed(2)}
            </text>
          </g>
        );
      })}
      {showDiagonal && (
        <line
          x1={padL}
          y1={padT + plotH}
          x2={padL + plotW}
          y2={padT}
          stroke="#94A3B8"
          strokeDasharray="4 4"
        />
      )}
      <polyline fill="none" stroke={color} strokeWidth="2.5" points={poly} />
      <text x={padL + plotW / 2} y={h - 3} textAnchor="middle" fontSize="10.5" fill="#334155">
        {xLabel}
      </text>
      <text
        x={12}
        y={padT + plotH / 2}
        textAnchor="middle"
        fontSize="10.5"
        fill="#334155"
        transform={`rotate(-90 12 ${padT + plotH / 2})`}
      >
        {yLabel}
      </text>
    </svg>
  );
}
