"use client";

import { useState } from "react";
import { fmtPct } from "@/lib/format";
import type { WeeklyPoint } from "@/lib/types";

export function AttendanceTrendChart({
  points,
  threshold = 75,
  height = 250,
}: {
  points: WeeklyPoint[];
  threshold?: number;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const data = points.filter(
    (point): point is WeeklyPoint & { attendancePct: number } => point.attendancePct !== null,
  );

  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
        No weekly attendance records yet.
      </div>
    );
  }

  const width = 760;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const x = (index: number) =>
    data.length === 1 ? padLeft + innerW / 2 : padLeft + (index / (data.length - 1)) * innerW;
  const y = (value: number) => padTop + (1 - Math.min(100, Math.max(0, value)) / 100) * innerH;

  const linePath = data
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(point.attendancePct).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${x(data.length - 1).toFixed(1)},${padTop + innerH} L${x(0).toFixed(1)},${padTop + innerH} Z`;
  const ticks = [0, 25, 50, 75, 100];
  const activePoint = active !== null ? data[active] : null;
  const tooltipX = active !== null ? Math.min(width - 132, Math.max(8, x(active) - 60)) : 0;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Weekly attendance trend"
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#eef2f7"
              strokeWidth="1"
            />
            <text x={padLeft - 8} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="#94a3b8">
              {tick}%
            </text>
          </g>
        ))}

        <line
          x1={padLeft}
          x2={width - padRight}
          y1={y(threshold)}
          y2={y(threshold)}
          stroke="#f59e0b"
          strokeWidth="1.4"
          strokeDasharray="5 5"
        />
        <text
          x={width - padRight}
          y={y(threshold) - 6}
          textAnchor="end"
          fontSize="10"
          fontWeight="600"
          fill="#b45309"
        >
          {threshold}% requirement
        </text>

        <path d={areaPath} fill="url(#trend-fill)" />
        <path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="2.6" strokeLinecap="round" />

        {data.map((point, index) => (
          <g key={point.week}>
            <circle
              cx={x(index)}
              cy={y(point.attendancePct)}
              r={active === index ? 5 : 3.2}
              fill="#ffffff"
              stroke="#4f46e5"
              strokeWidth="2.2"
            />
            <rect
              x={x(index) - innerW / (data.length * 2) - 2}
              y={padTop}
              width={Math.max(12, innerW / data.length)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
            />
            {index % Math.ceil(data.length / 12) === 0 || index === data.length - 1 ? (
              <text x={x(index)} y={height - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">
                W{point.week}
              </text>
            ) : null}
          </g>
        ))}

        {activePoint && active !== null ? (
          <g>
            <line
              x1={x(active)}
              x2={x(active)}
              y1={padTop}
              y2={padTop + innerH}
              stroke="#cbd5e1"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <rect
              x={tooltipX}
              y={Math.max(4, y(activePoint.attendancePct) - 54)}
              width="122"
              height="44"
              rx="8"
              fill="#0f172a"
              opacity="0.94"
            />
            <text x={tooltipX + 10} y={Math.max(4, y(activePoint.attendancePct) - 54) + 17} fontSize="10" fill="#cbd5e1">
              Week {activePoint.week}
            </text>
            <text x={tooltipX + 10} y={Math.max(4, y(activePoint.attendancePct) - 54) + 33} fontSize="12" fontWeight="700" fill="#ffffff">
              {fmtPct(activePoint.attendancePct)} · {activePoint.classesAttended}/{activePoint.classesHeld}
            </text>
          </g>
        ) : null}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-4 px-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-indigo-600" /> Attendance %
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-amber-500" /> Minimum requirement
        </span>
        <span className="ml-auto">Hover a week for the exact numbers</span>
      </div>
    </div>
  );
}

export function SubjectPerformanceBars({
  items,
  threshold = 75,
}: {
  items: { code: string; name: string; attendancePct: number | null; marksPct: number | null }[];
  threshold?: number;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-slate-400">No subjects yet.</p>;
  }
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div key={item.code}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-xs font-medium text-slate-700">
              <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                {item.code}
              </span>
              {item.name}
            </p>
            <p className="shrink-0 text-[11px] tabular-nums text-slate-400">
              <span className="font-semibold text-indigo-600">{fmtPct(item.attendancePct, 0)}</span>
              <span className="mx-1">/</span>
              <span className="font-semibold text-violet-600">{fmtPct(item.marksPct, 0)}</span>
            </p>
          </div>
          <div className="mt-1.5 space-y-1.5">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-500"
                style={{ width: `${Math.min(100, Math.max(2, item.attendancePct ?? 0))}%` }}
              />
              <span
                className="absolute inset-y-0 w-[1.5px] bg-amber-400"
                style={{ left: `${threshold}%` }}
              />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-violet-500"
                style={{ width: `${Math.min(100, Math.max(2, item.marksPct ?? 0))}%` }}
              />
            </div>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-indigo-500" /> Attendance
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-violet-500" /> Avg marks
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-[1.5px] bg-amber-400" /> Requirement
        </span>
      </div>
    </div>
  );
}

export function HistogramBars({
  items,
  accent = "indigo",
}: {
  items: { label: string; count: number }[];
  accent?: "indigo" | "violet";
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  const barClass = accent === "indigo" ? "bg-indigo-500/85" : "bg-violet-500/85";
  return (
    <div className="flex h-40 items-end gap-2.5">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <span className="text-[11px] font-semibold tabular-nums text-slate-600">
            {item.count}
          </span>
          <div className="flex w-full flex-1 items-end">
            <div
              className={`w-full rounded-t-md ${barClass} transition-all`}
              style={{ height: `${Math.max(4, (item.count / max) * 100)}%` }}
              title={`${item.label}: ${item.count}`}
            />
          </div>
          <span className="w-full truncate text-center text-[10px] text-slate-400">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
