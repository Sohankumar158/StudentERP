import Link from "next/link";
import { AttendanceTrendChart, HistogramBars, SubjectPerformanceBars } from "@/components/charts";
import {
  IconAlert,
  IconArrowRight,
  IconBook,
  IconDatabase,
  IconDownload,
  IconSheet,
  IconTrendUp,
  IconUpload,
  IconUsers,
} from "@/components/icons";
import {
  Donut,
  EmptyState,
  KpiCard,
  Meter,
  PageHeader,
  PctCell,
  RiskBadge,
  SectionHeader,
} from "@/components/ui";
import { fmtDateTime, fmtNum, fmtPct, initials, RISK_META } from "@/lib/format";
import { getDashboard } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const dashboard = await getDashboard();
  const { config, totals, weekly, subjectPerformance, attendanceBuckets, attention, imports } =
    dashboard;
  const attendanceSeries = weekly
    .map((point) => point.attendancePct)
    .filter((value): value is number => value !== null);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${config.institutionName} · ${config.termLabel}`}
        title="Attendance & performance overview"
        description="One live picture of attendance, internal marks and the students who need a nudge — built from the CSV and Excel files your faculty already keep."
        actions={
          <>
            <a href="/api/export?type=attention" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Attention CSV
            </a>
            <Link href="/import" className="btn-accent">
              <IconUpload className="h-4 w-4" /> Import data
            </Link>
          </>
        }
      />

      <section className="card relative overflow-hidden border-slate-900/5 bg-slate-900 p-5 text-white">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <IconAlert className="h-5 w-5 text-amber-300" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-200">
                Attention queue
              </p>
              <p className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
                {totals.atRisk} of {totals.students} students are below the expected line
              </p>
              <p className="mt-1 max-w-xl text-sm text-slate-300">
                {totals.critical} students need intervention this week. Rule: attendance under{" "}
                {config.attendanceThreshold}% or internals under {config.marksThreshold}%.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl bg-white/5 px-3 py-2 text-center ring-1 ring-white/10">
              <p className="text-lg font-semibold leading-none">{totals.critical}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-slate-300">critical</p>
            </div>
            <div className="rounded-xl bg-white/5 px-3 py-2 text-center ring-1 ring-white/10">
              <p className="text-lg font-semibold leading-none">{totals.watch}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-slate-300">watch</p>
            </div>
            <Link
              href="/insights"
              className="btn bg-white text-slate-900 hover:bg-slate-100"
            >
              Open queue <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Cohort attendance"
          value={fmtPct(totals.cohortAttendance)}
          icon={<IconTrendUp className="h-4 w-4" />}
          hint={
            <span>
              Requirement <span className="font-semibold text-slate-700">{config.attendanceThreshold}%</span>{" "}
              · {fmtNum(totals.attendanceRecords, 0)} weekly records
            </span>
          }
          spark={attendanceSeries}
          accent="indigo"
        />
        <KpiCard
          label="Average internal score"
          value={fmtPct(totals.cohortMarks)}
          icon={<IconBook className="h-4 w-4" />}
          hint={
            <span>
              Pass mark <span className="font-semibold text-slate-700">{config.marksThreshold}%</span> ·{" "}
              {fmtNum(totals.marksRecords, 0)} assessment scores
            </span>
          }
          accent="sky"
        />
        <KpiCard
          label="Students needing attention"
          value={String(totals.atRisk)}
          icon={<IconAlert className="h-4 w-4" />}
          hint={
            <span>
              <span className="font-semibold text-rose-600">{totals.critical} critical</span> ·{" "}
              {totals.atRisk - totals.critical} at risk
            </span>
          }
          accent="rose"
          footer={
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-rose-500"
                style={{ width: `${(totals.critical / Math.max(1, totals.students)) * 100}%` }}
              />
              <div
                className="h-full bg-amber-400"
                style={{
                  width: `${((totals.atRisk - totals.critical) / Math.max(1, totals.students)) * 100}%`,
                }}
              />
              <div
                className="h-full bg-sky-400"
                style={{ width: `${(totals.watch / Math.max(1, totals.students)) * 100}%` }}
              />
            </div>
          }
        />
        <KpiCard
          label="Tracked subjects"
          value={String(totals.subjects)}
          icon={<IconDatabase className="h-4 w-4" />}
          hint={
            <span>
              <span className="font-semibold text-amber-600">{totals.belowThresholdSubjects}</span>{" "}
              below threshold · {totals.students} students
            </span>
          }
          accent="amber"
        />
      </section>

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <SectionHeader
            title="Weekly attendance trend"
            description="Cohort attendance aggregated from every uploaded attendance sheet."
            action={
              <span className="chip bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100">
                <IconSheet className="h-3.5 w-3.5" /> {weekly.length} weeks
              </span>
            }
          />
          <div className="mt-3">
            <AttendanceTrendChart points={weekly} threshold={config.attendanceThreshold} />
          </div>
        </div>

        <div className="card flex flex-col p-4 sm:p-5">
          <SectionHeader
            title="Risk mix"
            description="Every student classified by the current threshold rules."
          />
          <div className="mt-4 flex-1">
            <Donut
              centerValue={`${Math.round((totals.onTrack / Math.max(1, totals.students)) * 100)}%`}
              centerLabel="on track"
              segments={[
                { label: "Needs intervention", value: totals.critical, color: RISK_META.critical.hex },
                { label: "At risk", value: totals.atRisk - totals.critical, color: RISK_META["at-risk"].hex },
                { label: "Watch", value: totals.watch, color: RISK_META.watch.hex },
                { label: "On track", value: totals.onTrack, color: RISK_META["on-track"].hex },
              ]}
            />
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] leading-relaxed text-slate-500">
              Thresholds are configurable in{" "}
              <Link href="/settings" className="font-semibold text-indigo-600 hover:underline">
                risk rules
              </Link>
              . Changing them reclassifies every student instantly.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <SectionHeader
            title="Subject-wise performance"
            description="Average attendance versus average internal score for each subject."
            action={
              <Link href="/subjects" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                All subjects →
              </Link>
            }
          />
          <div className="mt-4">
            <SubjectPerformanceBars
              items={subjectPerformance}
              threshold={config.attendanceThreshold}
            />
          </div>
        </div>
        <div className="card p-4 sm:p-5">
          <SectionHeader
            title="Attendance distribution"
            description="How many students sit in each attendance band."
          />
          <div className="mt-4">
            <HistogramBars items={attendanceBuckets} />
          </div>
          <div className="mt-3 rounded-xl bg-amber-50/70 p-3 text-[11px] leading-relaxed text-amber-800 ring-1 ring-amber-100">
            Students in the first two bands are already outside the {config.attendanceThreshold}%
            requirement and appear in the attention queue.
          </div>
        </div>
      </section>

      <section className="grid gap-3.5 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <SectionHeader
              title="Students who need attention"
              description="Ranked by attention score — attendance gap, marks gap and spread across subjects."
              action={
                <Link
                  href="/insights"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Full queue <IconArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
          </div>
          {attention.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No flagged students"
                description="Everyone is above the configured thresholds. Import newer data to keep the picture current."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {attention.map((student) => (
                <li key={student.rollNo}>
                  <Link
                    href={`/students/${student.rollNo}`}
                    className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-slate-50/80 sm:px-5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                      {initials(student.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {student.name}
                        </span>
                        <RiskBadge risk={student.risk} compact />
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                        {student.rollNo} · {student.flags[0] ?? "Needs review"}
                      </span>
                    </span>
                    <span className="w-28 shrink-0">
                      <span className="mb-1 flex justify-between text-[10px] text-slate-400">
                        <span>Attendance</span>
                        <PctCell value={student.attendancePct} threshold={config.attendanceThreshold} />
                      </span>
                      <Meter value={student.attendancePct} threshold={config.attendanceThreshold} />
                    </span>
                    <span className="w-28 shrink-0">
                      <span className="mb-1 flex justify-between text-[10px] text-slate-400">
                        <span>Internals</span>
                        <PctCell value={student.marksPct} threshold={config.marksThreshold} />
                      </span>
                      <Meter value={student.marksPct} threshold={config.marksThreshold} />
                    </span>
                    <span className="w-14 shrink-0 text-right">
                      <span className="block text-sm font-semibold tabular-nums text-slate-900">
                        {student.riskScore}
                      </span>
                      <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                        score
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <SectionHeader
              title="Recent imports"
              description="Every upload is validated and stored as a batch."
              action={
                <Link href="/import" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                  Import →
                </Link>
              }
            />
          </div>
          {imports.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No imports yet"
                description="Upload an attendance or marks file to populate the dashboard."
                action={
                  <Link href="/import" className="btn-primary mt-1">
                    <IconUpload className="h-4 w-4" /> Import data
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {imports.map((batch) => (
                <li key={batch.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-lg ${
                        batch.kind === "attendance"
                          ? "bg-indigo-50 text-indigo-600"
                          : "bg-violet-50 text-violet-600"
                      }`}
                    >
                      <IconSheet className="h-3.5 w-3.5" />
                    </span>
                    <p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-800">
                      {batch.fileName}
                    </p>
                    <span
                      className={`chip ${
                        batch.status === "completed"
                          ? "bg-emerald-50 text-emerald-700"
                          : batch.status === "failed"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {batch.status}
                    </span>
                  </div>
                  <p className="mt-1 pl-9 text-[11px] text-slate-500">
                    {batch.kind} · {batch.totalRows} rows · {batch.insertedRows} new /{" "}
                    {batch.updatedRows} updated
                  </p>
                  <p className="pl-9 text-[10px] text-slate-400">{fmtDateTime(batch.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-[11px] leading-relaxed text-slate-500 sm:px-5">
            <IconUsers className="mr-1 inline h-3.5 w-3.5 text-slate-400" />
            {totals.students} students and {totals.subjects} subjects stored in PostgreSQL.
          </div>
        </div>
      </section>

      <p className="pt-1 text-center text-[11px] text-slate-400">
        Snapshot generated {fmtDateTime(dashboard.generatedAt)} · AttendInsight · PostgreSQL +
        Drizzle ORM
      </p>
    </div>
  );
}
