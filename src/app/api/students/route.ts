import { sortByAttention } from "@/lib/analytics";
import { getSubjectInsights, getStudentInsights } from "@/lib/queries";
import type { RiskLevel } from "@/lib/types";

export const dynamic = "force-dynamic";

const RISK_VALUES: RiskLevel[] = ["critical", "at-risk", "watch", "on-track"];

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const risk = url.searchParams.get("risk") ?? "all";
    const section = url.searchParams.get("section") ?? "all";
    const subject = url.searchParams.get("subject") ?? "all";
    const sort = url.searchParams.get("sort") ?? "attention";
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") ?? 250)));

    const [students, subjects] = await Promise.all([getStudentInsights(), getSubjectInsights()]);

    let items = students.filter((student) => {
      if (risk !== "all" && student.risk !== risk) return false;
      if (section !== "all" && student.section !== section) return false;
      if (subject !== "all" && !student.subjectStats.some((stat) => stat.code === subject))
        return false;
      if (query) {
        const haystack = `${student.name} ${student.rollNo} ${student.email ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    if (sort === "name") items = items.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "attendance") items.sort((a, b) => (b.attendancePct ?? 0) - (a.attendancePct ?? 0));
    else if (sort === "marks") items.sort((a, b) => (b.marksPct ?? 0) - (a.marksPct ?? 0));
    else items = items.sort(sortByAttention);

    return Response.json({
      ok: true,
      data: {
        items: items.slice(0, limit),
        total: items.length,
        filters: {
          risks: RISK_VALUES,
          sections: [...new Set(students.map((student) => student.section))].sort(),
          subjects: subjects.map((item) => ({ code: item.code, name: item.name })),
        },
      },
    });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
