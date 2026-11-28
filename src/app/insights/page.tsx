import Link from "next/link";
import { IconAlert, IconArrowRight, IconCheck, IconDownload } from "@/components/icons";
import { EmptyState, Meter, PageHeader, PctCell, RiskBadge, ScoreRing, SectionHeader } from "@/components/ui";
import { RISK_LEVELS, RISK_META, initials } from "@/lib/format";
import { loadDataset } from "@/lib/queries";
import { fmtPct } from "@/lib/format";
import type { RiskLevel } from "@/lib/types";

export const dynamic = "force-dynamic";

const FILTERS: { value: string; label: string }[] = [
  { value: "flagged", label: "All flagged" },
  { value: "critical", label: "Needs intervention" },
  { value: "at-risk", label: "At risk" },
  { value: "watch", label: "Watch list" },
  { value: "all", label: "Everyone" },
];

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawFilter = typeof params.risk === "string" ? params.risk : "flagged";
  const filter = FILTERS.some((item) => item.value === rawFilter) ? rawFilter : "flagged";
  const dataset = await loadDataset();
  const { studentInsights, thresholds } = dataset;

  const counts = {
    critical: studentInsights.filter((student) => student.risk === "critical").length,
    "at-risk": studentInsights.filter((student) => student.risk === "at-risk").length,
    watch: studentInsights.filter((student) => student.risk === "watch").length,
    "on-track": studentInsights.filter((student) => student.risk === "on-track").length,
  };

  const matchesFilter = (risk: RiskLevel) => {
    if (filter === "all") return true;
    if (filter === "flagged") return risk === "critical" || risk === "at-risk";
    return risk === (filter as RiskLevel);
  };

  const queue = studentInsights
    .filter((student) => matchesFilter(student.risk))
    .sort(
      (a, b) =>
        b.riskScore - a.riskScore ||
        (a.attendancePct ?? 0) - (b.attendancePct ?? 0),
    );

  const flaggedCount = counts.critical + counts["at-risk"];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Early-warning system"
        title="Students who need attention"
        description="Every student below the attendance or internal-marks requirement, with the specific reason and the next action for the mentor."
        actions={
          <>
            <a href="/api/export?type=attention" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Download action list
            </a>
            <Link href="/settings" className="btn-primary">
              Tune thresholds
            </Link>
          </>
        }
      />

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {RISK_LEVELS.map((level) => {
          const meta = RISK_META[level];
          return (
            <Link
              key={level}
              href={`/insights?risk=${level}`}
              className={`card card-hover p-4 ${
                filter === level ? "ring-2 ring-indigo-200" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`chip ${meta.chip}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                <span className="text-2xl font-semibold tracking-tight text-slate-900">
                  {counts[level]}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{meta.blurb}</p>
            </Link>
          );
        })}
      </section>

      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((item) => (
          <Link
            key={item.value}
            href={item.value === "flagged" ? "/insights" : `/insights?risk=${item.value}`}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              filter === item.value
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </Link>
        ))}
        <span className="ml-auto text-[11px] text-slate-500">
          {flaggedCount} of {studentInsights.length} students below the line
        </span>
      </div>

      {queue.length === 0 ? (
        <EmptyState
          title="Nothing in this queue"
          description={
            filter === "flagged"
              ? "Every student is currently above the configured attendance and marks thresholds. Import newer data to keep the picture current."
              : "No students match this risk band right now."
          }
          action={
            <Link href="/import" className="btn-primary mt-1">
              Import fresh data
            </Link>
          }
        />
      ) : (
        <section className="grid gap-3.5 xl:grid-cols-2">
          {queue.map((student) => (
            <article key={student.rollNo} className="card p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-xs font-semibold text-slate-600">
                  {initials(student.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/students/${student.rollNo}`}
                      className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {student.name}
                    </Link>
                    <RiskBadge risk={student.risk} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {student.rollNo} · Section {student.section} · {student.subjectCount} subjects
                  </p>
                </div>
                <ScoreRing score={student.riskScore} size={72} />
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-500">Attendance</span>
                    <PctCell value={student.attendancePct} threshold={thresholds.attendanceThreshold} />
                  </div>
                  <Meter
                    className="mt-1"
                    value={student.attendancePct}
                    threshold={thresholds.attendanceThreshold}
                  />
                  <p className="mt-1 text-[10px] text-slate-400">
                    {student.classesAttended}/{student.classesHeld} classes
                  </p>
                </div>
                <div>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-500">Internal marks</span>
                    <PctCell value={student.marksPct} threshold={thresholds.marksThreshold} />
                  </div>
                  <Meter className="mt-1" value={student.marksPct} threshold={thresholds.marksThreshold} />
                  <p className="mt-1 text-[10px] text-slate-400">
                    {student.assessmentCount} assessments · {fmtPct(student.marksPct, 0)} average
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {student.flags.length === 0 ? (
                  <span className="chip bg-emerald-50 text-emerald-700">
                    <IconCheck className="h-3 w-3" /> Healthy
                  </span>
                ) : (
                  student.flags.map((flag) => (
                    <span
                      key={flag}
                      className="chip bg-rose-50 text-rose-700 ring-1 ring-rose-100"
                    >
                      {flag}
                    </span>
                  ))
                )}
              </div>

              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  <IconAlert className="h-3.5 w-3.5" /> Next action
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {student.recommendation}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-[10px] text-slate-400">
                  {student.lowAttendanceSubjects} attendance flags · {student.lowMarksSubjects} marks
                  flags
                </span>
                <Link
                  href={`/students/${student.rollNo}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Open profile <IconArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="card p-4 sm:p-5">
        <SectionHeader
          title="How the attention score is calculated"
          description="Transparent and rule-based — no black box."
        />
        <div className="mt-3 grid gap-3 text-xs leading-relaxed text-slate-600 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-800">1 · Attendance gap (45%)</p>
            <p className="mt-1">
              Shortfall against the {thresholds.attendanceThreshold}% requirement, capped at 100%.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-800">2 · Marks gap (35%)</p>
            <p className="mt-1">
              Shortfall against the {thresholds.marksThreshold}% pass mark across all assessments.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-800">3 · Subject spread (20%)</p>
            <p className="mt-1">
              Share of subjects where the student is already below the line.
            </p>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
          <IconCheck className="h-3.5 w-3.5 text-emerald-500" />
          Students in the <strong className="font-semibold text-slate-700">critical</strong> band fall
          below {thresholds.criticalAttendance}% attendance or {thresholds.criticalMarks}% marks.
        </p>
      </section>
    </div>
  );
}
