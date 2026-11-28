import Link from "next/link";
import { ImportWorkbench } from "@/components/import-workbench";
import { IconDatabase, IconDownload, IconSheet, IconShield, IconUpload } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { getImportHistory, loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
  partial: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  failed: "bg-rose-50 text-rose-700 ring-1 ring-rose-100",
};

export default async function ImportPage() {
  const [dataset, history] = await Promise.all([loadDataset(), getImportHistory(20)]);
  const { config } = dataset;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Data pipeline"
        title="Import attendance & internal marks"
        description="Bring the spreadsheets your faculty already maintain. Files are parsed, validated, deduplicated and stored in PostgreSQL — then every dashboard view updates automatically."
        actions={
          <>
            <a href="/api/templates?kind=attendance" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Attendance template
            </a>
            <a href="/api/templates?kind=marks" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Marks template
            </a>
          </>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ImportWorkbench />
        </div>

        <div className="space-y-3.5">
          <div className="card p-4 sm:p-5">
            <SectionHeader
              title="What's in the database"
              description="Live counts from PostgreSQL."
            />
            <dl className="mt-3 space-y-2">
              {[
                { label: "Students", value: fmtNum(dataset.students.length, 0) },
                { label: "Subjects", value: fmtNum(dataset.subjects.length, 0) },
                { label: "Attendance records", value: fmtNum(dataset.attendance.length, 0) },
                { label: "Assessment scores", value: fmtNum(dataset.marks.length, 0) },
                { label: "Weeks tracked", value: fmtNum(dataset.attendance.length ? new Set(dataset.attendance.map((row) => row.week)).size : 0, 0) },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                >
                  <dt className="text-[11px] text-slate-500">{item.label}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-slate-900">{item.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <a href="/api/export?type=attendance" className="btn-soft px-2.5 py-1.5 text-[11px]">
                <IconDownload className="h-3.5 w-3.5" /> Attendance CSV
              </a>
              <a href="/api/export?type=marks" className="btn-soft px-2.5 py-1.5 text-[11px]">
                <IconDownload className="h-3.5 w-3.5" /> Marks CSV
              </a>
            </div>
          </div>

          <div className="card p-4 sm:p-5">
            <SectionHeader title="How a row becomes insight" />
            <ol className="mt-3 space-y-3">
              {[
                {
                  icon: <IconUpload className="h-4 w-4" />,
                  title: "Parse & match",
                  body: "Headers are normalised, then roll numbers and subject codes are matched or auto-created.",
                },
                {
                  icon: <IconShield className="h-4 w-4" />,
                  title: "Validate",
                  body: "Attendance cannot exceed classes held, marks cannot exceed the maximum, scores and weeks must be numeric.",
                },
                {
                  icon: <IconDatabase className="h-4 w-4" />,
                  title: "Upsert",
                  body: "A unique key per student + subject + week (or assessment) keeps repeat uploads idempotent.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                    {step.icon}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {index + 1}. {step.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-xl bg-indigo-50/70 p-3 text-[11px] leading-relaxed text-indigo-900 ring-1 ring-indigo-100">
              Risk rules in use: attendance ≥ {config.attendanceThreshold}% and internals ≥{" "}
              {config.marksThreshold}%.{" "}
              <Link href="/settings" className="font-semibold underline">
                Change thresholds
              </Link>
              .
            </div>
          </div>
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SectionHeader
            title="Import history"
            description="Every batch is logged with row counts and validation errors."
            action={
              <a href="/api/import" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                JSON feed →
              </a>
            }
          />
        </div>
        {history.length === 0 ? (
          <p className="p-5 text-xs text-slate-500">
            No imports yet. Upload a file above to create the first batch.
          </p>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  <th className="table-head px-4 py-2.5 sm:px-5">File</th>
                  <th className="table-head px-3 py-2.5">Type</th>
                  <th className="table-head px-3 py-2.5">Status</th>
                  <th className="table-head px-3 py-2.5">Rows</th>
                  <th className="table-head px-3 py-2.5">Inserted</th>
                  <th className="table-head px-3 py-2.5">Updated</th>
                  <th className="table-head px-3 py-2.5">Skipped</th>
                  <th className="table-head px-3 py-2.5">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 sm:px-5">
                      <span className="flex items-center gap-2">
                        <IconSheet className="h-3.5 w-3.5 text-slate-400" />
                        <span className="max-w-[220px] truncate text-xs font-medium text-slate-800">
                          {batch.fileName}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] capitalize text-slate-600">
                      {batch.kind}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`chip ${STATUS_STYLES[batch.status] ?? "bg-slate-100 text-slate-600"}`}>
                        {batch.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums text-slate-600">
                      {batch.totalRows}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums text-emerald-600">
                      {batch.insertedRows}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums text-indigo-600">
                      {batch.updatedRows}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums text-amber-600">
                      {batch.skippedRows}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-500">
                      {fmtDateTime(batch.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
