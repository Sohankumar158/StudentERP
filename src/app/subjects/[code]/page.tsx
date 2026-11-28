import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceTrendChart, HistogramBars } from "@/components/charts";
import { IconAlert, IconBook, IconDownload, IconUsers } from "@/components/icons";
import {
  EmptyState,
  KpiCard,
  Meter,
  PageHeader,
  PctCell,
  RiskBadge,
  SectionHeader,
} from "@/components/ui";
import { fmtNum, fmtPct, initials } from "@/lib/format";
import { loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SubjectDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const dataset = await loadDataset();
  const subject = dataset.subjectInsights.find(
    (item) => item.code.toLowerCase() === decodeURIComponent(code).toLowerCase(),
  );
  if (!subject) notFound();

  const { thresholds } = dataset;
  const rank = { critical: 0, "at-risk": 1, watch: 2, "on-track": 3 } as const;
  const roster = dataset.studentInsights
    .flatMap((student) => {
      const stat = student.subjectStats.find((item) => item.subjectId === subject.id);
      return stat ? [{ student, stat }] : [];
    })
    .sort(
      (a, b) =>
        rank[a.stat.risk] - rank[b.stat.risk] ||
        (a.stat.marksPct ?? 0) - (b.stat.marksPct ?? 0),
    );

  const flagged = roster.filter(
    (entry) => entry.stat.risk === "critical" || entry.stat.risk === "at-risk",
  );

  return (
    <div className="space-y-5">
      <PageHeader
        back={{ href: "/subjects", label: "All subjects" }}
        eyebrow={`${subject.code} · Semester ${subject.semester} · ${subject.credits} credits`}
        title={subject.name}
        description={`${subject.faculty ?? "Faculty not assigned"} · ${subject.studentCount} students · ${subject.weekly.length} weeks of attendance on record`}
        actions={
          <>
            <a href="/api/export?type=attendance" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Export data
            </a>
            <Link href="/import" className="btn-primary">
              Update records
            </Link>
          </>
        }
      />

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Average attendance"
          value={fmtPct(subject.avgAttendance)}
          icon={<IconUsers className="h-4 w-4" />}
          hint={`${fmtNum(subject.classesAttended, 0)} of ${fmtNum(subject.classesHeld, 0)} classes attended`}
          accent="indigo"
          spark={subject.weekly
            .map((point) => point.attendancePct)
            .filter((value): value is number => value !== null)}
        />
        <KpiCard
          label="Average internal marks"
          value={fmtPct(subject.avgMarks)}
          icon={<IconBook className="h-4 w-4" />}
          hint={`Pass mark ${thresholds.marksThreshold}%`}
          accent="sky"
        />
        <KpiCard
          label="Needs intervention"
          value={String(subject.criticalCount)}
          icon={<IconAlert className="h-4 w-4" />}
          hint={`${subject.atRiskCount} more below threshold`}
          accent="rose"
        />
        <KpiCard
          label="Top performer"
          value={subject.topPerformers[0]?.name.split(" ")[0] ?? "—"}
          icon={<IconUsers className="h-4 w-4" />}
          hint={
            subject.topPerformers[0]
              ? `${subject.topPerformers[0].rollNo} · ${fmtPct(subject.topPerformers[0].marksPct)}`
              : "No marks uploaded"
          }
          accent="emerald"
        />
      </section>

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <SectionHeader
            title="Attendance trend by week"
            description="Subject-level attendance percentage for every week on record."
          />
          <div className="mt-3">
            <AttendanceTrendChart points={subject.weekly} threshold={thresholds.attendanceThreshold} />
          </div>
        </div>
        <div className="card p-4 sm:p-5">
          <SectionHeader
            title="Marks distribution"
            description="How the class spreads across the internal-score bands."
          />
          <div className="mt-4">
            <HistogramBars items={subject.distribution} accent="violet" />
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-700">Top 5 in this subject</p>
            <ul className="mt-2 space-y-1.5">
              {subject.topPerformers.length === 0 ? (
                <li className="text-[11px] text-slate-400">No marks recorded yet.</li>
              ) : (
                subject.topPerformers.map((performer, index) => (
                  <li key={performer.rollNo} className="flex items-center gap-2 text-[11px]">
                    <span className="grid h-4 w-4 place-items-center rounded bg-white text-[9px] font-semibold text-slate-500 ring-1 ring-slate-200">
                      {index + 1}
                    </span>
                    <Link
                      href={`/students/${performer.rollNo}`}
                      className="truncate font-medium text-slate-700 hover:text-indigo-600"
                    >
                      {performer.name}
                    </Link>
                    <span className="ml-auto font-semibold tabular-nums text-emerald-600">
                      {fmtPct(performer.marksPct)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </section>

      {flagged.length > 0 ? (
        <section className="card border-amber-200/70 bg-amber-50/40 p-4 sm:p-5">
          <SectionHeader
            title={`${flagged.length} students need attention in ${subject.code}`}
            description="Lowest scores and attendance first — follow up before the next assessment."
            action={
              <Link href="/insights" className="text-xs font-semibold text-amber-800 hover:underline">
                Attention queue →
              </Link>
            }
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {flagged.slice(0, 12).map((entry) => (
              <Link
                key={entry.student.rollNo}
                href={`/students/${entry.student.rollNo}`}
                className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-amber-300"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-amber-100 text-[9px] font-semibold text-amber-800">
                  {initials(entry.student.name)}
                </span>
                {entry.student.name}
                <span className="text-slate-400">
                  {fmtPct(entry.stat.attendancePct, 0)} / {fmtPct(entry.stat.marksPct, 0)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SectionHeader
            title="Class roster"
            description="Every student enrolled in this subject, ordered by risk and internal score."
          />
        </div>
        {roster.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No records for this subject"
              description="Upload attendance or marks for this subject code to build the roster."
            />
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  <th className="table-head px-4 py-2.5 sm:px-5">Student</th>
                  <th className="table-head px-3 py-2.5">Attendance</th>
                  <th className="table-head px-3 py-2.5">Internal marks</th>
                  <th className="table-head px-3 py-2.5">Assessments</th>
                  <th className="table-head px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map(({ student, stat }) => (
                  <tr key={student.rollNo} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 sm:px-5">
                      <Link
                        href={`/students/${student.rollNo}`}
                        className="flex items-center gap-2.5 transition hover:text-indigo-600"
                      >
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">
                          {initials(student.name)}
                        </span>
                        <span>
                          <span className="block text-[13px] font-semibold text-slate-900">
                            {student.name}
                          </span>
                          <span className="block font-mono text-[10px] text-slate-400">
                            {student.rollNo}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="w-28">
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
                      <div className="w-28">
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
                      <span className="text-[11px] text-slate-500">
                        {stat.assessments.length} score{stat.assessments.length === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <RiskBadge risk={stat.risk} compact />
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
