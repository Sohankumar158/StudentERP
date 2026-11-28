import Link from "next/link";
import { IconBook, IconDownload, IconSheet, IconUpload } from "@/components/icons";
import { EmptyState, KpiCard, Meter, PageHeader, PctCell, SectionHeader, Sparkline } from "@/components/ui";
import { fmtPct } from "@/lib/format";
import { loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const dataset = await loadDataset();
  const { subjectInsights, studentInsights, thresholds } = dataset;

  const avgAttendance =
    subjectInsights.reduce((sum, subject) => sum + (subject.avgAttendance ?? 0), 0) /
    Math.max(1, subjectInsights.filter((subject) => subject.avgAttendance !== null).length);
  const avgMarks =
    subjectInsights.reduce((sum, subject) => sum + (subject.avgMarks ?? 0), 0) /
    Math.max(1, subjectInsights.filter((subject) => subject.avgMarks !== null).length);
  const belowThreshold = subjectInsights.filter(
    (subject) =>
      (subject.avgAttendance !== null && subject.avgAttendance < thresholds.attendanceThreshold) ||
      (subject.avgMarks !== null && subject.avgMarks < thresholds.marksThreshold),
  ).length;
  const totalRisk = subjectInsights.reduce(
    (sum, subject) => sum + subject.atRiskCount + subject.criticalCount,
    0,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Subject-wise view"
        title="Course health at a glance"
        description="Average attendance and internal performance for every subject, with the roster and score distribution one click away."
        actions={
          <>
            <a href="/api/export?type=attendance" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Attendance CSV
            </a>
            <Link href="/import" className="btn-accent">
              <IconUpload className="h-4 w-4" /> Import data
            </Link>
          </>
        }
      />

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Subjects tracked"
          value={String(subjectInsights.length)}
          icon={<IconBook className="h-4 w-4" />}
          hint={`${studentInsights.length} students enrolled`}
          accent="indigo"
        />
        <KpiCard
          label="Average attendance"
          value={fmtPct(subjectInsights.length ? avgAttendance : null)}
          icon={<IconSheet className="h-4 w-4" />}
          hint={`Requirement ${thresholds.attendanceThreshold}%`}
          accent="emerald"
        />
        <KpiCard
          label="Average internal score"
          value={fmtPct(subjectInsights.length ? avgMarks : null)}
          icon={<IconBook className="h-4 w-4" />}
          hint={`Pass mark ${thresholds.marksThreshold}%`}
          accent="sky"
        />
        <KpiCard
          label="Subjects below threshold"
          value={String(belowThreshold)}
          icon={<IconSheet className="h-4 w-4" />}
          hint={`${totalRisk} subject-level risk flags`}
          accent="amber"
        />
      </section>

      {subjectInsights.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          description="Import an attendance or marks sheet with a subject column and the subject will be created automatically."
          action={
            <Link href="/import" className="btn-primary mt-1">
              <IconUpload className="h-4 w-4" /> Import data
            </Link>
          }
        />
      ) : (
        <section className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {subjectInsights.map((subject) => {
            const attendanceOk =
              subject.avgAttendance !== null &&
              subject.avgAttendance >= thresholds.attendanceThreshold;
            const marksOk = subject.avgMarks !== null && subject.avgMarks >= thresholds.marksThreshold;
            const weekly = subject.weekly
              .map((point) => point.attendancePct)
              .filter((value): value is number => value !== null);
            return (
              <Link
                key={subject.code}
                href={`/subjects/${subject.code}`}
                className="card card-hover flex flex-col p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="chip bg-slate-100 font-mono text-[10px] text-slate-600">
                      {subject.code}
                    </span>
                    <h2 className="mt-2 truncate text-sm font-semibold text-slate-900">
                      {subject.name}
                    </h2>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {subject.faculty ?? "Faculty not assigned"} · Sem {subject.semester} ·{" "}
                      {subject.credits} credits
                    </p>
                  </div>
                  <Sparkline
                    values={weekly.length > 1 ? weekly : [0, 0]}
                    color={attendanceOk ? "#4f46e5" : "#f43f5e"}
                  />
                </div>

                <div className="mt-3.5 space-y-2.5">
                  <div>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="text-slate-500">Attendance</span>
                      <span className={attendanceOk ? "text-emerald-600" : "text-rose-600"}>
                        <PctCell value={subject.avgAttendance} threshold={thresholds.attendanceThreshold} />
                      </span>
                    </div>
                    <Meter
                      className="mt-1"
                      value={subject.avgAttendance}
                      threshold={thresholds.attendanceThreshold}
                    />
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="text-slate-500">Avg internal marks</span>
                      <span className={marksOk ? "text-emerald-600" : "text-rose-600"}>
                        <PctCell value={subject.avgMarks} threshold={thresholds.marksThreshold} />
                      </span>
                    </div>
                    <Meter className="mt-1" value={subject.avgMarks} threshold={thresholds.marksThreshold} />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
                  <span className="text-slate-500">{subject.studentCount} students</span>
                  <span className="flex items-center gap-2">
                    <span className="chip bg-rose-50 text-rose-700">{subject.criticalCount} critical</span>
                    <span className="chip bg-amber-50 text-amber-700">{subject.atRiskCount} at risk</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SectionHeader
            title="Comparison table"
            description="Sortable view of every subject for faculty meetings."
          />
        </div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                <th className="table-head px-4 py-2.5 sm:px-5">Subject</th>
                <th className="table-head px-3 py-2.5">Students</th>
                <th className="table-head px-3 py-2.5">Avg attendance</th>
                <th className="table-head px-3 py-2.5">Avg marks</th>
                <th className="table-head px-3 py-2.5">Critical</th>
                <th className="table-head px-3 py-2.5">At risk</th>
                <th className="table-head px-3 py-2.5">Weeks tracked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjectInsights.map((subject) => (
                <tr key={subject.code} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 sm:px-5">
                    <Link
                      href={`/subjects/${subject.code}`}
                      className="text-[13px] font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {subject.name}
                    </Link>
                    <p className="font-mono text-[10px] text-slate-400">{subject.code}</p>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">{subject.studentCount}</td>
                  <td className="px-3 py-3">
                    <PctCell value={subject.avgAttendance} threshold={thresholds.attendanceThreshold} />
                  </td>
                  <td className="px-3 py-3">
                    <PctCell value={subject.avgMarks} threshold={thresholds.marksThreshold} />
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold text-rose-600">
                    {subject.criticalCount}
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold text-amber-600">
                    {subject.atRiskCount}
                  </td>
                  <td className="px-3 py-3 text-xs tabular-nums text-slate-600">
                    {subject.weekly.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
