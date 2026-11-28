"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  IconAlert,
  IconCheck,
  IconClose,
  IconDownload,
  IconRefresh,
  IconSheet,
  IconUpload,
} from "./icons";

type Kind = "attendance" | "marks";

interface RowError {
  row: number;
  message: string;
}

interface ImportResult {
  dryRun: boolean;
  ok: boolean;
  kind: Kind;
  fileName: string;
  totalRows: number;
  validRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  createdStudents: number;
  createdSubjects: number;
  errors: RowError[];
  preview: Record<string, string | number>[];
  columns: string[];
  message: string;
}

const TABS: { value: Kind; label: string; hint: string }[] = [
  { value: "attendance", label: "Attendance", hint: "Weekly classes held vs attended" },
  { value: "marks", label: "Internal marks", hint: "Assessment scores per subject" },
];

const COLUMNS: Record<Kind, { name: string; required: boolean; note: string }[]> = {
  attendance: [
    { name: "roll_no", required: true, note: "Student roll number" },
    { name: "student_name", required: false, note: "Used when creating a new student" },
    { name: "subject_code", required: true, note: "e.g. CS301 — required unless subject_name is present" },
    { name: "subject_name", required: false, note: "Display name for the subject" },
    { name: "week", required: false, note: "1-52, defaults to 1" },
    { name: "classes_held", required: true, note: "Whole number ≥ 0" },
    { name: "classes_attended", required: true, note: "Must be ≤ classes_held" },
  ],
  marks: [
    { name: "roll_no", required: true, note: "Student roll number" },
    { name: "student_name", required: false, note: "Used when creating a new student" },
    { name: "subject_code", required: true, note: "e.g. CS301 — required unless subject_name is present" },
    { name: "subject_name", required: false, note: "Display name for the subject" },
    { name: "assessment", required: true, note: "e.g. Internal 1, Mid Semester" },
    { name: "marks_obtained", required: true, note: "Score ≥ 0" },
    { name: "max_marks", required: false, note: "Defaults to 100" },
  ],
};

const formatBytes = (bytes: number): string =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

export function ImportWorkbench() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>("attendance");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<null | "validate" | "import">(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (target: File, dryRun: boolean, activeKind: Kind = kind) => {
    setBusy(dryRun ? "validate" : "import");
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", target);
      formData.append("kind", activeKind);
      formData.append("dryRun", String(dryRun));
      const response = await fetch("/api/import", { method: "POST", body: formData });
      const payload = (await response.json()) as {
        ok?: boolean;
        data?: ImportResult;
        error?: string;
      };
      if (!payload.data) {
        setError(payload.error ?? "The upload could not be processed.");
        return;
      }
      setResult(payload.data);
      if (!dryRun) router.refresh();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const acceptFile = (candidate: File | null) => {
    if (!candidate) return;
    setFile(candidate);
    setError(null);
    void send(candidate, true);
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setKind(tab.value);
                reset();
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                kind === tab.value
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <a
          href={`/api/templates?kind=${kind}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <IconDownload className="h-3.5 w-3.5" /> Download {kind} template
        </a>
      </div>

      <div className="p-4 sm:p-5">
        <p className="text-[11px] text-slate-500">
          {TABS.find((tab) => tab.value === kind)?.hint}. CSV, XLSX and XLS are supported — every
          row is validated before anything is written to PostgreSQL.
        </p>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            acceptFile(event.dataTransfer.files?.[0] ?? null);
          }}
          className={`mt-3 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
            dragging
              ? "border-indigo-400 bg-indigo-50/60"
              : "border-slate-200 bg-slate-50/60 hover:border-indigo-300"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="hidden"
            onChange={(event) => acceptFile(event.target.files?.[0] ?? null)}
          />
          {file ? (
            <div className="flex flex-col items-center gap-2">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-indigo-600 ring-1 ring-slate-200">
                <IconSheet className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-slate-900">{file.name}</p>
              <p className="text-[11px] text-slate-500">{formatBytes(file.size)}</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy !== null}
                  onClick={() => file && void send(file, false)}
                >
                  {busy === "import" ? (
                    <>
                      <IconRefresh className="h-4 w-4 animate-spin" /> Importing…
                    </>
                  ) : (
                    <>
                      <IconUpload className="h-4 w-4" /> Import into database
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn-soft"
                  disabled={busy !== null}
                  onClick={() => file && void send(file, true)}
                >
                  {busy === "validate" ? (
                    <>
                      <IconRefresh className="h-4 w-4 animate-spin" /> Validating…
                    </>
                  ) : (
                    <>
                      <IconCheck className="h-4 w-4" /> Re-validate
                    </>
                  )}
                </button>
                <button type="button" className="btn-ghost" onClick={reset} disabled={busy !== null}>
                  <IconClose className="h-4 w-4" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-indigo-600 ring-1 ring-slate-200">
                <IconUpload className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-slate-900">
                Drop your {kind} file here
              </p>
              <p className="max-w-sm text-[11px] leading-relaxed text-slate-500">
                or choose a file from your computer. The first sheet is read, headers are matched
                automatically and the file is validated before import.
              </p>
              <button
                type="button"
                className="btn-accent mt-1"
                onClick={() => inputRef.current?.click()}
              >
                <IconSheet className="h-4 w-4" /> Choose file
              </button>
              <p className="mt-1 text-[10px] text-slate-400">Max 8 MB · CSV / XLSX / XLS</p>
            </div>
          )}
        </div>

        {busy === "validate" && !result ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
            <IconRefresh className="h-4 w-4 animate-spin" /> Validating rows against the database…
          </p>
        ) : null}

        {error ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-700 ring-1 ring-rose-100">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        ) : null}

        {result ? (
          <div className="mt-4 rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-lg ${
                    result.errors.length > 0
                      ? "bg-amber-50 text-amber-600"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {result.errors.length > 0 ? (
                    <IconAlert className="h-4 w-4" />
                  ) : (
                    <IconCheck className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {result.dryRun ? "Validation result" : "Import complete"}
                  </p>
                  <p className="text-[11px] text-slate-500">{result.message}</p>
                </div>
              </div>
              <span
                className={`chip ${
                  result.dryRun
                    ? "bg-indigo-50 text-indigo-700"
                    : result.updatedRows + result.insertedRows > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                }`}
              >
                {result.dryRun ? "Preview only · nothing saved" : "Saved to database"}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Rows read", value: result.totalRows },
                { label: "Valid rows", value: result.validRows },
                { label: result.dryRun ? "Would create" : "Inserted", value: result.dryRun ? result.validRows : result.insertedRows },
                { label: result.dryRun ? "New students" : "Updated", value: result.dryRun ? result.createdStudents : result.updatedRows },
                { label: "Skipped", value: result.errors.length },
                { label: "New subjects", value: result.createdSubjects },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-50 px-3 py-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="text-lg font-semibold tabular-nums text-slate-900">{item.value}</dd>
                </div>
              ))}
            </dl>

            {result.columns.length > 0 ? (
              <p className="mt-2 text-[10px] text-slate-400">
                Matched columns: {result.columns.join(", ")}
              </p>
            ) : null}

            {result.preview.length > 0 ? (
              <div className="scroll-thin mt-3 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[560px] text-[11px]">
                  <thead className="bg-slate-50">
                    <tr>
                      {Object.keys(result.preview[0]).map((key) => (
                        <th key={key} className="table-head px-2.5 py-2">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.preview.map((row, index) => (
                      <tr key={index}>
                        {Object.keys(result.preview[0]).map((key) => (
                          <td key={key} className="px-2.5 py-1.5 text-slate-600">
                            {String(row[key] ?? "—")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {result.errors.length > 0 ? (
              <div className="mt-3 rounded-xl bg-amber-50/70 p-3 ring-1 ring-amber-100">
                <p className="text-[11px] font-semibold text-amber-800">
                  {result.errors.length} row{result.errors.length === 1 ? "" : "s"} could not be
                  imported
                </p>
                <ul className="mt-1.5 max-h-32 space-y-1 overflow-y-auto scroll-thin">
                  {result.errors.map((rowError, index) => (
                    <li key={`${rowError.row}-${index}`} className="text-[11px] text-amber-800">
                      <span className="font-mono">Row {rowError.row || "file"}:</span>{" "}
                      {rowError.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.dryRun ? (
              <button
                type="button"
                className="btn-accent mt-3"
                disabled={busy !== null || result.validRows === 0 || !file}
                onClick={() => file && void send(file, false)}
              >
                <IconUpload className="h-4 w-4" /> Confirm & save {result.validRows} row
                {result.validRows === 1 ? "" : "s"}
              </button>
            ) : (
              <button type="button" className="btn-soft mt-3" onClick={reset}>
                Import another file
              </button>
            )}
          </div>
        ) : null}

        <details className="group mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <summary className="cursor-pointer text-[11px] font-semibold text-slate-700">
            Expected columns for {kind} files
          </summary>
          <ul className="mt-2 space-y-1.5">
            {COLUMNS[kind].map((column) => (
              <li key={column.name} className="flex flex-wrap items-baseline gap-1.5 text-[11px]">
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 ring-1 ring-slate-200">
                  {column.name}
                </code>
                <span
                  className={`text-[9px] font-semibold uppercase tracking-wide ${
                    column.required ? "text-rose-500" : "text-slate-400"
                  }`}
                >
                  {column.required ? "required" : "optional"}
                </span>
                <span className="text-slate-500">{column.note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            Headers are matched case-insensitively and common aliases work too (roll no, name, marks,
            score, total classes…). Re-uploading the same rows updates them instead of creating
            duplicates.
          </p>
        </details>
      </div>
    </div>
  );
}
