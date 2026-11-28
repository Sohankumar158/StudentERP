import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceTrendChart } from "@/components/charts";
import { IconAlert, IconArrowRight, IconCheck, IconDownload, IconSparkles } from "@/components/icons";
import { Meter, PageHeader, PctCell, RiskBadge, ScoreRing, SectionHeader } from "@/components/ui";
import { fmtNum, fmtPct, initials, RISK_META } from "@/lib/format";
import { loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ rollNo: string }>;
}) {
  const { rollNo } = await params;
  const dataset = await loadDataset();
  const student = dataset.studentInsights.find(
    (item) => item.rollNo.toLowerCase() === decodeURIComponent(rollNo).toLowerCase(),
  );
  if (!student) notFound();

  const { thresholds } = dataset;
  const attendanceGap =
    student.attendancePct === null ? null : student.attendancePct - thresholds.attendanceThreshold;
  const marksGap = student.marksPct === null ? null : student.marksPct - thresholds.marksThreshold;

  const actions: string[] = [];
  if (student.lowAttendanceSubjects > 0)
    actions.push(
      `Attendance counselling for ${student.subjectStats
        .filter((stat) => stat.lowAttendance)
        .map((stat) => stat.code)
        .join(", ")} — review leave records and agree a two-week recovery plan.`,
    );
  if (student.lowMarksSubjects > 0)
    actions.push(
      `Remedial sessions before the next internal in ${student.subjectStats
        .filter((stat) => stat.lowMarks)
        .map((stat) => stat.code)
        .join(", ")}.`,
    );
  if (student.trendDelta !== null && student.trendDelta <= -8)
    actions.push(
      `Recent attendance dropped ${Math.abs(student.trendDelta).toFixed(1)} points versus earlier weeks — ask the class representative what changed.`,
    );
  if (student.flags.some((flag) => flag.startsWith("No ")))
    actions.push("Complete the data gap: upload the missing attendance or marks sheet for this student.");
  if (actions.length === 0)
    actions.push("Share this snapshot with the student and consider nominating them as a peer mentor.");

  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: "/students", label: "All students" }}
        eyebrow={`${student.program} · Section ${student.section} · Year ${student.year}`}
        title={student.name}
        description={`${student.rollNo}${student.email ? ` · ${student.email}` : ""}`}
        actions={
          <>
            <RiskBadge risk={student.risk} />
            <Link href={`/students?subject=${student.subjectStats[0]?.code ?? ""}`} className="btn-soft">
              Cohort view
            </Link>
            <a href="/api/export?type=students" className="btn-accent">
              <IconDownload className="h-4 w-4" /> Export roster
            </a>
          </>
        }
      />

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-xl font-semibold text-white shadow-lg shadow-indigo-500/25">
              {initials(student.name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                  {student.name}
                </h2>
                <span className="chip bg-slate-100 text-slate-600">{student.rollNo}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {student.subjectCount} subjects · {student.assessmentCount} assessment scores ·{" "}
                {fmtNum(student.classesHeld, 0)} classes recorded
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {student.flags.map((flag) => (
                  <span key={flag} className="chip bg-rose-50 text-rose-700 ring-1 ring-rose-100">
                    {flag}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
              <ScoreRing score={student.riskScore} />
              <div className="pr-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Attention
                </p>
                <p className="text-sm font-semibold text-slate-900">{RISK_META[student.risk].label}</p>
                <p className="mt-0.5 max-w-[150px] text-[10px] leading-relaxed text-slate-500">
                  {RISK_META[student.risk].blurb}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Attendance
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {fmtPct(student.attendancePct)}
              </p>
              <p className="text-[10px] text-slate-500">
                {student.classesAttended}/{student.classesHeld} classes
              </p>
              <Meter
                className="mt-2"
                value={student.attendancePct}
                threshold={thresholds.attendanceThreshold}
              />
              <p
                className={`mt-1 text-[10px] font-medium ${
                  attendanceGap === null ? "text-slate-400" : attendanceGap < 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {attendanceGap === null
                  ? "No data"
                  : `${attendanceGap >= 0 ? "+" : ""}${attendanceGap.toFixed(1)} pts vs requirement`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Internal marks
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{fmtPct(student.marksPct)}</p>
              <p className="text-[10px] text-slate-500">
                {fmtNum(student.marksObtained)}/{fmtNum(student.marksMax)} marks
              </p>
              <Meter className="mt-2" value={student.marksPct} threshold={thresholds.marksThreshold} />
              <p
                className={`mt-1 text-[10px] font-medium ${
                  marksGap === null ? "text-slate-400" : marksGap < 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {marksGap === null
                  ? "No data"
                  : `${marksGap >= 0 ? "+" : ""}${marksGap.toFixed(1)} pts vs pass mark`}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Weak subjects
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {student.lowAttendanceSubjects + student.lowMarksSubjects}
              </p>
              <p className="text-[10px] text-slate-500">
                {student.lowAttendanceSubjects} attendance · {student.lowMarksSubjects} marks
              </p>
              <p className="mt-2 text-[10px] font-medium text-slate-500">
                Out of {student.subjectCount} enrolled subjects
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Momentum
              </p>
              <p
                className={`mt-1 text-xl font-semibold ${
                  student.trendDelta === null
                    ? "text-slate-400"
                    : student.trendDelta < 0
                      ? "text-rose-600"
                      : "text-emerald-600"
                }`}
              >
                {student.trendDelta === null
                  ? "—"
                  : `${student.trendDelta > 0 ? "+" : ""}${student.trendDelta.toFixed(1)}`}
              </p>
              <p className="text-[10px] text-slate-500">Recent vs earlier weeks</p>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                {student.trendDelta === null
                  ? "Not enough weekly data"
                  : student.trendDelta < 0
                    ? "Attendance is sliding — intervene early"
                    : "Holding steady or improving"}
              </p>
            </div>
          </div>
        </div>

        <div className="card flex flex-col p-4 sm:p-5">
          <SectionHeader
            title="Recommended intervention"
            description="Generated from the current threshold rules."
          />
          <div className="mt-3 rounded-xl bg-indigo-50/70 p-3 ring-1 ring-indigo-100">
            <div className="flex gap-2">
              <IconSparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <p className="text-xs leading-relaxed text-indigo-900">{student.recommendation}</p>
            </div>
          </div>
          <ol className="mt-3 space-y-2.5">
            {actions.map((action, index) => (
              <li key={action} className="flex gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-900 text-[10px] font-semibold text-white">
                  {index + 1}
                </span>
                <p className="text-xs leading-relaxed text-slate-600">{action}</p>
              </li>
            ))}
          </ol>
          {student.risk === "on-track" ? (
            <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100">
              <IconCheck className="h-3.5 w-3.5" /> No intervention needed right now.
            </p>
          ) : (
            <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 ring-1 ring-amber-100">
              <IconAlert className="h-3.5 w-3.5" /> Add to mentor follow-up this week.
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <SectionHeader
            title="Weekly attendance"
            description="Aggregated across every subject for this student."
            action={
              <span className="chip bg-slate-100 text-slate-600">
                {student.weekly.length} weeks tracked
              </span>
            }
          />
          <div className="mt-3">
            <AttendanceTrendChart
              points={student.weekly}
              threshold={thresholds.attendanceThreshold}
              height={230}
            />
          </div>
        </div>

        <div className="card p-4 sm:p-5">
          <SectionHeader
            title="Subject risk map"
            description="Where the student stands against the thresholds."
          />
          <ul className="mt-3 space-y-2.5">
            {student.subjectStats.map((stat) => (
              <li key={stat.subjectId}>
                <Link
                  href={`/subjects/${stat.code}`}
                  className="flex items-center gap-2 rounded-lg px-1 py-1 transition hover:bg-slate-50"
                >
                  <span className="w-[58px] shrink-0 font-mono text-[10px] text-slate-400">
                    {stat.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-700">
                      {stat.name}
                    </span>
                    <span className="mt-1 flex items-center gap-1">
                      <span className="w-16">
                        <Meter value={stat.attendancePct} threshold={thresholds.attendanceThreshold} />
                      </span>
                      <span className="w-16">
                        <Meter value={stat.marksPct} threshold={thresholds.marksThreshold} />
                      </span>
                    </span>
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${RISK_META[stat.risk].dot}`} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-6 rounded-full bg-indigo-400" /> Attendance
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-6 rounded-full bg-violet-400" /> Marks
            </span>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SectionHeader
            title="Subject-wise detail"
            description="Attendance and every recorded assessment, subject by subject."
          />
        </div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                <th className="table-head px-4 py-2.5 sm:px-5">Subject</th>
                <th className="table-head px-3 py-2.5">Attendance</th>
                <th className="table-head px-3 py-2.5">Internal total</th>
                <th className="table-head px-3 py-2.5">Assessments</th>
                <th className="table-head px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {student.subjectStats.map((stat) => (
                <tr key={stat.subjectId} className="align-top hover:bg-slate-50/60">
                  <td className="px-4 py-3 sm:px-5">
                    <Link
                      href={`/subjects/${stat.code}`}
                      className="text-[13px] font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {stat.name}
                    </Link>
                    <p className="font-mono text-[10px] text-slate-400">
                      {stat.code}
                      {stat.faculty ? ` · ${stat.faculty}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <div className="w-32">
                      <div className="flex justify-between">
                        <PctCell value={stat.attendancePct} threshold={thresholds.attendanceThreshold} />
                        <span className="text-[10px] text-slate-400">
                          {stat.classesAttended}/{stat.classesHeld}
                        </span>
                      </div>
                      <Meter
                        className="mt-1"
                        value={stat.attendancePct}
                        threshold={thresholds.attendanceThreshold}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="w-32">
                      <div className="flex justify-between">
                        <PctCell value={stat.marksPct} threshold={thresholds.marksThreshold} />
                        <span className="text-[10px] text-slate-400">
                          {fmtNum(stat.marksObtained)}/{fmtNum(stat.marksMax)}
                        </span>
                      </div>
                      <Meter className="mt-1" value={stat.marksPct} threshold={thresholds.marksThreshold} />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {stat.assessments.length === 0 ? (
                        <span className="text-[11px] text-slate-400">No scores</span>
                      ) : (
                        stat.assessments.map((assessment) => (
                          <span
                            key={assessment.assessment}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                            title={`${assessment.assessment}: ${assessment.obtained}/${assessment.max}`}
                          >
                            <span className="max-w-[86px] truncate">{assessment.assessment}</span>
                            <span className="font-semibold tabular-nums text-slate-800">
                              {fmtNum(assessment.obtained)}/{fmtNum(assessment.max)}
                            </span>
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <RiskBadge risk={stat.risk} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-slate-400">
        <Link href="/students" className="inline-flex items-center gap-1 hover:text-indigo-600">
          <IconArrowRight className="h-3.5 w-3.5 rotate-180" /> Back to roster
        </Link>
        <span>
          Rules: attendance ≥ {thresholds.attendanceThreshold}% · internals ≥{" "}
          {thresholds.marksThreshold}% · critical below {thresholds.criticalAttendance}% /{" "}
          {thresholds.criticalMarks}%
        </span>
      </div>
    </div>
  );
}
