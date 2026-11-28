import { loadDataset } from "@/lib/queries";

export const dynamic = "force-dynamic";

const escape = (value: unknown): string => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (headers: string[], rows: unknown[][]): string =>
  [headers, ...rows].map((row) => row.map((cell) => escape(cell)).join(",")).join("\n");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const type = url.searchParams.get("type") ?? "attention";
    const dataset = await loadDataset();

    let csv = "";
    let filename = "export.csv";

    if (type === "students") {
      csv = toCsv(
        ["roll_no", "name", "section", "attendance_pct", "marks_pct", "risk", "attention_score", "flags"],
        dataset.studentInsights.map((student) => [
          student.rollNo,
          student.name,
          student.section,
          student.attendancePct?.toFixed(1) ?? "",
          student.marksPct?.toFixed(1) ?? "",
          student.risk,
          student.riskScore,
          student.flags.join(" | "),
        ]),
      );
      filename = "students_overview.csv";
    } else if (type === "attendance") {
      const studentById = new Map(dataset.students.map((row) => [row.id, row]));
      const subjectById = new Map(dataset.subjects.map((row) => [row.id, row]));
      csv = toCsv(
        ["roll_no", "student_name", "subject_code", "week", "classes_held", "classes_attended"],
        dataset.attendance.map((row) => [
          studentById.get(row.studentId)?.rollNo ?? row.studentId,
          studentById.get(row.studentId)?.name ?? "",
          subjectById.get(row.subjectId)?.code ?? row.subjectId,
          row.week,
          row.classesHeld,
          row.classesAttended,
        ]),
      );
      filename = "attendance_records.csv";
    } else if (type === "marks") {
      const studentById = new Map(dataset.students.map((row) => [row.id, row]));
      const subjectById = new Map(dataset.subjects.map((row) => [row.id, row]));
      csv = toCsv(
        ["roll_no", "student_name", "subject_code", "assessment", "marks_obtained", "max_marks"],
        dataset.marks.map((row) => [
          studentById.get(row.studentId)?.rollNo ?? row.studentId,
          studentById.get(row.studentId)?.name ?? "",
          subjectById.get(row.subjectId)?.code ?? row.subjectId,
          row.assessment,
          row.marksObtained,
          row.maxMarks,
        ]),
      );
      filename = "marks_records.csv";
    } else {
      const flagged = [...dataset.studentInsights]
        .filter((student) => student.risk === "critical" || student.risk === "at-risk")
        .sort((a, b) => b.riskScore - a.riskScore);
      csv = toCsv(
        [
          "roll_no",
          "name",
          "section",
          "risk",
          "attention_score",
          "attendance_pct",
          "marks_pct",
          "flags",
          "recommended_action",
        ],
        flagged.map((student) => [
          student.rollNo,
          student.name,
          student.section,
          student.risk,
          student.riskScore,
          student.attendancePct?.toFixed(1) ?? "",
          student.marksPct?.toFixed(1) ?? "",
          student.flags.join(" | "),
          student.recommendation,
        ]),
      );
      filename = "attention_list.csv";
    }

    return new Response(`${csv}\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
