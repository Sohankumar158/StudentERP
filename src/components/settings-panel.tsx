"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconCheck, IconRefresh, IconShield } from "./icons";
import type { AppConfig } from "@/lib/types";

export function SettingsPanel({ initial }: { initial: AppConfig }) {
  const router = useRouter();
  const [form, setForm] = useState<AppConfig>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [resetting, setResetting] = useState(false);

  const update = (key: keyof AppConfig, value: string | number) => {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage(null);
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionName: form.institutionName,
          termLabel: form.termLabel,
          attendanceThreshold: Number(form.attendanceThreshold),
          marksThreshold: Number(form.marksThreshold),
          criticalAttendance: Number(form.criticalAttendance),
          criticalMarks: Number(form.criticalMarks),
        }),
      });
      const payload = (await response.json()) as { ok?: boolean; data?: AppConfig; error?: string };
      if (!payload.ok || !payload.data) {
        setMessage({ tone: "error", text: payload.error ?? "Could not save thresholds." });
        return;
      }
      setForm(payload.data);
      setMessage({ tone: "ok", text: "Rules saved. Every dashboard view has been reclassified." });
      router.refresh();
    } catch (caught) {
      setMessage({ tone: "error", text: (caught as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const resetDemo = async () => {
    if (!window.confirm("Replace all current students, subjects, attendance and marks with the demo dataset?")) {
      return;
    }
    setResetting(true);
    setMessage(null);
    try {
      const response = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        data?: { students: number; subjects: number };
        error?: string;
      };
      if (!payload.ok) {
        setMessage({ tone: "error", text: payload.error ?? "Reset failed." });
        return;
      }
      setMessage({
        tone: "ok",
        text: `Demo dataset rebuilt — ${payload.data?.students ?? 0} students and ${payload.data?.subjects ?? 0} subjects.`,
      });
      router.refresh();
    } catch (caught) {
      setMessage({ tone: "error", text: (caught as Error).message });
    } finally {
      setResetting(false);
    }
  };

  const numericFields: { key: keyof AppConfig; label: string; hint: string; min: number; max: number }[] = [
    {
      key: "attendanceThreshold",
      label: "Minimum attendance (%)",
      hint: "Students below this are flagged as at risk.",
      min: 1,
      max: 100,
    },
    {
      key: "marksThreshold",
      label: "Pass internal marks (%)",
      hint: "Internal average below this is a failing score.",
      min: 1,
      max: 100,
    },
    {
      key: "criticalAttendance",
      label: "Critical attendance (%)",
      hint: "Below this the student is escalated to intervention.",
      min: 0,
      max: 100,
    },
    {
      key: "criticalMarks",
      label: "Critical internal marks (%)",
      hint: "Below this the student is escalated to intervention.",
      min: 0,
      max: 100,
    },
  ];

  return (
    <div className="space-y-3.5">
      <div className="card p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <IconShield className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Risk rules</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              These thresholds drive risk labels, the attention score and every chart on the
              dashboard.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="institutionName">
              Institution name
            </label>
            <input
              id="institutionName"
              className="field"
              value={form.institutionName}
              onChange={(event) => update("institutionName", event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="termLabel">
              Term label
            </label>
            <input
              id="termLabel"
              className="field"
              value={form.termLabel}
              onChange={(event) => update("termLabel", event.target.value)}
            />
          </div>
          {numericFields.map((field) => (
            <div key={field.key}>
              <label className="label" htmlFor={field.key}>
                {field.label}
              </label>
              <input
                id={field.key}
                type="number"
                min={field.min}
                max={field.max}
                className="field"
                value={String(form[field.key])}
                onChange={(event) => update(field.key, Number(event.target.value))}
              />
              <p className="mt-1 text-[10px] text-slate-400">{field.hint}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={save} disabled={busy}>
            {busy ? (
              <>
                <IconRefresh className="h-4 w-4 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <IconCheck className="h-4 w-4" /> Save rules
              </>
            )}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setForm(initial);
              setMessage(null);
            }}
            disabled={busy}
          >
            Revert changes
          </button>
          {message ? (
            <span
              className={`text-xs font-medium ${
                message.tone === "ok" ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {message.text}
            </span>
          ) : null}
        </div>
      </div>

      <div className="card border-amber-200/80 bg-amber-50/40 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900">Demo dataset</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
          Rebuild the sample cohort (42 students, 6 subjects, 12 weeks of attendance, 4 assessments
          per subject). This replaces everything currently stored, so export your data first if you
          need it.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-soft" onClick={resetDemo} disabled={resetting}>
            {resetting ? (
              <>
                <IconRefresh className="h-4 w-4 animate-spin" /> Rebuilding…
              </>
            ) : (
              <>
                <IconRefresh className="h-4 w-4" /> Reload demo dataset
              </>
            )}
          </button>
          <a href="/api/export?type=attendance" className="btn-ghost text-xs">
            Export attendance first
          </a>
          <a href="/api/export?type=marks" className="btn-ghost text-xs">
            Export marks first
          </a>
        </div>
      </div>
    </div>
  );
}
