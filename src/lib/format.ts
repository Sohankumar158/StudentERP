import type { RiskLevel } from "./types";

export const RISK_META: Record<
  RiskLevel,
  { label: string; short: string; chip: string; dot: string; bar: string; hex: string; blurb: string }
> = {
  critical: {
    label: "Needs intervention",
    short: "Critical",
    chip: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
    hex: "#f43f5e",
    blurb: "Attendance or internals are past the intervention line.",
  },
  "at-risk": {
    label: "At risk",
    short: "At risk",
    chip: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    hex: "#f59e0b",
    blurb: "Below the institute requirement — act inside this cycle.",
  },
  watch: {
    label: "Watch",
    short: "Watch",
    chip: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
    hex: "#0ea5e9",
    blurb: "Close to the threshold; a small dip will push them over.",
  },
  "on-track": {
    label: "On track",
    short: "On track",
    chip: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    hex: "#10b981",
    blurb: "Healthy attendance and internal scores.",
  },
};

export const RISK_LEVELS: RiskLevel[] = ["critical", "at-risk", "watch", "on-track"];

export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export function fmtDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function fmtDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function toneForPct(value: number | null, threshold = 75): string {
  if (value === null) return "text-slate-400";
  if (value < threshold - 15) return "text-rose-600";
  if (value < threshold) return "text-amber-600";
  return "text-emerald-600";
}

export function barColorForPct(value: number | null, threshold = 75): string {
  if (value === null) return "bg-slate-300";
  if (value < threshold - 15) return "bg-rose-500";
  if (value < threshold) return "bg-amber-500";
  return "bg-emerald-500";
}
