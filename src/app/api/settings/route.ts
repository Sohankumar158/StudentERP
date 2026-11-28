import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { getConfig } from "@/lib/queries";
import { ensureSettings } from "@/lib/seed";

export const dynamic = "force-dynamic";

const clampInt = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
};

export async function GET() {
  try {
    const config = await getConfig();
    return Response.json({ ok: true, data: config });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = await getConfig();
    const attendanceThreshold = clampInt(
      body.attendanceThreshold,
      current.attendanceThreshold,
      1,
      100,
    );
    const marksThreshold = clampInt(body.marksThreshold, current.marksThreshold, 1, 100);
    const criticalAttendance = clampInt(
      body.criticalAttendance,
      current.criticalAttendance,
      0,
      attendanceThreshold,
    );
    const criticalMarks = clampInt(body.criticalMarks, current.criticalMarks, 0, marksThreshold);
    const institutionName =
      typeof body.institutionName === "string" && body.institutionName.trim()
        ? body.institutionName.trim().slice(0, 120)
        : current.institutionName;
    const termLabel =
      typeof body.termLabel === "string" && body.termLabel.trim()
        ? body.termLabel.trim().slice(0, 120)
        : current.termLabel;

    await ensureSettings();
    await db
      .update(appSettings)
      .set({
        attendanceThreshold,
        marksThreshold,
        criticalAttendance,
        criticalMarks,
        institutionName,
        termLabel,
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, 1));

    const updated = await getConfig();
    return Response.json({ ok: true, data: updated });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
