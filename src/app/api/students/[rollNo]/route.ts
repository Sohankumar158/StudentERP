import { getStudentByRoll } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ rollNo: string }> },
) {
  const { rollNo } = await params;
  try {
    const student = await getStudentByRoll(rollNo);
    if (!student) {
      return Response.json({ ok: false, error: "Student not found" }, { status: 404 });
    }
    return Response.json({ ok: true, data: student });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
