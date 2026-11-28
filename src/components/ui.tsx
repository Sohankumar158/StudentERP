import Link from "next/link";
import type { ReactNode } from "react";
import { RISK_META, barColorForPct, fmtPct } from "@/lib/format";
import type { RiskLevel } from "@/lib/types";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:mb-7 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-indigo-600"
          >
            <span aria-hidden>←</span> {back.label}
          </Link>
        ) : null}
        {eyebrow ? <p className="eyebrow mb-1.5">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold tracking-tight text-slate-900">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function RiskBadge({ risk, compact = false }: { risk: RiskLevel; compact?: boolean }) {
  const meta = RISK_META[risk];
  return (
    <span className={`chip ${meta.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {compact ? meta.short : meta.label}
    </span>
  );
}

export function Meter({
  value,
  threshold = 75,
  className = "",
  color,
}: {
  value: number | null;
  threshold?: number;
  className?: string;
  color?: string;
}) {
  const width = value === null ? 0 : Math.min(100, Math.max(2, value));
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div
        className={`h-full rounded-full ${color ?? barColorForPct(value, threshold)}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function PctCell({
  value,
  threshold = 75,
  suffix = true,
}: {
  value: number | null;
  threshold?: number;
  suffix?: boolean;
}) {
  const tone =
    value === null
      ? "text-slate-400"
      : value < threshold - 15
        ? "text-rose-600"
        : value < threshold
          ? "text-amber-600"
          : "text-emerald-600";
  return (
    <span className={`font-semibold tabular-nums ${tone}`}>
      {value === null ? "—" : suffix ? fmtPct(value) : value.toFixed(0)}
    </span>
  );
}

export function Sparkline({
  values,
  color = "#4f46e5",
  className = "",
}: {
  values: number[];
  color?: string;
  className?: string;
}) {
  if (values.length < 2) {
    return <div className={`h-8 w-24 rounded bg-slate-50 ${className}`} />;
  }
  const width = 96;
  const height = 30;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 4) + 2;
    const y = height - 3 - ((value - min) / span) * (height - 8);
    return [x, y] as const;
  });
  const path = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${path} L${width - 2},${height} L2,${height} Z`;
  const gradientId = `spark-${color.replace("#", "")}`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={`h-8 w-24 ${className}`} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="2.4" fill={color} />
    </svg>
  );
}

export function KpiCard({
  label,
  value,
  icon,
  hint,
  footer,
  spark,
  accent = "indigo",
}: {
  label: string;
  value: string;
  icon: ReactNode;
  hint?: ReactNode;
  footer?: ReactNode;
  spark?: number[];
  accent?: "indigo" | "emerald" | "amber" | "rose" | "sky" | "slate";
}) {
  const accents: Record<string, string> = {
    indigo: "from-indigo-500/12 text-indigo-600",
    emerald: "from-emerald-500/12 text-emerald-600",
    amber: "from-amber-500/14 text-amber-600",
    rose: "from-rose-500/14 text-rose-600",
    sky: "from-sky-500/14 text-sky-600",
    slate: "from-slate-500/10 text-slate-600",
  };
  const sparkColors: Record<string, string> = {
    indigo: "#4f46e5",
    emerald: "#10b981",
    amber: "#f59e0b",
    rose: "#f43f5e",
    sky: "#0ea5e9",
    slate: "#64748b",
  };
  return (
    <div className="card relative overflow-hidden p-4 sm:p-5">
      <div
        className={`pointer-events-none absolute inset-x-0 -top-16 h-28 bg-gradient-to-b ${accents[accent]} to-transparent`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-slate-500">
          {label}
        </p>
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white ring-1 ring-slate-200/80 ${accents[accent].split(" ")[1]}`}
        >
          {icon}
        </span>
      </div>
      <div className="relative mt-2.5 flex items-end justify-between gap-2">
        <p className="text-[26px] font-semibold leading-none tracking-tight text-slate-900 sm:text-[30px]">
          {value}
        </p>
        {spark ? <Sparkline values={spark} color={sparkColors[accent]} /> : null}
      </div>
      {hint ? <div className="relative mt-2 text-xs text-slate-500">{hint}</div> : null}
      {footer ? <div className="relative mt-3">{footer}</div> : null}
    </div>
  );
}

export function Donut({
  segments,
  centerValue,
  centerLabel,
  size = 148,
}: {
  segments: { label: string; value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#eef2f7" strokeWidth="14" />
          {segments.map((segment) => {
            const fraction = total === 0 ? 0 : segment.value / total;
            const dash = Math.max(0, fraction * circumference - 3);
            const circle = (
              <circle
                key={segment.label}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += fraction * circumference;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tracking-tight text-slate-900">{centerValue}</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
            {centerLabel}
          </span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-2 text-xs">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: segment.color }}
            />
            <span className="truncate text-slate-600">{segment.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-slate-900">
              {segment.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreRing({ score, size = 96 }: { score: number; size?: number }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(100, Math.max(0, score)) / 100) * circumference;
  const color = score >= 60 ? "#f43f5e" : score >= 35 ? "#f59e0b" : score >= 15 ? "#0ea5e9" : "#10b981";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="#eef2f7" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold tabular-nums text-slate-900">{score}</span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          risk
        </span>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-indigo-500 ring-1 ring-slate-200">
        ✦
      </span>
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {action}
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-xs">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-800">{value}</span>
    </div>
  );
}
