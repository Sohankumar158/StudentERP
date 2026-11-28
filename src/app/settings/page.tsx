import Link from "next/link";
import { SettingsPanel } from "@/components/settings-panel";
import { IconDatabase, IconGrid, IconShield } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

const TABLES = [
  { name: "students", note: "roll_no (unique), name, email, program, section, year" },
  { name: "subjects", note: "code (unique), name, faculty, credits, semester" },
  {
    name: "attendance_records",
    note: "student_id + subject_id + week (unique), classes_held, classes_attended, batch_id",
  },
  {
    name: "marks_records",
    note: "student_id + subject_id + assessment (unique), marks_obtained, max_marks, batch_id",
  },
  {
    name: "import_batches",
    note: "kind, file_name, status, row counts, errors (jsonb), created_at",
  },
  { name: "app_settings", note: "single row: thresholds, institution name, term label" },
];

export default async function SettingsPage() {
  const dataset = await loadDataset();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Configuration"
        title="Thresholds & workspace"
        description="Decide when a student is flagged. Rules are applied on every request, so the queue always reflects the current policy."
        actions={
          <Link href="/insights" className="btn-soft">
            View attention queue
          </Link>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SettingsPanel initial={dataset.config} />
        </div>

        <div className="space-y-3.5">
          <div className="card p-4 sm:p-5">
            <SectionHeader title="Current classification" description="Live, using the saved rules." />
            <ul className="mt-3 space-y-2 text-xs">
              {[
                {
                  label: "Attendance requirement",
                  value: `${dataset.config.attendanceThreshold}%`,
                  tone: "text-amber-600",
                },
                {
                  label: "Internal pass mark",
                  value: `${dataset.config.marksThreshold}%`,
                  tone: "text-amber-600",
                },
                {
                  label: "Critical attendance",
                  value: `${dataset.config.criticalAttendance}%`,
                  tone: "text-rose-600",
                },
                {
                  label: "Critical marks",
                  value: `${dataset.config.criticalMarks}%`,
                  tone: "text-rose-600",
                },
                {
                  label: "Students classified",
                  value: String(dataset.studentInsights.length),
                  tone: "text-slate-900",
                },
                {
                  label: "Students flagged",
                  value: String(
                    dataset.studentInsights.filter(
                      (student) => student.risk === "critical" || student.risk === "at-risk",
                    ).length,
                  ),
                  tone: "text-slate-900",
                },
              ].map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                >
                  <span className="text-slate-500">{item.label}</span>
                  <span className={`font-semibold ${item.tone}`}>{item.value}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <IconDatabase className="h-4 w-4 text-indigo-500" />
              <SectionHeader title="Database schema" description="Drizzle ORM · PostgreSQL" />
            </div>
            <ul className="mt-3 space-y-2">
              {TABLES.map((table) => (
                <li key={table.name} className="rounded-xl border border-slate-200 p-2.5">
                  <p className="font-mono text-[11px] font-semibold text-slate-800">{table.name}</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">{table.note}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-400">
              <IconGrid className="h-3 w-3" /> Apply schema changes with <code>npx drizzle-kit push</code>
            </p>
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex items-start gap-2">
              <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <p className="text-[11px] leading-relaxed text-slate-600">
                The attention score blends the attendance gap (45%), marks gap (35%) and the share of
                subjects already below the line (20%). Nothing is hidden — every label on the
                dashboard can be traced back to these numbers.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
