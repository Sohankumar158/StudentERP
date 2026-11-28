import Link from "next/link";
import { StudentFilters } from "@/components/student-filters";
import { StudentTable } from "@/components/student-table";
import { IconDownload, IconTrendDown, IconTrendUp, IconUsers } from "@/components/icons";
import { Donut, EmptyState, KpiCard, PageHeader } from "@/components/ui";
import { sortByAttention } from "@/lib/analytics";
import { fmtPct, RISK_LEVELS, RISK_META } from "@/lib/format";
import { loadDataset } from "@/lib/queries";
import type { RiskLevel } from "@/lib/types";

export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = first(params.q).trim().toLowerCase();
  const risk = first(params.risk) || "all";
  const section = first(params.section) || "all";
  const subject = first(params.subject) || "all";
  const sort = first(params.sort) || "attention";

  const dataset = await loadDataset();
  const { studentInsights, subjectInsights, thresholds } = dataset;

  let filtered = studentInsights.filter((student) => {
    if (risk !== "all" && student.risk !== risk) return false;
    if (section !== "all" && student.section !== section) return false;
    if (subject !== "all" && !student.subjectStats.some((stat) => stat.code === subject))
      return false;
    if (q) {
      const haystack = `${student.name} ${student.rollNo} ${student.email ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (sort === "name") filtered = filtered.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "attendance")
    filtered = filtered.sort((a, b) => (b.attendancePct ?? 0) - (a.attendancePct ?? 0));
  else if (sort === "marks")
    filtered = filtered.sort((a, b) => (b.marksPct ?? 0) - (a.marksPct ?? 0));
  else filtered = [...filtered].sort(sortByAttention);

  const riskCount = (level: RiskLevel) =>
    studentInsights.filter((student) => student.risk === level).length;
  const avgAttendance =
    filtered.reduce((sum, student) => sum + (student.attendancePct ?? 0), 0) /
    Math.max(1, filtered.filter((student) => student.attendancePct !== null).length);
  const avgMarks =
    filtered.reduce((sum, student) => sum + (student.marksPct ?? 0), 0) /
    Math.max(1, filtered.filter((student) => student.marksPct !== null).length);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Student-wise view"
        title="Every learner, one row"
        description="Search, filter and sort the full roster. Attendance percentages, internal marks and risk labels are recomputed from the uploaded records on every request."
        actions={
          <>
            <a href="/api/export?type=students" className="btn-soft">
              <IconDownload className="h-4 w-4" /> Export students
            </a>
            <Link href="/insights" className="btn-primary">
              Attention queue
            </Link>
          </>
        }
      />

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Students in view"
          value={String(filtered.length)}
          icon={<IconUsers className="h-4 w-4" />}
          hint={`${studentInsights.length} students in total`}
          accent="indigo"
        />
        <KpiCard
          label="Avg attendance (view)"
          value={fmtPct(Number.isFinite(avgAttendance) && filtered.length > 0 ? avgAttendance : null)}
          icon={<IconTrendUp className="h-4 w-4" />}
          hint={`Requirement ${thresholds.attendanceThreshold}%`}
          accent="emerald"
        />
        <KpiCard
          label="Avg internal marks (view)"
          value={fmtPct(Number.isFinite(avgMarks) && filtered.length > 0 ? avgMarks : null)}
          icon={<IconTrendDown className="h-4 w-4" />}
          hint={`Pass mark ${thresholds.marksThreshold}%`}
          accent="sky"
        />
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-slate-500">
            Risk mix · all students
          </p>
          <div className="mt-2">
            <Donut
              size={112}
              centerValue={String(studentInsights.length)}
              centerLabel="students"
              segments={RISK_LEVELS.map((level) => ({
                label: RISK_META[level].label,
                value: riskCount(level),
                color: RISK_META[level].hex,
              }))}
            />
          </div>
        </div>
      </section>

      <StudentFilters
        sections={[...new Set(studentInsights.map((student) => student.section))].sort()}
        subjects={subjectInsights.map((item) => ({ code: item.code, name: item.name }))}
      />

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {filtered.length} student{filtered.length === 1 ? "" : "s"}
            </h2>
            <p className="text-[11px] text-slate-500">
              Sorted by{" "}
              {sort === "attention"
                ? "attention score (highest first)"
                : sort === "name"
                  ? "name"
                  : sort === "attendance"
                    ? "attendance"
                    : "internal marks"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {RISK_LEVELS.map((level) => (
              <span key={level} className={`chip ${RISK_META[level].chip}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${RISK_META[level].dot}`} />
                {riskCount(level)} {RISK_META[level].short}
              </span>
            ))}
          </div>
        </div>
        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No students match these filters"
              description="Try clearing the search, section or subject filter. If the roster is empty, import an attendance or marks file."
            />
          </div>
        ) : (
          <StudentTable
            students={filtered}
            attendanceThreshold={thresholds.attendanceThreshold}
            marksThreshold={thresholds.marksThreshold}
          />
        )}
      </section>
    </div>
  );
}
