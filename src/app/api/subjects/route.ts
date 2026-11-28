import { getSubjectInsights, getStudentInsights } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [subjects, students] = await Promise.all([getSubjectInsights(), getStudentInsights()]);
    return Response.json({
      ok: true,
      data: {
        items: subjects,
        totalStudents: students.length,
      },
    });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
