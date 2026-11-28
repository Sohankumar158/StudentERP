import Link from "next/link";
import { IconChevronRight } from "./icons";
import { Meter, PctCell, RiskBadge } from "./ui";
import { initials } from "@/lib/format";
import type { StudentInsight } from "@/lib/types";

export function StudentTable({
  students,
  attendanceThreshold,
  marksThreshold,
}: {
  students: StudentInsight[];
  attendanceThreshold: number;
  marksThreshold: number;
}) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/60">
            <th className="table-head px-4 py-2.5 sm:px-5">Student</th>
            <th className="table-head px-3 py-2.5">Section</th>
            <th className="table-head px-3 py-2.5">Attendance</th>
            <th className="table-head px-3 py-2.5">Internal marks</th>
            <th className="table-head px-3 py-2.5">Subjects at risk</th>
            <th className="table-head px-3 py-2.5">Status</th>
            <th className="table-head px-3 py-2.5 text-right">Score</th>
            <th className="w-8 px-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((student) => (
            <tr key={student.rollNo} className="group transition hover:bg-indigo-50/30">
              <td className="px-4 py-3 sm:px-5">
                <Link href={`/students/${student.rollNo}`} className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 group-hover:bg-white">
                    {initials(student.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-slate-900">
                      {student.name}
                    </span>
                    <span className="block font-mono text-[10px] text-slate-400">
                      {student.rollNo}
                    </span>
                  </span>
                </Link>
              </td>
              <td className="px-3 py-3 text-xs text-slate-600">{student.section}</td>
              <td className="px-3 py-3">
                <div className="w-28">
                  <div className="mb-1 flex items-baseline justify-between">
                    <PctCell value={student.attendancePct} threshold={attendanceThreshold} />
                    <span className="text-[10px] text-slate-400">
                      {student.classesAttended}/{student.classesHeld}
                    </span>
                  </div>
                  <Meter value={student.attendancePct} threshold={attendanceThreshold} />
                </div>
              </td>
              <td className="px-3 py-3">
                <div className="w-28">
                  <div className="mb-1 flex items-baseline justify-between">
                    <PctCell value={student.marksPct} threshold={marksThreshold} />
                    <span className="text-[10px] text-slate-400">
                      {student.marksObtained}/{student.marksMax}
                    </span>
                  </div>
                  <Meter value={student.marksPct} threshold={marksThreshold} />
                </div>
              </td>
              <td className="px-3 py-3">
                <span className="text-xs font-medium tabular-nums text-slate-600">
                  {
                    student.subjectStats.filter(
                      (stat) => stat.risk === "critical" || stat.risk === "at-risk",
                    ).length
                  }
                </span>
                <span className="text-xs text-slate-400"> / {student.subjectCount}</span>
              </td>
              <td className="px-3 py-3">
                <RiskBadge risk={student.risk} />
              </td>
              <td className="px-3 py-3 text-right">
                <span className="text-[13px] font-semibold tabular-nums text-slate-800">
                  {student.riskScore}
                </span>
                <span className="ml-1 text-[10px] text-slate-400">/100</span>
              </td>
              <td className="px-2 py-3">
                <Link
                  href={`/students/${student.rollNo}`}
                  className="text-slate-300 transition group-hover:text-indigo-500"
                  aria-label={`Open ${student.name}`}
                >
                  <IconChevronRight className="h-4 w-4" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
