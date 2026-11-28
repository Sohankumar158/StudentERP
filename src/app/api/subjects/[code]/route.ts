import { getStudentInsights, getSubjectByCode } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  try {
    const [subject, students] = await Promise.all([getSubjectByCode(code), getStudentInsights()]);
    if (!subject) {
      return Response.json({ ok: false, error: "Subject not found" }, { status: 404 });
    }
    const roster = students
      .map((student) => ({
        rollNo: student.rollNo,
        name: student.name,
        section: student.section,
        stat: student.subjectStats.find((item) => item.subjectId === subject.id) ?? null,
      }))
      .filter((entry) => entry.stat !== null)
      .sort((a, b) => (a.stat?.marksPct ?? 0) - (b.stat?.marksPct ?? 0));
    return Response.json({ ok: true, data: { subject, roster } });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
